import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { AlertTriangle, CloudOff, RefreshCw, Wifi } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { listSyncQueue, removeSyncItem } from '../services/dbOffline';
import { runPendingSync } from '../services/syncEngine';

export default function SyncStatusBadge() {
  const { api, user } = useAuth();
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [queue, setQueue] = useState([]);
  const [syncing, setSyncing] = useState(false);

  const refreshQueue = useCallback(async () => {
    const items = await listSyncQueue();
    setQueue(items);
  }, []);

  const triggerSync = useCallback(async () => {
    if (!user || !navigator.onLine) return;
    try {
      setSyncing(true);
      const { synced, conflicts } = await runPendingSync(api);
      if (synced > 0) toast.success(`Synced ${synced} offline record(s)`);
      if (conflicts > 0) toast.warn(`${conflicts} sync conflict(s) detected; review preserved records`);
      await refreshQueue();
    } catch {
      // retry on next online event
    } finally {
      setSyncing(false);
    }
  }, [api, user, refreshQueue]);

  useEffect(() => {
    let active = true;
    listSyncQueue().then((items) => {
      if (active) setQueue(items);
    });
    const onOnline = () => {
      setOnline(true);
      void triggerSync();
    };
    const onOffline = () => setOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [triggerSync]);

  const pendingCount = queue.filter((q) => q.status === 'pending').length;
  const conflictCount = queue.filter((q) => q.status === 'conflict').length;

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={async () => {
          if (conflictCount > 0) {
            const conflicts = queue.filter((q) => q.status === 'conflict');
            toast.warn(`Conflict: ${conflicts[0].errorMessage}. Clearing stale item.`);
            await removeSyncItem(conflicts[0].clientMutationId);
            refreshQueue();
          } else {
            triggerSync();
          }
        }}
        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border cursor-pointer ${
          !online
            ? 'bg-amber-50 text-amber-900 border-amber-300'
            : conflictCount > 0
            ? 'bg-rose-50 text-rose-800 border-rose-300'
            : pendingCount > 0
            ? 'bg-sky-50 text-sky-800 border-sky-300'
            : 'bg-stone-100 text-slate-700 border-stone-200'
        }`}
        title="Sync status"
      >
        {!online ? (
          <>
            <CloudOff className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Offline{pendingCount > 0 ? ` (${pendingCount})` : ''}</span>
          </>
        ) : conflictCount > 0 ? (
          <>
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{conflictCount} Conflict</span>
          </>
        ) : pendingCount > 0 ? (
          <>
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>Sync ({pendingCount})</span>
          </>
        ) : (
          <>
            <Wifi className="w-3.5 h-3.5 text-emerald-700" />
            <span className="hidden sm:inline">Synced</span>
          </>
        )}
      </button>
    </div>
  );
}
