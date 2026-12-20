import type {
  AwardImage,
  LogSource,
  NormalizedQSO,
  ParseNotice,
  TzMode,
  WrappedWindow,
} from '../types';

/**
 * Small IndexedDB wrapper for the on-device session snapshot.
 *
 * The app promises that logs never leave the browser. Persisting the snapshot
 * in IndexedDB keeps that promise (same origin, same device) while making a
 * refresh or accidental tab close non-destructive. Every operation degrades
 * quietly to a no-op when storage is unavailable (private mode, quota, etc.).
 */

const DB_NAME = 'ham-wrapped-local';
const DB_VERSION = 1;
const STORE_SESSION = 'session';
const STORE_AWARDS = 'awards';
const SESSION_KEY = 'current';

export interface PersistedSession {
  allQsos: NormalizedQSO[];
  source: LogSource;
  logName: string;
  selectedYear: number | null;
  wrappedWindow: WrappedWindow | null;
  displayTz: TzMode;
  localYearBucket: boolean;
  logNotices: ParseNotice[];
  savedAt?: number;
}

export interface PersistedAward {
  id: string;
  name: string;
  blob: Blob;
  width: number;
  height: number;
  year?: number;
  captionZh?: string;
  captionEn?: string;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SESSION)) db.createObjectStore(STORE_SESSION);
      if (!db.objectStoreNames.contains(STORE_AWARDS)) db.createObjectStore(STORE_AWARDS, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        try {
          const tx = db.transaction(storeName, mode);
          let result: T | null = null;
          const req = work(tx.objectStore(storeName));
          if (req) {
            req.onsuccess = () => {
              result = (req.result as T) ?? null;
            };
          }
          tx.oncomplete = () => resolve(result);
          tx.onerror = () => resolve(null);
          tx.onabort = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

export async function saveSession(session: PersistedSession): Promise<void> {
  await runTx(STORE_SESSION, 'readwrite', (store) =>
    store.put({ ...session, savedAt: Date.now() }, SESSION_KEY),
  );
}

export async function loadSession(): Promise<PersistedSession | null> {
  const raw = await runTx<PersistedSession>(STORE_SESSION, 'readonly', (store) => store.get(SESSION_KEY));
  if (!raw || !Array.isArray(raw.allQsos) || !raw.allQsos.length) return null;
  return raw;
}

export async function loadPersistedAwards(): Promise<PersistedAward[]> {
  const rows = await runTx<PersistedAward[]>(STORE_AWARDS, 'readonly', (store) => store.getAll());
  if (!Array.isArray(rows)) return [];
  return rows.filter((row) => row && row.blob instanceof Blob);
}

/** Fire-and-forget helpers used by store actions after the UI state updates. */
export function persistAward(award: AwardImage): void {
  if (!award.blob) return;
  const record: PersistedAward = {
    id: award.id,
    name: award.name,
    blob: award.blob,
    width: award.width,
    height: award.height,
    year: award.year,
    captionZh: award.captionZh,
    captionEn: award.captionEn,
  };
  void runTx(STORE_AWARDS, 'readwrite', (store) => store.put(record)).catch(() => undefined);
}

export function forgetAward(id: string): void {
  void runTx(STORE_AWARDS, 'readwrite', (store) => store.delete(id)).catch(() => undefined);
}
