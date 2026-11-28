import type { SaveGame } from '../core/types';

const DB_NAME = 'elemental_saga_db';
const STORE = 'saves';
const LOCAL_KEY = 'elemental_saga_save_v2';
const KEYS = {
  primary: 'primary_save',
  migration: 'migration_backup',
  previous: 'pre_import_backup',
  corrupt: 'corrupt_backup',
} as const;

type CopyName = keyof typeof KEYS;
type Copies = Partial<Record<CopyName, unknown>>;
type Changes = Copies & { primary: SaveGame };
export type SaveBackups = Omit<Copies, 'primary'>;
export type SaveWriteResult = { save: SaveGame; error?: never } | { save?: never; error: string };

export const SAVE_CONFLICT = 'Một tab khác đã cập nhật bản lưu. Hãy xuất tiến trình của tab này nếu cần, sau đó tải lại trang.';
export const SAVE_UNAVAILABLE = 'Không thể ghi bản lưu trên thiết bị này. Hãy thử lại hoặc xuất bản lưu JSON trước khi rời trang.';

function describe(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const metadata = (value as Partial<SaveGame>).metadata;
  return metadata && Number.isSafeInteger(metadata.updatedAt)
    ? metadata : null;
}

function sameCopy(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const left = describe(a);
  const right = describe(b);
  if (left && right) {
    return left.updatedAt === right.updatedAt && left.createdAt === right.createdAt && left.saveVersion === right.saveVersion;
  }
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function readLocal(): Copies | null {
  try {
    const text = localStorage.getItem(LOCAL_KEY);
    if (text === null) return {};
    const value = JSON.parse(text);
    if (value?.storageFormat === 'elemental-saga-copies' &&
        value.copies && typeof value.copies === 'object' && !Array.isArray(value.copies)) return value.copies;
    return { primary: value };
  } catch {
    try {
      const text = localStorage.getItem(LOCAL_KEY);
      return text === null ? {} : { primary: text };
    } catch {
      return null;
    }
  }
}

function writeLocal(copies: Copies): boolean {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ storageFormat: 'elemental-saga-copies', copies }));
    return true;
  } catch {
    return false;
  }
}

let dbPromise: Promise<IDBDatabase | null> | undefined;

function openDatabase(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      let blocked = false;
      request.onblocked = () => {
        blocked = true;
        resolve(null);
      };
      request.onerror = () => resolve(null);
      request.onsuccess = () => {
        const db = request.result;
        if (blocked) {
          db.close();
          return;
        }
        db.onclose = () => { dbPromise = undefined; };
        db.onversionchange = () => {
          db.close();
          dbPromise = undefined;
        };
        resolve(db);
      };
    } catch {
      resolve(null);
    }
  }).then((db) => {
    if (!db) dbPromise = undefined;
    return db;
  });
  return dbPromise;
}

function readDatabase(db: IDBDatabase): Promise<Copies | null> {
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, 'readonly');
      const store = transaction.objectStore(STORE);
      const copies: Copies = {};
      for (const name of Object.keys(KEYS) as CopyName[]) {
        const request = store.get(KEYS[name]);
        request.onsuccess = () => {
          if (request.result !== undefined) copies[name] = request.result;
        };
      }
      transaction.oncomplete = () => resolve(copies);
      transaction.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeDatabase(db: IDBDatabase, expected: unknown, changes: Changes): Promise<'saved' | 'conflict' | 'failed'> {
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      let outcome: 'saved' | 'conflict' = 'saved';
      transaction.oncomplete = () => resolve(outcome);
      transaction.onabort = () => resolve('failed');
      const current = store.get(KEYS.primary);
      current.onsuccess = () => {
        if (!sameCopy(current.result, expected)) {
          outcome = 'conflict';
          return;
        }
        try {
          for (const name of Object.keys(changes) as CopyName[]) {
            store.put(changes[name], KEYS[name]);
          }
        } catch {
          transaction.abort();
        }
      };
    } catch {
      resolve('failed');
    }
  });
}

export async function readSaveStorage() {
  const db = await openDatabase();
  const database = db ? await readDatabase(db) : null;
  const local = readLocal();
  const dbPrimary = database?.primary;
  const mirror = local?.primary;
  // A fallback committed after an IndexedDB write failure may be newer than IndexedDB.
  const mirrorTime = describe(mirror)?.updatedAt;
  const dbTime = describe(dbPrimary)?.updatedAt;
  const usesMirror = mirror !== undefined && (dbPrimary === undefined ||
    (mirrorTime !== undefined && dbTime !== undefined && mirrorTime > dbTime));
  const copies = usesMirror ? { ...database, ...local } : { ...local, ...database };
  return { db, database, local, copies, usesMirror, primary: copies.primary };
}

export type SaveStorage = Awaited<ReturnType<typeof readSaveStorage>>;

export async function commitSaveStorage(
  storage: SaveStorage, save: SaveGame, backups: SaveBackups = {},
): Promise<SaveWriteResult> {
  const clock = Date.now();
  const stamped: SaveGame = {
    ...save,
    metadata: {
      ...save.metadata,
      updatedAt: Math.max(clock, (describe(storage.primary)?.updatedAt ?? 0) + 1),
    },
  };
  const changes = { ...(storage.usesMirror ? storage.copies : {}), ...backups, primary: stamped };
  if (storage.db && storage.database) {
    const result = await writeDatabase(storage.db, storage.database.primary, changes);
    if (result === 'conflict') return { error: SAVE_CONFLICT };
    if (result === 'saved') {
      writeLocal({ ...storage.copies, ...changes });
      return { save: stamped };
    }
  }
  const local = readLocal();
  if (local && !sameCopy(local.primary, storage.local?.primary)) return { error: SAVE_CONFLICT };
  if (local && writeLocal({ ...local, ...storage.copies, ...changes })) return { save: stamped };
  return { error: SAVE_UNAVAILABLE };
}

export function matchesStoredSave(storage: SaveStorage, expected: unknown) {
  return sameCopy(storage.primary, expected);
}

let operationQueue: Promise<unknown> = Promise.resolve();

export function withSaveAccess<T>(operation: () => Promise<T>): Promise<T> {
  const result = operationQueue.then(() => {
    const locks = globalThis.navigator?.locks;
    // IndexedDB also checks the observed primary in the write transaction.
    return locks ? locks.request('elemental-saga-save', operation) : operation();
  });
  operationQueue = result.catch(() => {});
  return result;
}
