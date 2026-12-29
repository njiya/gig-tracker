// Assets: your own fonts, sound effects and elements (stickers, arrows, overlays), read from one folder
// in Google Drive or on this computer. Studio keeps a copy of each file on this device so they work offline.
import { $, $$, esc, toast, modal, uid, tc } from './ui.js';
import { db, mediaList, mediaDel } from './db.js';
import { S, save } from './store.js';
import { drive, local } from './sources.js';
import { FONT_EXTRA } from './render.js';

const EXT = {
  font: /\.(ttf|otf|woff2?)$/i,
  sfx: /\.(mp3|wav|m4a|ogg|opus|aac|flac)$/i,
  element: /\.(png|webp|gif|svg|jpe?g|webm|mp4|mov)$/i,
};
const TOP = { font: /^fonts?$/i, sfx: /^(sounds?|sfx|sound ?effects?|audio)$/i, element: /^(elements?|stickers?|overlays?|graphics?|png)$/i };
export const SUB = { font: 'Fonts', sfx: 'Sounds', element: 'Elements' };
const MAX = 60e6; // copies kept on this device up to this size per file

export function kindFor(name) { return EXT.font.test(name) ? 'font' : EXT.sfx.test(name) ? 'sfx' : EXT.element.test(name) ? 'element' : null; }
function groupFor(folder, kind) {
  const parts = (folder || '').split('/').filter(Boolean);
  if (parts.length && TOP[kind].test(parts[0])) parts.shift();
  return parts.join(' / ');
}
const WORDS = /^(thin|hairline|extra|ultra|light|regular|book|normal|roman|medium|semi|demi|bold|black|heavy|italic|oblique|extralight|ultralight|semibold|demibold|extrabold|ultrabold|variable|vf)$/i;
/** "PlayfairDisplay-SemiBoldItalic.ttf" -> {family:'Playfair Display', weight:600, style:'italic'} */
/* Fonts that can't be shipped with Studio (their licences don't allow it): used when they are installed on this computer or added as a file */
const KNOWN = [['Lemon Milk', /lemon[ _/-]*milk/i, ['LEMON MILK Medium', 'LEMONMILK-Medium', 'LEMON MILK', 'LEMONMILK-Regular', 'Lemon/Milk', 'LemonMilk']], ['Bootzy TM', /bootzy/i, ['Bootzy TM', 'BootzyTM', 'BootzyTM-Regular', 'Bootzy']], ['Exmouth', /exmouth/i, ['Exmouth', 'Exmouth Regular']], ['Blurry', /^blurry\b/i, ['Blurry', 'Blurry Regular', 'Blurry-Regular']]];
export function fontInfo(name) {
  const variable = /\[[^\]]*wght[^\]]*\]|variable|[-_ ]vf\b/i.test(name);
  const base = name.replace(/\.[^.]+$/, '').replace(/\[[^\]]*\]/g, '').replace(/([a-z])([A-Z])/g, '$1 $2');
  const tok = base.split(/[-_ ]+/).filter(Boolean); const tail = [];
  while (tok.length > 1 && WORDS.test(tok[tok.length - 1])) tail.unshift(tok.pop().toLowerCase());
  const s = tail.join(' ');
  const weight = variable ? '100 900' : /thin|hairline/.test(s) ? 100 : /(extra|ultra) ?light/.test(s) ? 200 : /light/.test(s) ? 300 : /medium/.test(s) ? 500
    : /(semi|demi) ?bold/.test(s) ? 600 : /(extra|ultra) ?bold/.test(s) ? 800 : /black|heavy/.test(s) ? 900 : /bold/.test(s) ? 700 : 400;
  const fam = tok.join(' ').trim() || name, known = KNOWN.find(k => k[1].test(name));
  return { family: known ? known[0] : fam, weight, style: /italic|oblique/.test(s) ? 'italic' : 'normal' };
}
const mimeOf = n => ({ ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', opus: 'audio/ogg', aac: 'audio/aac', flac: 'audio/flac',
  png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', webm: 'video/webm', mp4: 'video/mp4', mov: 'video/quicktime' })[(n.split('.').pop() || '').toLowerCase()] || '';

/* ------------------------------ index and cache ------------------------------ */
let idxCache = null;
export async function assetIndex() { if (!idxCache) idxCache = (await db.get('kv', 'assets')) || { items: [] }; return idxCache; }
export async function assetBlob(it) {
  const c = await db.get('kv', 'ab:' + it.id);
  if (c && c.mod === it.mod) return c.blob;
  let b = it.ref ? await drive.blob(it.ref) : it.hd ? await it.hd.getFile() : null;
  if (!b) return null;
  b = new Blob([b], { type: b.type || mimeOf(it.name) });
  if (b.size <= MAX) await db.put('kv', { mod: it.mod, blob: b }, 'ab:' + it.id);
  return b;
}
function probe(kind, blob) {
  const url = URL.createObjectURL(blob);
  const done = v => { URL.revokeObjectURL(url); return v; };
  const thumbOf = (src, w, h) => { const c = document.createElement('canvas'); const s = 160 / Math.max(w, h, 1); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/png'); };
  return new Promise(res => {
    setTimeout(() => res(done({})), 15000);
    if (kind === 'sfx') { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => res(done({ dur: a.duration })); a.onerror = () => res(done({})); a.src = url; return; }
    if (/^video\//.test(blob.type)) {
      const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true;
      v.onloadedmetadata = () => { v.currentTime = Math.min(.5, v.duration / 2); };
      v.onseeked = () => res(done({ dur: v.duration, w: v.videoWidth, h: v.videoHeight, thumb: thumbOf(v, v.videoWidth, v.videoHeight), video: true }));
      v.onerror = () => res(done({ video: true })); v.src = url; return;
    }
    const i = new Image(); i.onload = () => res(done({ w: i.naturalWidth || 512, h: i.naturalHeight || 512, thumb: thumbOf(i, i.naturalWidth || 512, i.naturalHeight || 512) })); i.onerror = () => res(done({})); i.src = url;
  });
}

/** Read the assets folder again and copy new or changed files to this device. */
export async function scanAssets({ onProgress, ask = true } = {}) {
  const cfg = S.studio.assets; if (!cfg) throw new Error('Choose an assets folder first');
  let files;
  if (cfg.src === 'drive') {
    files = (await drive.walk(cfg.id, 3)).map(f => ({ id: 'd:' + f.id, name: f.name, path: f.path, folder: f.folder, size: +f.size || 0, mod: f.modifiedTime, ref: f.id }));
  } else {
    const h = await local.get('assets'); if (!h) throw Object.assign(new Error('Choose the assets folder on this computer'), { code: 'no-folder' });
    if (!(ask ? await local.allow(h, false) : await local.can(h, false))) throw Object.assign(new Error('Studio needs permission to read the assets folder'), { code: 'permission' });
    const fs = await local.walk(h, 3);
    files = [];
    for (const f of fs) { if (!kindFor(f.name)) continue; const file = await f.handle.getFile(); files.push({ id: 'l:' + f.path, name: f.name, path: f.path, folder: f.folder, size: file.size, mod: String(file.lastModified), hd: f.handle }); }
  }
  files = files.filter(f => kindFor(f.name));
  const old = await assetIndex(); const prev = new Map(old.items.map(i => [i.id, i]));
  const items = [];
  for (let n = 0; n < files.length; n++) {
    const f = files[n], kind = kindFor(f.name);
    onProgress && onProgress(n / files.length, f.name);
    const it = { ...f, kind, group: groupFor(f.folder, kind) };
    const p = prev.get(f.id);
    if (p && p.mod === f.mod && (await db.get('kv', 'ab:' + f.id))) { Object.assign(it, { thumb: p.thumb, dur: p.dur, w: p.w, h: p.h, video: p.video, font: p.font }); items.push(it); continue; }
    if (kind === 'font') it.font = fontInfo(f.name);
    if (f.size > MAX) { items.push(it); continue; }
    try { const b = await assetBlob(it); if (kind !== 'font') Object.assign(it, await probe(kind, b)); }
    catch (e) { console.warn('asset', f.name, e); it.err = String(e.message || e); }
    items.push(it);
  }
  const keep = new Set(items.map(i => i.id));
  for (const i of old.items) if (!keep.has(i.id)) await db.del('kv', 'ab:' + i.id);
  idxCache = { src: cfg.src, root: cfg.id || cfg.name, scanned: Date.now(), items };
  await db.put('kv', idxCache, 'assets');
  await loadFonts();
  return idxCache;
}

/* ------------------------------ fonts ------------------------------ */
const loaded = new Map(); // id+mod -> {ff, family}
let looked = false; // installed fonts are looked up once per visit
const addFace = async (key, family, src, d) => { const ff = new FontFace(family, src, d); await ff.load(); document.fonts.add(ff); loaded.set(key, { ff, family }); };
/** Font files added straight from a post: [{ name, blob }], kept on this device */
export const myFonts = async () => (await db.get('kv', 'my_fonts')) || [];
export async function addFontFiles(files) {
  const list = await myFonts(), names = [];
  for (const f of files) {
    if (!/\.(ttf|otf|woff2?)$/i.test(f.name)) throw new Error(/\.zip$/i.test(f.name) ? 'Unzip the download first, then add the .ttf or .otf files inside' : 'Fonts are .ttf, .otf or .woff files');
    const fam = fontInfo(f.name).family; try { await new FontFace(fam, await f.arrayBuffer()).load(); } catch (e) { throw new Error(`${f.name} could not be read as a font`); }
    const i = list.findIndex(q => q.name === f.name); if (i >= 0) list.splice(i, 1); list.push({ name: f.name, blob: new Blob([await f.arrayBuffer()]), at: Date.now() }); names.push(fam);
  }
  await db.put('kv', list, 'my_fonts'); await loadFonts(); return [...new Set(names)];
}
export async function dropFont(family) { await db.put('kv', (await myFonts()).filter(f => fontInfo(f.name).family !== family), 'my_fonts'); await loadFonts(); }
export async function loadFonts() {
  const idx = await assetIndex();
  const want = new Set();
  for (const it of idx.items.filter(i => i.kind === 'font')) {
    const key = it.id + '|' + it.mod; want.add(key);
    if (loaded.has(key)) continue;
    const c = await db.get('kv', 'ab:' + it.id); if (!c) continue;
    const fi = it.font || fontInfo(it.name);
    try {
      const ff = new FontFace(fi.family, await c.blob.arrayBuffer(), { weight: String(fi.weight), style: fi.style });
      await ff.load(); document.fonts.add(ff); loaded.set(key, { ff, family: fi.family });
    } catch (e) { console.warn('font', it.name, e); }
  }
  for (const f of await myFonts()) {
    const key = 'my:' + f.name + '|' + f.at; want.add(key); if (loaded.has(key)) continue;
    const fi = fontInfo(f.name); try { await addFace(key, fi.family, await f.blob.arrayBuffer(), { weight: String(fi.weight), style: fi.style }); } catch (e) { console.warn('font', f.name, e); }
  }
  if (!looked) { looked = true; await Promise.all(KNOWN.map(([fam, , names]) => addFace('pc:' + fam, fam, names.map(n => `local("${n}")`).join(','), {}).catch(() => {}))); }
  for (const k of loaded.keys()) if (k.startsWith('pc:')) want.add(k);
  for (const [k, v] of loaded) if (!want.has(k)) { document.fonts.delete(v.ff); loaded.delete(k); }
  FONT_EXTRA.splice(0, FONT_EXTRA.length, ...[...new Set([...loaded.values()].map(v => v.family))].sort());
  return FONT_EXTRA;
}

/* ------------------------------ use in edits ------------------------------ */
function svgToPng(blob) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(blob), i = new Image();
    i.onload = () => { const s = 1080 / Math.max(i.naturalWidth || 512, i.naturalHeight || 512); const c = document.createElement('canvas'); c.width = Math.round((i.naturalWidth || 512) * s); c.height = Math.round((i.naturalHeight || 512) * s); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? res(b) : rej(new Error('svg')), 'image/png'); };
    i.onerror = () => { URL.revokeObjectURL(u); rej(new Error("Couldn't read that SVG")); }; i.src = u;
  });
}
/** The media item (in the editor's library) for an asset, made on first use. */
export async function assetMedia(it) {
  const all = await mediaList();
  const have = all.find(m => m.asset === it.id && m.amod === it.mod); if (have) return have;
  for (const m of all.filter(m => m.asset === it.id)) await mediaDel(m.id); // older copy of a changed file
  let blob = await assetBlob(it), name = it.name;
  if (!blob) throw new Error('File not available');
  if (/svg/.test(blob.type) || /\.svg$/i.test(name)) { blob = await svgToPng(blob); name = name.replace(/\.svg$/i, '.png'); }
  const { importFiles } = await import('./media.js');
  const [m] = await importFiles([new File([blob], name, { type: blob.type || mimeOf(name) })], { asset: it.id, amod: it.mod, tags: [it.kind === 'sfx' ? 'sfx' : 'element'] });
  return m;
}

