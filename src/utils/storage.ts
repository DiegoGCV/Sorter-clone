import type { RegexRule, SortOptions, SortState } from '../types';

export type AppPhase = 'setup' | 'sorting' | 'results';

export interface StoredItemMeta {
  id: string;
  fileName: string;
  label: string;
  isManuallyEdited: boolean;
}

export interface StoredSessionMeta {
  title?: string;
  options?: SortOptions;
  phase: AppPhase;
  rule: RegexRule;
  items: StoredItemMeta[];
  sortState: SortState | null;
  history: SortState[];
  savedAt: number;
}

export interface LoadedSession {
  meta: StoredSessionMeta;
  blobsById: Map<string, Blob>;
}

const DB_NAME = 'sorter-clone-db';
const DB_VERSION = 1;
const META_STORE = 'meta';
const BLOBS_STORE = 'blobs';
const SESSION_KEY = 'session';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
      if (!db.objectStoreNames.contains(BLOBS_STORE)) {
        db.createObjectStore(BLOBS_STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function saveBlobs(entries: Array<{ id: string; blob: Blob }>): Promise<void> {
  if (entries.length === 0) return;
  const db = await openDatabase();
  try {
    const tx = db.transaction(BLOBS_STORE, 'readwrite');
    const store = tx.objectStore(BLOBS_STORE);
    for (const entry of entries) {
      store.put(entry.blob, entry.id);
    }
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}

export async function deleteBlob(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(BLOBS_STORE, 'readwrite');
    tx.objectStore(BLOBS_STORE).delete(id);
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}

export async function saveSessionMeta(meta: StoredSessionMeta): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(META_STORE, 'readwrite');
    tx.objectStore(META_STORE).put(meta, SESSION_KEY);
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}

export async function loadSession(): Promise<LoadedSession | null> {
  const db = await openDatabase();
  try {
    const tx = db.transaction([META_STORE, BLOBS_STORE], 'readonly');
    const metaStore = tx.objectStore(META_STORE);
    const blobsStore = tx.objectStore(BLOBS_STORE);

    const meta = await new Promise<StoredSessionMeta | undefined>((resolve, reject) => {
      const req = metaStore.get(SESSION_KEY);
      req.onsuccess = () => resolve(req.result as StoredSessionMeta | undefined);
      req.onerror = () => reject(req.error ?? new Error('Failed to load session metadata'));
    });

    if (!meta || meta.items.length === 0) {
      return null;
    }

    const blobsById = new Map<string, Blob>();
    await Promise.all(
      meta.items.map(
        (item) =>
          new Promise<void>((resolve, reject) => {
            const req = blobsStore.get(item.id);
            req.onsuccess = () => {
              if (req.result instanceof Blob) {
                blobsById.set(item.id, req.result);
              }
              resolve();
            };
            req.onerror = () => reject(req.error ?? new Error('Failed to load image blob'));
          }),
      ),
    );

    return { meta, blobsById };
  } finally {
    db.close();
  }
}

export async function clearSavedSession(): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction([META_STORE, BLOBS_STORE], 'readwrite');
    tx.objectStore(META_STORE).clear();
    tx.objectStore(BLOBS_STORE).clear();
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}
