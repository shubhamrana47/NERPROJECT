/**
 * Lightweight IndexedDB persistence for NER-App local-first mode.
 *
 * Stores the active document(s) locally in the browser (~2 ms writes, 100+ MB
 * capacity, survives page refreshes and works completely offline).
 */

const DB_NAME = 'ner_app_local_v1';
const DB_VERSION = 1;
const STORE_DOCS = 'documents';

let dbPromise = null;

export function hasIndexedDB() {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDB() {
  if (!hasIndexedDB()) {
    return Promise.reject(new Error('IndexedDB is not available in this environment'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DOCS)) {
        const store = db.createObjectStore(STORE_DOCS, { keyPath: '_id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Failed to open IndexedDB'));
    };
  });
  return dbPromise;
}

export async function idbPutDocument(doc) {
  if (!hasIndexedDB() || !doc?._id) return doc;
  const db = await openDB();
  const record = { ...doc, updatedAt: new Date().toISOString() };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCS, 'readwrite');
    tx.objectStore(STORE_DOCS).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error || new Error('Failed to save document to IndexedDB'));
  });
}

export async function idbGetDocument(id) {
  if (!hasIndexedDB() || !id) return null;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCS, 'readonly');
    const req = tx.objectStore(STORE_DOCS).get(String(id));
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('Failed to read document from IndexedDB'));
  });
}

export async function idbGetLatestDocument() {
  if (!hasIndexedDB()) return null;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCS, 'readonly');
    const req = tx.objectStore(STORE_DOCS).getAll();
    req.onsuccess = () => {
      const all = Array.isArray(req.result) ? req.result : [];
      if (all.length === 0) return resolve(null);
      all.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      resolve(all[0]);
    };
    req.onerror = () => reject(req.error || new Error('Failed to list documents from IndexedDB'));
  });
}

export async function idbDeleteDocument(id) {
  if (!hasIndexedDB() || !id) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOCS, 'readwrite');
    tx.objectStore(STORE_DOCS).delete(String(id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete document from IndexedDB'));
  });
}
