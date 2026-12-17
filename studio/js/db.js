// On-device storage (IndexedDB). Video and audio files never leave this computer:
// only titles, scripts and checklists sync to the account.
const NAME = 'enji-studio', VER = 1;
let dbp;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('media')) d.createObjectStore('media', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('edits')) d.createObjectStore('edits', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
function tx(store, mode, fn) {
  return open().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    let out; const r = fn(s);
    if (r) r.onsuccess = () => { out = r.result; };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  }));
}
export const db = {
  get: (store, key) => tx(store, 'readonly', s => s.get(key)),
  all: (store) => tx(store, 'readonly', s => s.getAll()),
  put: (store, val, key) => tx(store, 'readwrite', s => key === undefined ? s.put(val) : s.put(val, key)),
  del: (store, key) => tx(store, 'readwrite', s => s.delete(key)),
};

/* Media metadata cache (without blobs) so lists render fast */
let metaCache = null;
export async function mediaList() {
  if (metaCache) return metaCache;
  const all = await db.all('media');
  metaCache = all.map(({ blob, ...m }) => m).sort((a, b) => (b.created || 0) - (a.created || 0));
  return metaCache;
}
export async function mediaPut(m) { await db.put('media', m); metaCache = null; }
export async function mediaDel(id) { await db.del('media', id); metaCache = null; urls.delete(id); }
export async function mediaPatch(id, patch) {
  const m = await db.get('media', id); if (!m) return;
  Object.assign(m, patch); await db.put('media', m); metaCache = null;
}
const urls = new Map();
/** Object URL for a media item's file (kept for the session) */
export async function mediaURL(id) {
  if (urls.has(id)) return urls.get(id);
  const b = await mediaBlob(id); if (!b) return null;
  const u = URL.createObjectURL(b); urls.set(id, u); return u;
}
/** The file of a media item. Linked items (from the B-roll organizer) are read from their folder:
 *  files on this computer are read in place, Google Drive files are downloaded once and kept. */
export async function mediaBlob(id) {
  const m = await db.get('media', id); if (!m) return null;
  if (m.blob) return m.blob;
  if (!m.link) return null;
  const { linkBlob } = await import('./sources.js');
  const b = await linkBlob(m.link);
  if (m.link.src === 'drive') { m.blob = b; await db.put('media', m); metaCache = null; }
  return b;
}
export async function storageInfo() {
  try { const e = await navigator.storage.estimate(); return e; } catch (e) { return null; }
}
export async function persist() { try { return await navigator.storage.persist(); } catch (e) { return false; } }