/* ------------------------------ Google Drive setup ------------------------------ */
export function googleSetup() {
  return new Promise(done => {
    const s = modal({ title: 'Connect Google Drive', wide: true, body: `
      <p class="t2" style="margin:0">Studio uses the same Google Cloud project as Mail. Three changes there, once:</p>
      <ol class="steps-list">
        <li>Open <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener">Google Drive API</a> in that project and click <b>Enable</b>.</li>
        <li>In <a href="https://console.cloud.google.com/auth/scopes" target="_blank" rel="noopener">Google Auth Platform → Data access</a>, click <b>Add or remove scopes</b>, add <code>https://www.googleapis.com/auth/drive</code>, and save.</li>
        <li>In <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Clients</a>, open the Web client Mail uses. Check that <code>https://njiya.github.io</code> is under Authorized JavaScript origins, then copy its <b>Client ID</b>.</li>
      </ol>
      <div class="field"><label>Client ID</label><input id="gcid" value="${esc(S.studio.gClientId || '')}" placeholder="1234-abc.apps.googleusercontent.com"></div>
      <div class="field"><label>Google account to use (optional)</label><input id="gh" type="email" value="${esc(S.studio.gHint || '')}" placeholder="you@gmail.com"></div>
      <p class="small muted" style="margin:0">Google shows a "Google hasn't verified this app" screen while the app is in testing. Click Continue. Studio only touches the folders you point it at.</p>`,
      foot: `<button class="btn" data-x>Cancel</button><button class="btn p" id="gOk">Save</button>`, onClose: () => done(!!drive.clientId()) });
    $('#gOk', s).onclick = () => {
      const v = $('#gcid', s).value.trim();
      if (!/\.apps\.googleusercontent\.com$/.test(v)) { toast('That does not look like a client ID. It ends in .apps.googleusercontent.com'); return; }
      S.studio.gClientId = v; S.studio.gHint = $('#gh', s).value.trim(); save(); drive.forget(); drive.preload(); s.close();
    };
  });
}

