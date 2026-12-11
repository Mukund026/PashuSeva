const DB_NAME = 'pashumitra_offline_db';
const DB_VERSION = 1;

function openOfflineDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('cachedProfiles')) {
        db.createObjectStore('cachedProfiles', { keyPath: '_id' });
      }
      if (!db.objectStoreNames.contains('drafts')) {
        db.createObjectStore('drafts', { keyPath: 'draftId' });
      }
      if (!db.objectStoreNames.contains('syncQueue')) {
        db.createObjectStore('syncQueue', { keyPath: 'clientMutationId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore(storeName, mode, fn) {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheAnimalProfile(profilePayload) {
  if (!profilePayload?.animal?._id) return;
  try {
    await withStore('cachedProfiles', 'readwrite', (s) =>
      s.put({ _id: profilePayload.animal._id, qrToken: profilePayload.animal.qrToken, cachedAt: Date.now(), data: profilePayload })
    );
  } catch {
    // ignore storage quota failures
  }
}

export async function getCachedAnimalProfile(idOrQr) {
  try {
    const all = await withStore('cachedProfiles', 'readonly', (s) => s.getAll());
    const found = (all || []).find((entry) => entry._id === idOrQr || entry.qrToken === idOrQr);
    return found?.data || null;
  } catch {
    return null;
  }
}

export async function saveOfflineDraft(draft) {
  const draftId = draft.draftId || `draft-${Date.now()}`;
  return withStore('drafts', 'readwrite', (s) => s.put({ ...draft, draftId, updatedAt: Date.now() }));
}

export async function listOfflineDrafts() {
  try {
    return (await withStore('drafts', 'readonly', (s) => s.getAll())) || [];
  } catch {
    return [];
  }
}

export async function enqueueSyncMutation(mutation) {
  const clientMutationId = mutation.clientMutationId || crypto.randomUUID();
  const item = {
    ...mutation,
    clientMutationId,
    status: 'pending',
    createdAt: Date.now()
  };
  await withStore('syncQueue', 'readwrite', (s) => s.put(item));
  return item;
}

export async function listSyncQueue() {
  try {
    return (await withStore('syncQueue', 'readonly', (s) => s.getAll())) || [];
  } catch {
    return [];
  }
}

export async function updateSyncItem(item) {
  return withStore('syncQueue', 'readwrite', (s) => s.put(item));
}

export async function removeSyncItem(clientMutationId) {
  return withStore('syncQueue', 'readwrite', (s) => s.delete(clientMutationId));
}
