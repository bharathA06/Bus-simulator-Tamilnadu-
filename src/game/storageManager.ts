import type { PlayerProgress } from './gameStore';

const IDB_NAME = 'tn_bus_sim_db';
const IDB_VERSION = 1;
const IDB_STORE = 'progress';
const IDB_RECORD_KEY = 'player_progress_v2';
const IDB_BACKUP_KEY = 'backup_snapshot';
export const PROGRESS_BACKUP_KEY = 'tn_bus_sim_progress_backup_v1';

export interface StorageBreakdown {
  quotaMb: number;
  usageMb: number;
  indexedDbActive: boolean;
  cacheNames: string[];
  cacheEntries: number;
}

export interface ProgressBackupSnapshot {
  backedUpAt: number;
  schemaVersion: number;
  progress: PlayerProgress;
}

function openProgressDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
        resolve(null);
        return;
      }
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveProgressToIndexedDB(progress: PlayerProgress): Promise<boolean> {
  const db = await openProgressDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(progress, IDB_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadProgressFromIndexedDB(): Promise<PlayerProgress | null> {
  const db = await openProgressDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        const res = (req.result as PlayerProgress | undefined) ?? null;
        db.close();
        resolve(res);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export function backupProgressSnapshotSync(progress: PlayerProgress, schemaVersion: number = 3): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const snapshot: ProgressBackupSnapshot = {
      backedUpAt: Date.now(),
      schemaVersion,
      progress,
    };
    window.localStorage.setItem(PROGRESS_BACKUP_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export async function backupProgressSnapshot(
  progress: PlayerProgress,
  schemaVersion: number = 3
): Promise<boolean> {
  const localOk = backupProgressSnapshotSync(progress, schemaVersion);
  const db = await openProgressDb();
  if (!db) return localOk;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const snapshot: ProgressBackupSnapshot = {
        backedUpAt: Date.now(),
        schemaVersion,
        progress,
      };
      store.put(snapshot, IDB_BACKUP_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(localOk);
      };
    } catch {
      db.close();
      resolve(localOk);
    }
  });
}

export async function restoreProgressBackup(): Promise<ProgressBackupSnapshot | null> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PROGRESS_BACKUP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ProgressBackupSnapshot>;
        if (parsed && parsed.progress && typeof parsed.progress === 'object') {
          return {
            backedUpAt: typeof parsed.backedUpAt === 'number' ? parsed.backedUpAt : Date.now(),
            schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 2,
            progress: parsed.progress,
          };
        }
      }
    }
  } catch {
    // Fall through to IndexedDB
  }

  const db = await openProgressDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_BACKUP_KEY);
      req.onsuccess = () => {
        const res = (req.result as ProgressBackupSnapshot | undefined) ?? null;
        db.close();
        resolve(res && res.progress ? res : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function getStorageBreakdown(): Promise<StorageBreakdown> {
  let quotaMb = 0;
  let usageMb = 0;
  let indexedDbActive = false;
  const cacheNames: string[] = [];
  let cacheEntries = 0;

  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      quotaMb = Math.round((est.quota ?? 0) / (1024 * 1024));
      usageMb = Number(((est.usage ?? 0) / (1024 * 1024)).toFixed(2));
    }
  } catch {
    // Ignore unsupported storage estimate API
  }

  try {
    const db = await openProgressDb();
    if (db) {
      indexedDbActive = true;
      db.close();
    }
  } catch {
    indexedDbActive = false;
  }

  try {
    if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
      const keys = await window.caches.keys();
      for (const name of keys) {
        cacheNames.push(name);
        try {
          const cache = await window.caches.open(name);
          const entries = await cache.keys();
          cacheEntries += entries.length;
        } catch {
          // Ignore individual cache read error
        }
      }
    }
  } catch {
    // Ignore Cache API unavailability
  }

  return {
    quotaMb,
    usageMb,
    indexedDbActive,
    cacheNames,
    cacheEntries,
  };
}

export async function clearNonEssentialCaches(): Promise<number> {
  let deleted = 0;
  try {
    if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
      const keys = await window.caches.keys();
      for (const key of keys) {
        const ok = await window.caches.delete(key);
        if (ok) deleted += 1;
      }
    }
  } catch {
    // Ignore errors
  }
  return deleted;
}