/** Ask for a Drive folder: paste a link, or let Studio make one. Returns {id,name} or null. */
export function pickDriveFolder({ title, makeName, subs = [] }) {
  drive.preload();
  return new Promise(done => {
    let out = null;
    const s = modal({ title, body: `
      <button class="btn p" id="dfNew" style="justify-content:center"><i class="fa-brands fa-google-drive"></i>Make a "${esc(makeName)}" folder in My Drive</button>
      ${subs.length ? `<p class="small muted" style="margin:0">With ${subs.map(x => `<code>${esc(x)}</code>`).join(', ')} inside.</p>` : ''}
      <div class="or small muted" style="text-align:center">or use a folder you already have</div>
      <div class="field"><label>Folder link</label><input id="dfL" placeholder="https://drive.google.com/drive/folders/…"></div>`,
      foot: `<button class="btn" data-x>Cancel</button><button class="btn" id="dfUse">Use this folder</button>`, onClose: () => done(out) });
    const finish = v => { out = v; s.close(); };
    $('#dfNew', s).onclick = async () => {
      try {
        await drive.connect();
        const id = await drive.child('root', makeName);
        for (const x of subs) await drive.child(id, x);
        finish({ id, name: makeName });
      } catch (e) { toast(e.message, 5000); }
    };
    $('#dfUse', s).onclick = async () => {
      const id = drive.idFrom($('#dfL', s).value); if (!id) return toast('Paste the link of a Drive folder');
      try {
        await drive.connect();
        const f = await drive.get(id);
        if (f.mimeType !== 'application/vnd.google-apps.folder') return toast('That link is a file, not a folder');
        for (const x of subs) await drive.child(id, x);
        finish({ id, name: f.name });
      } catch (e) { toast(e.message, 5000); }
    };
  });
}

