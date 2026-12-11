import { listSyncQueue, removeSyncItem, updateSyncItem } from './dbOffline';

export async function runPendingSync(api) {
  if (!navigator.onLine) return { synced: 0, conflicts: 0 };
  const queue = await listSyncQueue();
  const pending = queue.filter((q) => q.status === 'pending');
  if (pending.length === 0) return { synced: 0, conflicts: 0 };

  const res = await api.post('/api/sync/batch', { items: pending });
  const results = res.data?.results || [];
  let synced = 0;
  let conflicts = 0;

  for (const r of results) {
    if (r.status === 'synced') {
      await removeSyncItem(r.clientMutationId);
      synced += 1;
    } else if (r.status === 'conflict' || r.status === 'forbidden' || r.status === 'failed') {
      const existing = pending.find((p) => p.clientMutationId === r.clientMutationId);
      if (existing) {
        await updateSyncItem({
          ...existing,
          status: r.status === 'conflict' ? 'conflict' : 'failed',
          errorMessage: r.message,
          serverAnimal: r.serverAnimal || null
        });
      }
      if (r.status === 'conflict') conflicts += 1;
    }
  }

  return { synced, conflicts };
}
