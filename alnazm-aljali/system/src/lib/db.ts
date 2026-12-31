// تخزين محلي: IndexedDB أساسًا، ثم localStorage احتياطًا، ثم الذاكرة فقط مع تنبيه.
import type { AppState } from './types';

const DB = 'rahlati';
const STORE = 'kv';
export type StorageMode = 'indexeddb' | 'localstorage' | 'memory';

let mode: StorageMode = 'memory';
let dbp: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined') throw new Error('no-idb');
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('blocked'));
    } catch (e) { reject(e); }
  });
  return dbp;
}

function idbGet<T>(key: string): Promise<T | undefined> {
  return openDB().then((db) => new Promise<T | undefined>((res, rej) => {
    const tx = db.transaction(STORE, 'readonly');
    const r = tx.objectStore(STORE).get(key);
    r.onsuccess = () => res(r.result as T | undefined);
    r.onerror = () => rej(r.error);
  }));
}
function idbPut(key: string, val: unknown): Promise<void> {
  return openDB().then((db) => new Promise<void>((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(val, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  }));
}
function idbKeys(): Promise<string[]> {
  return openDB().then((db) => new Promise<string[]>((res, rej) => {
    const r = db.transaction(STORE, 'readonly').objectStore(STORE).getAllKeys();
    r.onsuccess = () => res(r.result as string[]);
    r.onerror = () => rej(r.error);
  }));
}
function idbDel(key: string): Promise<void> {
  return openDB().then((db) => new Promise<void>((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  }));
}

const LS_KEY = 'rahlati:state';
function lsOK(): boolean {
  try { localStorage.setItem('rahlati:t', '1'); localStorage.removeItem('rahlati:t'); return true; } catch { return false; }
}

/** يحدد وضع التخزين ويحمّل الحالة المحفوظة إن وجدت */
export async function initStorage(): Promise<{ mode: StorageMode; state: unknown | null }> {
  try {
    await openDB();
    const state = await idbGet<unknown>('state');
    mode = 'indexeddb';
    return { mode, state: state ?? null };
  } catch {
    dbp = null;
    if (lsOK()) {
      mode = 'localstorage';
      try { const raw = localStorage.getItem(LS_KEY); return { mode, state: raw ? JSON.parse(raw) : null }; } catch { return { mode, state: null }; }
    }
    mode = 'memory';
    return { mode, state: null };
  }
}

export function storageMode() { return mode; }

export async function saveState(state: AppState): Promise<boolean> {
  try {
    if (mode === 'indexeddb') { await idbPut('state', state); return true; }
    if (mode === 'localstorage') { localStorage.setItem(LS_KEY, JSON.stringify(state)); return true; }
  } catch (e) {
    console.warn('تعذر الحفظ', e);
    return false;
  }
  return false;
}

/** نسخة احتياطية داخلية قبل الاستبدال (يُحتفظ بآخر 3) */
export async function saveInternalBackup(state: AppState): Promise<void> {
  const key = `backup:${new Date().toISOString()}`;
  try {
    if (mode === 'indexeddb') {
      await idbPut(key, state);
      const keys = (await idbKeys()).filter((k) => k.startsWith('backup:')).sort();
      for (const k of keys.slice(0, Math.max(0, keys.length - 3))) await idbDel(k);
    } else if (mode === 'localstorage') {
      localStorage.setItem('rahlati:backup', JSON.stringify(state));
    }
  } catch { /* أفضل جهد */ }
}

export async function listInternalBackups(): Promise<string[]> {
  try {
    if (mode === 'indexeddb') return (await idbKeys()).filter((k) => k.startsWith('backup:')).sort().reverse();
    if (mode === 'localstorage') return localStorage.getItem('rahlati:backup') ? ['backup:local'] : [];
  } catch { /* */ }
  return [];
}

export async function loadInternalBackup(key: string): Promise<unknown | null> {
  try {
    if (mode === 'indexeddb') return (await idbGet(key)) ?? null;
    if (mode === 'localstorage') { const r = localStorage.getItem('rahlati:backup'); return r ? JSON.parse(r) : null; }
  } catch { /* */ }
  return null;
}

export async function clearAll(): Promise<void> {
  try {
    if (mode === 'indexeddb') { const keys = await idbKeys(); for (const k of keys) if (k === 'state') await idbDel(k); }
    if (mode === 'localstorage') localStorage.removeItem(LS_KEY);
  } catch { /* */ }
}

export async function requestPersist(): Promise<'granted' | 'denied' | 'unsupported'> {
  try {
    if (!navigator.storage?.persist) return 'unsupported';
    if (await navigator.storage.persisted?.()) return 'granted';
    return (await navigator.storage.persist()) ? 'granted' : 'denied';
  } catch { return 'unsupported'; }
}