/* ------------------------------ Assets page ------------------------------ */
const ago = t => { if (!t) return 'never'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
let audio = null;
export async function assetsPage(main) {
  await loadFonts();
  const cfg = S.studio.assets;
  let idx = await assetIndex();
  let lh = cfg && cfg.src === 'local' ? await local.get('assets') : null;
  const canLocal = lh ? await local.can(lh, false) : false;
  const by = k => idx.items.filter(i => i.kind === k);
  const fonts = by('font'), sfx = by('sfx'), els = by('element');
  const fams = [...new Map(fonts.map(f => [(f.font || fontInfo(f.name)).family, f])).keys()];
  const sample = localStorage.getItem('studio_spec') || 'day in my life';
  const head = `<div class="head"><div><h1>Assets<span class="hand">your kit</span></h1><div class="sub">Fonts, sound effects and stickers from one folder, ready in the editor and the thumbnail maker</div></div>
    <div class="acts">${cfg ? `${cfg.src === 'drive' ? `<a class="btn" href="${drive.link(cfg.id)}" target="_blank" rel="noopener"><i class="fa-brands fa-google-drive"></i>Open in Drive</a>` : ''}<button class="btn p" id="aSync"><i class="fa-solid fa-rotate"></i>Sync now</button>` : ''}</div></div>`;
  const tips = `<div class="kit-tips"><div class="lab">How to add files</div>
      <div><b><i class="fa-solid fa-font"></i>Fonts</b><span>.ttf, .otf or .woff2 in <code>Fonts</code>. Name files like <code>Family-Bold.ttf</code> and Studio groups the weights.</span></div>
      <div><b><i class="fa-solid fa-volume-high"></i>Sounds</b><span>.mp3, .wav or .m4a in <code>Sounds</code>. Subfolders such as <code>Sounds/Whoosh</code> get their own section.</span></div>
      <div><b><i class="fa-solid fa-shapes"></i>Elements</b><span>PNG, SVG or WebP with a see-through background, or a WebM with transparency, in <code>Elements</code>. Each subfolder gets its own section.</span></div>
      <p>Studio keeps a copy of each file on this device, so edits still work offline. Use files you have the licence for.</p></div>`;
  const choose = `<div class="kit-pick">
      <div class="kit-opt"><div class="src-ic"><i class="fa-brands fa-google-drive"></i></div><h3>Google Drive</h3>
        <p>Keep assets in Drive so every computer gets them. Claude in this project can open the same folder when you ask for help.</p>
        <button class="btn p" id="useDrive"><i class="fa-brands fa-google-drive"></i>Use Google Drive</button></div>
      <div class="kit-opt"><div class="src-ic"><i class="fa-solid fa-laptop"></i></div><h3>A folder on this computer</h3>
        <p>Works in Chrome and Edge. Tip: pick a folder inside Google Drive for desktop to get both.</p>
        <button class="btn" id="useLocal"${local.supported() ? '' : ' disabled title="Needs Chrome or Edge on a computer"'}><i class="fa-solid fa-folder-open"></i>Choose folder</button></div></div>
      <div class="kit-tree demo"><div class="lab">Studio sets up this folder for you</div><div class="tr-r root"><i class="fa-solid fa-folder"></i>Studio Assets</div><div class="tr-r"><i class="fa-regular fa-folder"></i>Fonts</div><div class="tr-r"><i class="fa-regular fa-folder"></i>Sounds</div><div class="tr-r"><i class="fa-regular fa-folder"></i>Elements</div></div>`;
  // files sit under the folder they are in; loose ones come last
  const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  const folders = list => { const m = new Map(); [...list].sort((a, b) => natural(a.name, b.name)).forEach(x => { const g = x.group || ''; if (!m.has(g)) m.set(g, []); m.get(g).push(x); }); return [...m].sort(([a], [b]) => !a - !b || natural(a, b)); };
  const secs = { sfx: folders(sfx), element: folders(els) };
  const folded = new Set(JSON.parse(localStorage.getItem('studio_folded') || '[]'));
  const fid = (kind, i) => `kit-${kind}-${i}`, fname = g => g || 'Not in a folder';
  const treeRow = (id, label, n, sub = '') => `<button class="tr-r${sub}" data-jump="${id}"><i class="fa-regular fa-folder"></i><b>${esc(label)}</b><span>${n}</span></button>`;
  const treeSubs = kind => secs[kind].some(([g]) => g) ? secs[kind].map(([g, l], i) => treeRow(fid(kind, i), fname(g), l.length, ' sub')).join('') : '';
  const byFolder = (kind, draw) => secs[kind].some(([g]) => g) ? secs[kind].map(([g, l], i) => { const open = !folded.has(kind + ':' + g); return `<div class="fd${open ? '' : ' shut'}" id="${fid(kind, i)}"><button class="fd-h" data-fold="${esc(kind + ':' + g)}" aria-expanded="${open}"><i class="fa-solid fa-folder${open ? '-open' : ''}"></i><b>${esc(fname(g))}</b><span>${l.length}</span><i class="fa-solid fa-chevron-down ch"></i></button><div class="fd-b">${draw(l)}</div></div>`; }).join('') : draw(secs[kind][0][1]);
  const side = cfg ? `<aside class="kit-side"><div class="kit-src">
      <div class="row" style="gap:12px"><div class="src-ic sm"><i class="${cfg.src === 'drive' ? 'fa-brands fa-google-drive' : 'fa-solid fa-folder'}"></i></div><div style="min-width:0"><b>${cfg.src === 'drive' ? 'Google Drive' : 'This computer'}</b><div class="small muted">Synced ${ago(idx.scanned)}</div></div></div>
      <div class="kit-tree"><div class="tr-r root"><i class="fa-solid fa-folder"></i>${esc(cfg.name || 'Assets')}</div>
        ${treeRow('kit-fonts', 'Fonts', fonts.length)}
        ${treeRow('kit-sounds', 'Sounds', sfx.length)}${treeSubs('sfx')}
        ${treeRow('kit-elements', 'Elements', els.length)}${treeSubs('element')}</div>
      ${cfg.src === 'local' && !lh ? `<button class="btn" id="relink">Choose the folder on this computer</button>` : cfg.src === 'local' && !canLocal ? `<button class="btn" id="allow"><i class="fa-solid fa-lock-open"></i>Allow access</button>` : ''}
      <button class="btn sm ghost" id="aChange" style="align-self:flex-start">Change folder</button></div>${tips}</aside>` : '';
  const secH = (id, title, n, extra = '') => `<div class="kit-h" id="${id}"><b>${title}</b><span>${n}</span>${extra}</div>`;
  const fontSec = `<section class="kit-sec">${secH('kit-fonts', 'Fonts', fams.length, fams.length ? `<label class="spec-in"><i class="fa-solid fa-pen"></i><input id="specIn" value="${esc(sample)}" aria-label="Preview text"></label>` : '')}
    ${fams.length ? `<div class="spec-grid">${fams.map((f, i) => { const ws = fonts.filter(x => (x.font || fontInfo(x.name)).family === f).map(x => (x.font || fontInfo(x.name)).weight); return `<div class="spec" style="--tape:${['#C4DAFF', '#FFF3C4', '#FFDDDD'][i % 3]}"><div class="spec-pv" style="font-family:'${esc(f)}'">${esc(sample)}</div><div class="spec-m"><b>${esc(f)}</b><span class="mono">${ws.map(w => String(w).replace(' ', '–')).join(' · ')}</span></div></div>`; }).join('')}</div>` : '<div class="kit-empty">Nothing yet. Put .ttf, .otf or .woff2 files in the Fonts folder, then Sync now.</div>'}</section>`;
  const sndSec = `<section class="kit-sec">${secH('kit-sounds', 'Sound effects', sfx.length)}
    ${sfx.length ? byFolder('sfx', list => `<div class="snd-grid">${list.map(x => `<div class="snd"><button class="snd-p" data-play="${esc(x.id)}" aria-label="Play ${esc(x.name)}"><i class="fa-solid fa-play"></i></button><div style="min-width:0"><b>${esc(x.name.replace(/\.[^.]+$/, ''))}</b><span class="mono">${x.dur ? (x.dur < 60 ? x.dur.toFixed(1) + 's' : tc(x.dur, true)) : ''}</span></div></div>`).join('')}</div>`) : '<div class="kit-empty">Nothing yet. Put .mp3, .wav or .m4a files in the Sounds folder.</div>'}</section>`;
  const elSec = `<section class="kit-sec">${secH('kit-elements', 'Elements', els.length)}
    ${els.length ? byFolder('element', list => `<div class="sheet-st">${list.map((x, i) => `<div class="stk" title="${esc(x.name)}" style="--tilt:${[-4, 3, -2, 5, -3, 2][i % 6]}deg"><div class="stk-i">${x.thumb ? `<img src="${x.thumb}" alt="">` : '<i class="fa-solid fa-shapes"></i>'}${x.video ? '<span class="d">video</span>' : ''}</div><span>${esc(x.name.replace(/\.[^.]+$/, ''))}</span></div>`).join('')}</div>`) : '<div class="kit-empty">Nothing yet. Put PNG, SVG or WebM files in the Elements folder.</div>'}</section>`;
  main.innerHTML = head + (cfg ? `<div class="kit">${`<div class="kit-main">${fontSec}${sndSec}${elSec}</div>`}${side}</div>` : `<div class="kit"><div class="kit-main">${choose}</div><aside class="kit-side">${tips}</aside></div>`);
  const si = $('#specIn');
  if (si) si.oninput = () => { const v = si.value || 'day in my life'; localStorage.setItem('studio_spec', v); $$('.spec-pv').forEach(e => e.textContent = v); };
  const rerender = () => { if (/^#\/assets/.test(location.hash)) assetsPage(main); };
  const sync = async () => {
    const btn = $('#aSync'); if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-rotate fa-spin"></i>Syncing'; }
    try { const r = await scanAssets({ onProgress: (p, n) => { if (btn) btn.innerHTML = `<i class="fa-solid fa-rotate fa-spin"></i>${Math.round(p * 100)}%`; } }); toast(`Synced ${r.items.length} files`); }
    catch (e) { toast(e.message || String(e), 5000); }
    rerender();
  };
  const useDrive = async () => {
    if (!drive.clientId() && !(await googleSetup())) return;
    const f = await pickDriveFolder({ title: 'Assets folder in Google Drive', makeName: 'Studio Assets', subs: Object.values(SUB) });
    if (!f) return;
    S.studio.assets = { src: 'drive', id: f.id, name: f.name }; save(); await sync();
  };
  const useLocal = async () => {
    try {
      const h = await local.pick('assets');
      for (const x of Object.values(SUB)) await h.getDirectoryHandle(x, { create: true });
      S.studio.assets = { src: 'local', name: h.name }; save(); await sync();
    } catch (e) { if (e.name !== 'AbortError') toast(e.message, 5000); }
  };
  const fold = (el, open) => {
    const h = el.querySelector('.fd-h'), k = h.dataset.fold; el.classList.toggle('shut', !open); h.setAttribute('aria-expanded', open); h.firstElementChild.className = `fa-solid fa-folder${open ? '-open' : ''}`;
    folded[open ? 'delete' : 'add'](k); localStorage.setItem('studio_folded', JSON.stringify([...folded]));
  };
  main.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.fold !== undefined) fold(b.closest('.fd'), b.getAttribute('aria-expanded') !== 'true');
    else if (b.dataset.jump) { const el = document.getElementById(b.dataset.jump); if (!el) return; if (el.classList.contains('shut')) fold(el, true); el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    else if (b.id === 'useDrive') useDrive();
    else if (b.id === 'useLocal' || b.id === 'relink') useLocal();
    else if (b.id === 'aSync') sync();
    else if (b.id === 'allow') { if (await local.allow(lh, false)) sync(); }
    else if (b.id === 'aChange') {
      const s = modal({ title: 'Change the assets folder', body: `<div class="grid2"><button class="btn" id="cD"><i class="fa-brands fa-google-drive"></i>Google Drive</button><button class="btn" id="cL"${local.supported() ? '' : ' disabled'}><i class="fa-solid fa-laptop"></i>This computer</button></div>`, foot: `<button class="btn" data-x>Cancel</button>` });
      $('#cD', s).onclick = () => { s.close(); useDrive(); };
      $('#cL', s).onclick = () => { s.close(); useLocal(); };
    } else if (b.dataset.play) {
      const it = idx.items.find(i => i.id === b.dataset.play); if (!it) return;
      if (audio) { audio.pause(); const was = audio.dataset.id; audio = null; $$('[data-play] i').forEach(i => i.className = 'fa-solid fa-play'); if (was === it.id) return; }
      try { const blob = await assetBlob(it); audio = new Audio(URL.createObjectURL(blob)); audio.dataset.id = it.id; audio.play(); b.querySelector('i').className = 'fa-solid fa-stop'; audio.onended = () => { b.querySelector('i').className = 'fa-solid fa-play'; audio = null; }; }
      catch (er) { toast(er.message, 4000); }
    }
  };
  // quiet refresh when the folder can be read without asking
  if (cfg && Date.now() - (idx.scanned || 0) > 10 * 60e3 && (cfg.src === 'drive' ? drive.ready() : canLocal)) setTimeout(sync, 50);
  return () => { main.onclick = null; if (audio) { audio.pause(); audio = null; } };
}
