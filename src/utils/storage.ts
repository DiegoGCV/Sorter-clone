import { DEFAULT_APP_TITLE } from '../config';
import type { RegexRule, SortOptions, SortState } from '../types';
import { getProgressPercent } from './mergeSorter';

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

export interface SlotSummary {
  id: string;
  title: string;
  itemCount: number;
  phase: AppPhase;
  progress: number;
  savedAt: number;
}

export interface LoadedSession {
  meta: StoredSessionMeta;
  blobsById: Map<string, Blob>;
}

export interface BootstrappedStorage {
  slots: SlotSummary[];
  activeSlotId: string | null;
  activeSession: LoadedSession | null;
}

const DB_NAME = 'sorter-clone-db';
const DB_VERSION = 1;
const META_STORE = 'meta';
const BLOBS_STORE = 'blobs';

const LEGACY_SESSION_KEY = 'session';
const SLOTS_KEY = 'slots';
const ACTIVE_SLOT_KEY = 'activeSlotId';

function slotMetaKey(slotId: string): string {
  return `slot:${slotId}`;
}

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

function idbGet<T>(store: IDBObjectStore, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
  });
}

function buildSummary(slotId: string, meta: StoredSessionMeta): SlotSummary {
  return {
    id: slotId,
    title: meta.title?.trim() || DEFAULT_APP_TITLE,
    itemCount: meta.items.length,
    phase: meta.phase,
    progress: meta.sortState ? getProgressPercent(meta.sortState) : 0,
    savedAt: meta.savedAt,
  };
}

async function readBlobsForItems(
  blobsStore: IDBObjectStore,
  items: StoredItemMeta[],
): Promise<Map<string, Blob>> {
  const blobsById = new Map<string, Blob>();
  await Promise.all(
    items.map(async (item) => {
      const result = await idbGet<Blob>(blobsStore, item.id);
      if (result instanceof Blob) {
        blobsById.set(item.id, result);
      }
    }),
  );
  return blobsById;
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

export async function bootstrapStorage(): Promise<BootstrappedStorage> {
  const db = await openDatabase();
  try {
    const readTx = db.transaction([META_STORE, BLOBS_STORE], 'readonly');
    const metaStore = readTx.objectStore(META_STORE);
    const blobsStore = readTx.objectStore(BLOBS_STORE);

    let slots = (await idbGet<SlotSummary[]>(metaStore, SLOTS_KEY)) ?? [];
    let activeSlotId = (await idbGet<string>(metaStore, ACTIVE_SLOT_KEY)) ?? null;
    const legacySession = await idbGet<StoredSessionMeta>(metaStore, LEGACY_SESSION_KEY);

    // One-time seamless migration from legacy single-session key
    if (slots.length === 0 && legacySession && legacySession.items.length > 0) {
      const migratedId = 'default';
      const summary = buildSummary(migratedId, legacySession);
      slots = [summary];
      activeSlotId = migratedId;

      const writeTx = db.transaction(META_STORE, 'readwrite');
      const writeMeta = writeTx.objectStore(META_STORE);
      writeMeta.put(legacySession, slotMetaKey(migratedId));
      writeMeta.put(slots, SLOTS_KEY);
      writeMeta.put(migratedId, ACTIVE_SLOT_KEY);
      writeMeta.delete(LEGACY_SESSION_KEY);
      await waitForTransaction(writeTx);

      const blobsById = await readBlobsForItems(
        db.transaction(BLOBS_STORE, 'readonly').objectStore(BLOBS_STORE),
        legacySession.items,
      );

      return {
        slots,
        activeSlotId,
        activeSession: { meta: legacySession, blobsById },
      };
    }

    if (slots.length === 0) {
      return { slots: [], activeSlotId: null, activeSession: null };
    }

    const validActiveId =
      activeSlotId && slots.some((slot) => slot.id === activeSlotId) ? activeSlotId : slots[0].id;

    const meta = await idbGet<StoredSessionMeta>(metaStore, slotMetaKey(validActiveId));
    if (!meta || meta.items.length === 0) {
      return { slots, activeSlotId: validActiveId, activeSession: null };
    }

    const blobsById = await readBlobsForItems(blobsStore, meta.items);
    return {
      slots,
      activeSlotId: validActiveId,
      activeSession: { meta, blobsById },
    };
  } finally {
    db.close();
  }
}

export async function loadSlotSession(slotId: string): Promise<LoadedSession | null> {
  const db = await openDatabase();
  try {
    const tx = db.transaction([META_STORE, BLOBS_STORE], 'readonly');
    const meta = await idbGet<StoredSessionMeta>(tx.objectStore(META_STORE), slotMetaKey(slotId));
    if (!meta || meta.items.length === 0) {
      return null;
    }

    const blobsById = await readBlobsForItems(tx.objectStore(BLOBS_STORE), meta.items);
    return { meta, blobsById };
  } finally {
    db.close();
  }
}

export async function saveSlotSession(
  slotId: string,
  meta: StoredSessionMeta,
): Promise<SlotSummary[]> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(META_STORE, 'readwrite');
    const metaStore = tx.objectStore(META_STORE);

    const existingSlots = (await idbGet<SlotSummary[]>(metaStore, SLOTS_KEY)) ?? [];
    const summary = buildSummary(slotId, meta);
    const hasSlot = existingSlots.some((slot) => slot.id === slotId);
    const nextSlots = hasSlot
      ? existingSlots.map((slot) => (slot.id === slotId ? summary : slot))
      : [summary, ...existingSlots];

    metaStore.put(meta, slotMetaKey(slotId));
    metaStore.put(nextSlots, SLOTS_KEY);
    metaStore.put(slotId, ACTIVE_SLOT_KEY);

    await waitForTransaction(tx);
    return nextSlots;
  } finally {
    db.close();
  }
}

export async function setActiveSlot(slotId: string): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(META_STORE, 'readwrite');
    tx.objectStore(META_STORE).put(slotId, ACTIVE_SLOT_KEY);
    await waitForTransaction(tx);
  } finally {
    db.close();
  }
}

export async function deleteSlotSession(slotId: string): Promise<SlotSummary[]> {
  const db = await openDatabase();
  try {
    const tx = db.transaction([META_STORE, BLOBS_STORE], 'readwrite');
    const metaStore = tx.objectStore(META_STORE);
    const blobsStore = tx.objectStore(BLOBS_STORE);

    const meta = await idbGet<StoredSessionMeta>(metaStore, slotMetaKey(slotId));
    if (meta) {
      for (const item of meta.items) {
        blobsStore.delete(item.id);
      }
    }

    metaStore.delete(slotMetaKey(slotId));

    const existingSlots = (await idbGet<SlotSummary[]>(metaStore, SLOTS_KEY)) ?? [];
    const nextSlots = existingSlots.filter((slot) => slot.id !== slotId);
    metaStore.put(nextSlots, SLOTS_KEY);

    const currentActive = await idbGet<string>(metaStore, ACTIVE_SLOT_KEY);
    if (currentActive === slotId) {
      if (nextSlots.length > 0) {
        metaStore.put(nextSlots[0].id, ACTIVE_SLOT_KEY);
      } else {
        metaStore.delete(ACTIVE_SLOT_KEY);
      }
    }

    await waitForTransaction(tx);
    return nextSlots;
  } finally {
    db.close();
  }
}
