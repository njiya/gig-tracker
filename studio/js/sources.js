// Folders outside Studio: Google Drive (through a Google sign-in pop-up) and folders on this computer
// (Chrome and Edge can open a folder with your permission). Used by Assets and the B-roll organizer.
import { S, save } from './store.js';
import { db } from './db.js';

/* =============================== Google Drive =============================== */
const API = 'https://www.googleapis.com/drive/v3';
const SCOPE = 'https://www.googleapis.com/auth/drive';
export const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FILE_FIELDS = 'id,name,mimeType,size,modifiedTime,createdTime,parents,thumbnailLink,imageMediaMetadata(width,height,time),videoMediaMetadata(width,height,durationMillis)';
let tok = null;
try { tok = JSON.parse(localStorage.getItem('studio_gtok') || 'null'); } catch (e) {}
let gisP = null;
function gis() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  if (!gisP) gisP = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res(); s.onerror = () => { gisP = null; rej(new Error("Couldn't load Google sign-in. Check your connection.")); };
    document.head.append(s);
  });
  return gisP;
}
export const drive = {
  clientId: () => (S.studio.gClientId || '').trim(),
  ready: () => !!(tok && tok.exp > Date.now() + 30000),
  /** Load Google's script early so the sign-in pop-up opens straight from a click */
  preload() { if (drive.clientId()) gis().catch(() => {}); },
  forget() { tok = null; localStorage.removeItem('studio_gtok'); },
  async connect() {
    if (drive.ready()) return tok.t;
    const cid = drive.clientId();
    if (!cid) { const e = new Error('Add your Google client ID on the Assets page first.'); e.code = 'no-client'; throw e; }
    await gis();
    return new Promise((res, rej) => {
      const tc = google.accounts.oauth2.initTokenClient({
        client_id: cid, scope: SCOPE, hint: S.studio.gHint || undefined,
        callback: r => {
          if (r.error) return rej(new Error(r.error_description || r.error));
          tok = { t: r.access_token, exp: Date.now() + (Number(r.expires_in || 3600) - 60) * 1000 };
          localStorage.setItem('studio_gtok', JSON.stringify(tok)); res(tok.t);
        },
        error_callback: e => rej(new Error(e && e.type === 'popup_closed' ? 'Google sign-in was closed' : e && e.type === 'popup_failed_to_open' ? 'The browser blocked the Google pop-up. Allow pop-ups for this site and try again.' : (e && (e.message || e.type)) || 'Google sign-in failed')),
      });
      tc.requestAccessToken({ prompt: '' });
    });
  },
  async api(path, opt = {}) {
    const t = await drive.connect();
    const r = await fetch(path.startsWith('http') ? path : API + path, { ...opt, headers: { Authorization: 'Bearer ' + t, ...(opt.headers || {}) } });
    if (r.status === 401) { drive.forget(); throw new Error('Google sign-in expired. Click Connect again.'); }
    if (!r.ok) {
      let m = r.status + ' ' + r.statusText;
      try { const j = await r.json(); m = (j.error && j.error.message) || m; } catch (e) {}
      if (/has not been used|is disabled/i.test(m)) m = 'Turn on the Google Drive API in your Google Cloud project (see the steps on the Assets page).';
      throw new Error(m);
    }
    return r;
  },
  json: async (path, opt) => (await drive.api(path, opt)).json(),
  /** Files and folders directly inside a folder */
  async list(folderId) {
    const out = []; let page = '';
    do {
      const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
      const j = await drive.json(`/files?q=${q}&pageSize=1000&fields=nextPageToken,files(${FILE_FIELDS})${page ? '&pageToken=' + page : ''}&supportsAllDrives=true&includeItemsFromAllDrives=true`);
      out.push(...j.files); page = j.nextPageToken || '';
    } while (page);
    return out;
  },
  /** Every file under a folder, with its path of folder names. depth 0 = only the folder itself. */
  async walk(folderId, depth = 4, path = '', out = []) {
    for (const f of await drive.list(folderId)) {
      if (f.mimeType === FOLDER_MIME) { if (depth > 0) await drive.walk(f.id, depth - 1, path + f.name + '/', out); }
      else out.push({ ...f, path: path + f.name, folder: path.replace(/\/$/, ''), parent: folderId });
    }
    return out;
  },
  get: id => drive.json(`/files/${id}?fields=id,name,mimeType,parents,webViewLink&supportsAllDrives=true`),
  async child(parentId, name, create = true) {
    const q = encodeURIComponent(`'${parentId}' in parents and name='${name.replace(/['\\]/g, '\\$&')}' and mimeType='${FOLDER_MIME}' and trashed=false`);
    const j = await drive.json(`/files?q=${q}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`);
    if (j.files.length) return j.files[0].id;
    if (!create) return null;
    const f = await drive.json('/files?fields=id&supportsAllDrives=true', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId] }) });
    return f.id;
  },
  /** Folder id for a path like "Cafe/Vertical" under root, made if missing (cached per run) */
  async path(rootId, parts, cache = new Map()) {
    let id = rootId, key = rootId;
    for (const p of parts) { key += '/' + p; if (!cache.has(key)) cache.set(key, await drive.child(id, p)); id = cache.get(key); }
    return id;
  },
  blob: async id => (await drive.api(`/files/${id}?alt=media&supportsAllDrives=true`)).blob(),
  move: (id, from, to, name) => drive.json(`/files/${id}?addParents=${to}&removeParents=${from}&fields=id,parents,name&supportsAllDrives=true`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(name ? { name } : {}) }),
  idFrom(s) {
    s = String(s || '').trim();
    const m = s.match(/\/folders\/([\w-]{10,})/) || s.match(/[?&]id=([\w-]{10,})/);
    if (m) return m[1];
    return /^[\w-]{20,}$/.test(s) ? s : (s === 'root' ? 'root' : '');
  },
  link: id => `https://drive.google.com/drive/folders/${id}`,
};

