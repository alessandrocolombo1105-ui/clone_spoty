/**
 * Piccolo wrapper su IndexedDB usato SOLO dal backend finto.
 * IndexedDB (a differenza di localStorage) può salvare i file MP3 come Blob.
 */
const DB_NAME = 'clone-spoty-mock';
const DB_VERSION = 2;

export type StoreName = 'users' | 'songs' | 'files' | 'favorites' | 'playlists';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      // Versione 1: utenti, brani, file e preferiti
      if (event.oldVersion < 1) {
        const users = db.createObjectStore('users', { keyPath: 'id', autoIncrement: true });
        users.createIndex('email', 'email', { unique: true });
        users.createIndex('username', 'username', { unique: true });
        const songs = db.createObjectStore('songs', { keyPath: 'id', autoIncrement: true });
        songs.createIndex('uploadedBy', 'uploadedBy');
        db.createObjectStore('files', { keyPath: 'songId' });
        const favorites = db.createObjectStore('favorites', { keyPath: ['userId', 'songId'] });
        favorites.createIndex('userId', 'userId');
      }
      // Versione 2: playlist
      if (event.oldVersion < 2) {
        const playlists = db.createObjectStore('playlists', { keyPath: 'id', autoIncrement: true });
        playlists.createIndex('userId', 'userId');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function store(name: StoreName, mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const db = await openDb();
  return db.transaction(name, mode).objectStore(name);
}

export async function dbGet<T>(name: StoreName, key: IDBValidKey): Promise<T | undefined> {
  return done((await store(name, 'readonly')).get(key)) as Promise<T | undefined>;
}

export async function dbGetByIndex<T>(name: StoreName, index: string, key: IDBValidKey): Promise<T | undefined> {
  return done((await store(name, 'readonly')).index(index).get(key)) as Promise<T | undefined>;
}

export async function dbGetAllByIndex<T>(name: StoreName, index: string, key: IDBValidKey): Promise<T[]> {
  return done((await store(name, 'readonly')).index(index).getAll(key)) as Promise<T[]>;
}

export async function dbAdd(name: StoreName, value: unknown): Promise<number> {
  return Number(await done((await store(name, 'readwrite')).add(value)));
}

export async function dbPut(name: StoreName, value: unknown): Promise<void> {
  await done((await store(name, 'readwrite')).put(value));
}

export async function dbDelete(name: StoreName, key: IDBValidKey): Promise<void> {
  await done((await store(name, 'readwrite')).delete(key));
}