/* =========================== Folders on this computer =========================== */
export const local = {
  supported: () => typeof window.showDirectoryPicker === 'function',
  async pick(key) {
    const h = await window.showDirectoryPicker({ id: 'studio-' + key, mode: 'readwrite' });
    await db.put('kv', h, 'dir:' + key); return h;
  },
  get: key => db.get('kv', 'dir:' + key),
  set: (key, h) => db.put('kv', h, 'dir:' + key),
  async can(h, write = true) { try { return (await h.queryPermission({ mode: write ? 'readwrite' : 'read' })) === 'granted'; } catch (e) { return false; } },
  /** Ask for access (needs a click). */
  async allow(h, write = true) {
    if (await local.can(h, write)) return true;
    try { return (await h.requestPermission({ mode: write ? 'readwrite' : 'read' })) === 'granted'; } catch (e) { return false; }
  },
  /** Every file under a folder: {name, path, folder, handle, dir} */
  async walk(dir, depth = 4, path = '', out = []) {
    for await (const [name, h] of dir.entries()) {
      if (name.startsWith('.') || name === 'desktop.ini' || name === 'Thumbs.db') continue;
      if (h.kind === 'directory') { if (depth > 0) await local.walk(h, depth - 1, path + name + '/', out); }
      else out.push({ name, path: path + name, folder: path.replace(/\/$/, ''), handle: h, dir });
    }
    return out;
  },
  async sub(root, parts, create = true) { let d = root; for (const p of parts) d = await d.getDirectoryHandle(p, { create }); return d; },
  async exists(dir, name) { try { await dir.getFileHandle(name); return true; } catch (e) { return false; } },
  /** Move a file into another folder. Uses the browser's move when it can, otherwise copy then delete. Returns the new handle. */
  async move(f, toDir, newName) {
    if (typeof f.handle.move === 'function') {
      try { await f.handle.move(toDir, newName); return f.handle; } catch (e) { if (!['NotSupportedError', 'TypeError', 'InvalidModificationError'].includes(e.name)) throw e; }
    }
    const file = await f.handle.getFile();
    const nh = await toDir.getFileHandle(newName, { create: true });
    const w = await nh.createWritable(); await file.stream().pipeTo(w);
    await f.dir.removeEntry(f.name);
    return nh;
  },
};

/** Free name in a folder: "name.mp4", "name (2).mp4", … */
export async function freeName(name, taken) {
  const m = name.match(/^(.*?)(\.[^.]*)?$/); let n = 1, out = name;
  while (await taken(out)) { n++; out = `${m[1]} (${n})${m[2] || ''}`; }
  return out;
}

/** Read a linked file (see the B-roll organizer) */
export async function linkBlob(link) {
  if (link.src === 'drive') return drive.blob(link.fid);
  const h = link.h;
  if (!(await local.allow(h, false))) throw new Error('Allow access to your B-roll folder (B-roll page) to use this clip');
  return h.getFile();
}
