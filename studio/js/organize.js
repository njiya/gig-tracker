// B-roll auto organizer: sorts a folder of clips (Google Drive or this computer) into folders by topic,
// shape and month, with an optional rename. Shows every move first, and the last run can be undone.
import { $, $$, esc, toast, modal, tc, cap } from './ui.js';
import { db, mediaList, mediaPut } from './db.js';
import { S, save } from './store.js';
import { drive, local, freeName } from './sources.js';
import { pickDriveFolder, googleSetup } from './assets.js';

const TF_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
const VID = /\.(mp4|mov|m4v|webm|mkv|avi|3gp)$/i, IMG = /\.(jpe?g|png|webp|heic|heif|gif)$/i;
/** Built-in topics: words to look for in file and folder names (English and Indonesian), and what the AI looks for */
export const TOPICS = {
  cafe: ['coffee cafe kopi latte matcha barista espresso', 'a cup of coffee or a coffee shop'],
  food: ['food makan lunch dinner breakfast sarapan snack resto restaurant eat mie nasi', 'food on a plate'],
  commute: ['commute krl mrt lrt transjakarta busway train kereta ojek gojek grab car mobil bus traffic macet drive motor', 'a commute on a train, bus, car or motorbike'],
  city: ['city street jalan jakarta building gedung sudirman scbd skyline', 'a city street with buildings'],
  office: ['office kantor wfo desk meja laptop work kerja meeting', 'an office desk with a laptop'],
  home: ['home rumah room kamar bed kasur kitchen dapur', 'a cozy room at home'],
  dance: ['dance nari choreo choreography kpop dancer', 'people dancing in a dance studio'],
  gym: ['gym workout lift run lari pilates yoga fitness', 'a gym workout'],
  nature: ['nature tree pohon park taman beach pantai mountain gunung flower bunga garden', 'nature with trees, plants or a beach'],
  sky: ['sky langit sunset sunrise cloud awan rain hujan golden', 'the sky, clouds or a sunset'],
  travel: ['travel trip airport bandara plane pesawat hotel japan korea tokyo seoul kyoto osaka luggage', 'travel, an airport or a plane'],
  people: ['friend friends teman selfie family keluarga', 'people or friends together'],
  night: ['night malam neon nightlife', 'a city at night with lights'],
};
const MODES = { topic: 'Topic', 'topic-shape': 'Topic, then shape', 'month-topic': 'Month, then topic', shape: 'Shape only' };
const DEF = { src: 'local', mode: 'topic-shape', rename: true, smart: false, lib: true, topics: Object.keys(TOPICS) };
function cfg() { const o = S.studio.org || (S.studio.org = {}); for (const k in DEF) if (!(k in o)) o[k] = Array.isArray(DEF[k]) ? [...DEF[k]] : DEF[k]; return o; }

const shapeOf = (w, h) => !w || !h ? '' : h > w * 1.1 ? 'Vertical' : w > h * 1.1 ? 'Horizontal' : 'Square';
const pad = n => String(n).padStart(2, '0');
const ymd = d => d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '';
function dateFrom(name, ...fallbacks) {
  const m = name.match(/(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})/);
  if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return new Date(+m[1], +m[2] - 1, +m[3]);
  for (const f of fallbacks) {
    if (!f) continue;
    const ex = String(f).match(/^(\d{4}):(\d{2}):(\d{2})/); if (ex) return new Date(+ex[1], +ex[2] - 1, +ex[3]);
    const d = new Date(typeof f === 'string' && /^\d+$/.test(f) ? +f : f); if (!isNaN(d)) return d;
  }
  return null;
}
function topicFromWords(text, topics) {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  let best = '', n = 0;
  for (const t of topics) {
    const keys = new Set(((TOPICS[t] || [t])[0] + ' ' + t).toLowerCase().split(/\s+/));
    const hit = words.filter(w => keys.has(w)).length;
    if (hit > n) { best = t; n = hit; }
  }
  return best;
}
let clipP = null;
function clipModel(onP) {
  if (!clipP) clipP = (async () => {
    const tf = await import(TF_URL);
    return tf.pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', { progress_callback: x => { if (x.status === 'progress' && onP) onP(x.progress / 100); } });
  })().catch(e => { clipP = null; throw e; });
  return clipP;
}
const toDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => r(''); f.readAsDataURL(b); });

/* ------------------------------ scanning ------------------------------ */
async function scan(onP) {
  const c = cfg(); const rows = [];
  if (c.src === 'drive') {
    if (!c.drive) throw new Error('Choose a Drive folder first');
    const files = await drive.walk(c.drive.id, 3);
    for (const f of files) {
      if (!VID.test(f.name) && !IMG.test(f.name) && !/^(video|image)\//.test(f.mimeType)) continue;
      const vm = f.videoMediaMetadata || {}, im = f.imageMediaMetadata || {};
      const video = /^video\//.test(f.mimeType) || VID.test(f.name);
      rows.push({ key: 'd_' + f.id, src: 'drive', f, name: f.name, folder: f.folder, kind: video ? 'video' : 'image', size: +f.size || 0,
        w: vm.width || im.width || 0, h: vm.height || im.height || 0, dur: vm.durationMillis ? vm.durationMillis / 1000 : video ? 0 : 3,
        date: dateFrom(f.name, im.time, f.createdTime, f.modifiedTime), thumbUrl: f.thumbnailLink || '' });
    }
  } else {
    const h = await local.get('broll'); if (!h) throw new Error('Choose a folder first');
    if (!(await local.allow(h, true))) throw new Error('Studio needs permission to change files in that folder');
    const files = (await local.walk(h, 3)).filter(f => VID.test(f.name) || IMG.test(f.name));
    const { probeVideo, probeImage } = await import('./media.js');
    for (let i = 0; i < files.length; i++) {
      const f = files[i]; onP && onP(i / files.length, `Reading ${f.name}`);
      const file = await f.handle.getFile(); const video = VID.test(f.name);
      const u = URL.createObjectURL(file); let meta = {};
      try { meta = await (video ? probeVideo : probeImage)(u); } catch (e) {} finally { URL.revokeObjectURL(u); }
      rows.push({ key: 'l_' + f.name + '_' + file.size + '_' + file.lastModified, src: 'local', f, name: f.name, folder: f.folder, kind: video ? 'video' : 'image', size: file.size,
        w: meta.w || 0, h: meta.h || 0, dur: meta.dur || (video ? 0 : 3), date: dateFrom(f.name, file.lastModified), thumb: meta.thumb || '' });
    }
  }
  // topics: names first, then the AI if asked
  for (const r of rows) { r.topic = topicFromWords(r.name.replace(/\.[^.]+$/, '') + ' ' + r.folder, c.topics); r.by = r.topic ? 'name' : ''; }
  if (c.smart) {
    const todo = rows.filter(r => !r.topic);
    if (todo.length) {
      try {
        onP && onP(0, 'Getting the AI ready (about 90 MB, only the first time)');
        const cls = await clipModel(p => onP && onP(p, 'Downloading the AI'));
        const labels = c.topics.map(t => (TOPICS[t] || [0, t])[1]);
        for (let i = 0; i < todo.length; i++) {
          const r = todo[i]; onP && onP(i / todo.length, `Looking at ${r.name}`);
          let img = r.thumb;
          if (!img && r.thumbUrl) { try { const res = await fetch(r.thumbUrl, { referrerPolicy: 'no-referrer' }); if (res.ok) img = r.thumb = await toDataURL(await res.blob()); } catch (e) {} }
          if (!img) continue;
          const out = await cls(img, labels, { hypothesis_template: 'a photo of {}.' });
          const top = out[0]; if (top && top.score >= .22) { r.topic = c.topics[labels.indexOf(top.label)]; r.by = 'ai'; }
        }
      } catch (e) { console.warn(e); toast("The AI couldn't load, so topics come from file names only", 5000); }
    }
  }
  rows.sort((a, b) => (a.date || 0) - (b.date || 0) || a.name.localeCompare(b.name));
  return rows;
}
function plan(rows) {
  const c = cfg(); const count = new Map();
  for (const r of rows) {
    const T = cap(r.topic || 'other'), sh = shapeOf(r.w, r.h) || 'Other shape', mo = r.date ? `${r.date.getFullYear()}-${pad(r.date.getMonth() + 1)}` : 'No date';
    r.parts = c.mode === 'topic' ? [T] : c.mode === 'topic-shape' ? [T, sh] : c.mode === 'month-topic' ? [mo, T] : [sh];
    const ext = (r.name.match(/\.[^.]+$/) || [''])[0].toLowerCase();
    if (c.rename) {
      const base = `${ymd(r.date) || 'undated'} ${(r.topic || 'other').toLowerCase()}`;
      const k = r.parts.join('/') + '|' + base; const n = (count.get(k) || 0) + 1; count.set(k, n);
      r.newName = `${base} ${pad(n)}${ext}`;
    } else r.newName = r.name;
    r.same = r.parts.join('/') === r.folder && r.newName === r.name;
    if (r.on === undefined) r.on = true;
  }
  return rows;
}

/* ------------------------------ apply and undo ------------------------------ */
async function apply(rows, onP) {
  const c = cfg(); const todo = rows.filter(r => r.on && !r.same); const log = []; let fails = 0;
  if (c.src === 'drive') {
    const cache = new Map();
    for (let i = 0; i < todo.length; i++) {
      const r = todo[i]; onP(i / todo.length, r.name);
      try {
        const to = await drive.path(c.drive.id, r.parts, cache);
        await drive.move(r.f.id, r.f.parent, to, r.newName !== r.name ? r.newName : undefined);
        log.push({ fid: r.f.id, from: r.f.parent, to, oldName: r.name, newName: r.newName });
        r.f.parent = to; r.folder = r.parts.join('/'); r.name = r.newName; r.done = true;
      } catch (e) { fails++; r.err = e.message; }
    }
  } else {
    const root = await local.get('broll');
    for (let i = 0; i < todo.length; i++) {
      const r = todo[i]; onP(i / todo.length, r.name);
      try {
        const dir = await local.sub(root, r.parts, true);
        const name = await freeName(r.newName, n => local.exists(dir, n));
        const h = await local.move(r.f, dir, name);
        log.push({ from: r.folder, oldName: r.name, to: r.parts.join('/'), newName: name });
        r.f = { ...r.f, handle: h, dir, name }; r.folder = r.parts.join('/'); r.name = name; r.done = true;
      } catch (e) { fails++; r.err = e.message; }
    }
  }
  if (log.length) await db.put('kv', { src: c.src, root: c.src === 'drive' ? c.drive.id : (await local.get('broll')).name, when: Date.now(), moves: log }, 'org-log');
  return { moved: log.length, fails };
}
async function undoLast(onP) {
  const L = await db.get('kv', 'org-log'); if (!L) return 0; let n = 0;
  const moves = [...L.moves].reverse();
  const linked = (await mediaList()).filter(m => m.link);
  const relink = async (match, name, link) => { const m = linked.find(match); if (!m) return; const rec = await db.get('media', m.id); if (rec) await mediaPut({ ...rec, name, link: link || rec.link }); };
  if (L.src === 'drive') {
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i]; onP(i / moves.length, m.newName);
      try { await drive.move(m.fid, m.to, m.from, m.oldName !== m.newName ? m.oldName : undefined); n++; await relink(x => x.link.fid === m.fid, m.oldName); } catch (e) { console.warn(e); }
    }
  } else {
    const root = await local.get('broll');
    if (!(await local.allow(root, true))) throw new Error('Studio needs permission to change files in that folder');
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i]; onP(i / moves.length, m.newName);
      try {
        const dir = await local.sub(root, m.to.split('/').filter(Boolean), false);
        const handle = await dir.getFileHandle(m.newName);
        const back = await local.sub(root, m.from.split('/').filter(Boolean), true);
        const name = await freeName(m.oldName, x => local.exists(back, x));
        const h = await local.move({ handle, dir, name: m.newName }, back, name); n++;
        await relink(x => x.link.src === 'local' && x.name === m.newName, name, { src: 'local', h });
      } catch (e) { console.warn(e); }
    }
    // tidy the folders the organize made, when they are empty now
    const dirs = [...new Set(moves.flatMap(m => { const p = m.to.split('/').filter(Boolean); return p.map((_, i) => p.slice(0, i + 1).join('/')); }))].sort((a, b) => b.split('/').length - a.split('/').length);
    for (const d of dirs) { const p = d.split('/'); try { const parent = await local.sub(root, p.slice(0, -1), false); await parent.removeEntry(p.at(-1)); } catch (e) {} }
  }
  await db.del('kv', 'org-log');
  return n;
}
/** Put the organized clips in Studio's B-roll library as links (no copies) */
async function addToLibrary(rows) {
  const have = new Map((await mediaList()).map(m => [m.id, m])); let n = 0;
  for (const r of rows.filter(r => r.on && !r.err)) {
    const id = 'lk_' + r.key.replace(/[^\w.-]/g, '_').slice(0, 120);
    const old = have.get(id);
    const tags = [...new Set([...(old ? old.tags || [] : []), (r.topic || 'other').toLowerCase(), (shapeOf(r.w, r.h) || '').toLowerCase()].filter(Boolean))];
    let thumb = r.thumb || (old && old.thumb) || '';
    if (!thumb && r.thumbUrl) { try { const res = await fetch(r.thumbUrl, { referrerPolicy: 'no-referrer' }); if (res.ok) thumb = await toDataURL(await res.blob()); } catch (e) {} }
    const link = r.src === 'drive' ? { src: 'drive', fid: r.f.id } : { src: 'local', h: r.f.handle };
    const rec = old ? await db.get('media', id) : null;
    await mediaPut({ ...(rec || {}), id, name: r.name, kind: r.kind, type: '', size: r.size, w: r.w, h: r.h, dur: r.dur || (r.kind === 'image' ? 3 : 1), thumb, tags, broll: true, created: (rec && rec.created) || Date.now(), link, folder: r.folder });
    n++;
  }
  return n;
}

/* ------------------------------ page ------------------------------ */
let rows = null;
export async function organizePage(main) {
  const c = cfg();
  const lh = await local.get('broll');
  const log = await db.get('kv', 'org-log');
  const ex = plan([{ name: 'IMG_20261203_cafe.mov', folder: '', w: 1080, h: 1920, date: new Date(2026, 11, 3), topic: 'cafe' }])[0];
  const srcInfo = c.src === 'drive'
    ? (c.drive ? `<i class="fa-brands fa-google-drive"></i><b>${esc(c.drive.name)}</b><a class="small" href="${drive.link(c.drive.id)}" target="_blank" rel="noopener">Open</a>` : `<span class="t2">No folder yet</span>`)
    : (lh ? `<i class="fa-solid fa-folder"></i><b>${esc(lh.name)}</b>` : `<span class="t2">No folder yet</span>`);
  main.innerHTML = `<div class="head"><div><a class="quiet" href="#/broll"><i class="fa-solid fa-arrow-left"></i> B-roll</a><h1>Auto organize</h1><div class="sub">Sort a folder of clips into folders by topic, shape and month. You see every move before anything changes.</div></div>
    <div class="acts">${log ? `<button class="btn" id="oUndo"><i class="fa-solid fa-rotate-left"></i>Undo last organize (${log.moves.length})</button>` : ''}</div></div>
    <div class="grid2" style="align-items:start">
      <div class="card pad sec"><h4>Folder</h4>
        <div class="seg" id="oSrc"><button data-src="drive" class="${c.src === 'drive' ? 'on' : ''}"><i class="fa-brands fa-google-drive"></i>Google Drive</button><button data-src="local" class="${c.src === 'local' ? 'on' : ''}"${local.supported() ? '' : ' disabled title="Needs Chrome or Edge on a computer"'}><i class="fa-solid fa-laptop"></i>This computer</button></div>
        <div class="row src-now" style="gap:8px">${srcInfo}<span class="grow"></span><button class="btn sm" id="oPick">${(c.src === 'drive' ? c.drive : lh) ? 'Change' : 'Choose folder'}</button></div>
        <p class="small muted" style="margin:0">${c.src === 'drive' ? 'Files move inside Drive, nothing is downloaded. Studio makes the topic folders inside this folder.' : 'Works in Chrome and Edge. A folder inside Google Drive for desktop syncs to Drive too.'}</p></div>
      <div class="card pad sec"><h4>Sort into</h4>
        <div class="chips" id="oMode">${Object.entries(MODES).map(([k, l]) => `<button class="chip${c.mode === k ? ' on' : ''}" data-mode="${k}">${l}</button>`).join('')}</div>
        <div class="small t2 mono ex">${esc(ex.parts.join('/') + '/' + ex.newName)}</div>
        <label class="check"><input type="checkbox" data-o="rename" ${c.rename ? 'checked' : ''}><span>Rename files to date, topic and number</span></label>
        <label class="check"><input type="checkbox" data-o="smart" ${c.smart ? 'checked' : ''}><span>Smart topics: AI looks at one frame of each clip when the name doesn't say. Runs on this computer, downloads about 90 MB the first time.</span></label>
        <label class="check"><input type="checkbox" data-o="lib" ${c.lib ? 'checked' : ''}><span>Add them to Studio's B-roll, tagged. No copies: Studio reads them from the folder.</span></label></div></div>
    <div class="card pad sec"><h4>Topics</h4>
      <div class="chips" id="oTop">${c.topics.map(t => `<span class="chip">${esc(t)}<button class="x" data-rm="${esc(t)}" aria-label="Remove ${esc(t)}"><i class="fa-solid fa-xmark"></i></button></span>`).join('')}
        <input id="oAdd" class="chip-in" placeholder="Add a topic" maxlength="24"></div>
      <p class="small muted" style="margin:0">Studio matches words in file and folder names first (coffee, kopi, krl, macet, sunset…). Anything it can't place goes to Other.</p>
      <div class="row"><button class="btn p" id="oScan"><i class="fa-solid fa-magnifying-glass"></i>Scan folder</button><span class="small muted" id="oProg"></span></div></div>
    <div id="oRes"></div>`;

  const prog = (p, msg) => { $('#oProg').textContent = `${msg || ''} ${p != null ? Math.round(p * 100) + '%' : ''}`; };
  const drawRes = () => {
    const R = $('#oRes'); if (!rows) { R.innerHTML = ''; return; }
    plan(rows);
    const moving = rows.filter(r => r.on && !r.same).length, inPlace = rows.filter(r => r.same).length;
    const ai = rows.filter(r => r.by === 'ai').length, other = rows.filter(r => !r.topic).length;
    const opts = r => ['', ...cfg().topics].map(t => `<option value="${esc(t)}"${(r.topic || '') === t ? ' selected' : ''}>${t ? esc(cap(t)) : 'Other'}</option>`).join('');
    R.innerHTML = rows.length ? `<div class="card sec org">
      <div class="row org-h" style="gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:220px"><b>${rows.length} clips · ${moving} to move</b><div class="small t2">${inPlace ? `${inPlace} already in place · ` : ''}${other ? `${other} in Other · ` : ''}${ai ? `${ai} placed by the AI · ` : ''}change any topic below</div></div>
        <button class="btn" id="oAll">${rows.every(r => r.on || r.same) ? 'Untick all' : 'Tick all'}</button><button class="btn p" id="oGo"${moving ? '' : ' disabled'}><i class="fa-solid fa-folder-tree"></i>Move ${moving} file${moving === 1 ? '' : 's'}</button></div>
      <div class="org-list">${rows.map((r, i) => `<div class="org-r${r.same ? ' same' : ''}${r.done ? ' done' : ''}${r.err ? ' err' : ''}">
        <input type="checkbox" data-on="${i}" ${r.on && !r.same ? 'checked' : ''}${r.same ? ' disabled' : ''} aria-label="Move ${esc(r.name)}">
        <div class="th">${r.thumb ? `<img src="${r.thumb}" alt="">` : r.thumbUrl ? `<img src="${esc(r.thumbUrl)}" referrerpolicy="no-referrer" alt="">` : `<i class="fa-solid fa-${r.kind === 'video' ? 'film' : 'image'}"></i>`}${r.kind === 'video' && r.dur ? `<span class="d">${tc(r.dur, true)}</span>` : ''}</div>
        <div class="nm"><b title="${esc(r.name)}">${esc(r.name)}</b><span class="small muted">${esc(r.folder || 'top of the folder')}${r.date ? ' · ' + ymd(r.date) : ''}${shapeOf(r.w, r.h) ? ' · ' + shapeOf(r.w, r.h).toLowerCase() : ''}</span></div>
        <select class="in sm" data-tp="${i}" aria-label="Topic">${opts(r)}</select>${r.by === 'ai' ? '<span class="ai" title="Picked by the AI"><i class="fa-solid fa-eye"></i></span>' : '<span class="ai"></span>'}
        <div class="to small mono">${r.err ? `<span style="color:var(--bad)">${esc(r.err)}</span>` : r.same ? '<span class="muted">already in place</span>' : `<i class="fa-solid fa-arrow-right muted"></i> ${esc(r.parts.join('/') + '/' + r.newName)}`}</div></div>`).join('')}</div></div>`
      : `<div class="card empty"><i class="fa-solid fa-folder-open big"></i><b>No clips in that folder</b><span>Studio looks for videos and photos up to three folders deep.</span></div>`;
  };
  drawRes();

  main.onchange = e => {
    const el = e.target;
    if (el.dataset.o) { c[el.dataset.o] = el.checked; save(); if (el.dataset.o === 'rename') { organizePage(main); } else drawRes(); }
    else if (el.dataset.on) { rows[+el.dataset.on].on = el.checked; drawRes(); }
    else if (el.dataset.tp) { const r = rows[+el.dataset.tp]; r.topic = el.value; r.by = 'you'; drawRes(); }
  };
  main.onkeydown = e => {
    if (e.target.id === 'oAdd' && e.key === 'Enter') {
      const v = e.target.value.trim().toLowerCase().replace(/[\\/:*?"<>|]/g, ''); if (!v) return;
      if (!c.topics.includes(v)) { c.topics = [...c.topics, v]; save(); }
      organizePage(main).then(() => $('#oAdd').focus());
    }
  };
  main.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.src) { c.src = b.dataset.src; save(); rows = null; organizePage(main); }
    else if (b.dataset.mode) { c.mode = b.dataset.mode; save(); organizePage(main); }
    else if (b.dataset.rm) { c.topics = c.topics.filter(t => t !== b.dataset.rm); save(); organizePage(main); }
    else if (b.id === 'oPick') {
      if (c.src === 'drive') {
        if (!drive.clientId() && !(await googleSetup())) return;
        const f = await pickDriveFolder({ title: 'B-roll folder in Google Drive', makeName: 'B-roll' });
        if (f) { c.drive = f; save(); rows = null; organizePage(main); }
      } else {
        try { await local.pick('broll'); rows = null; organizePage(main); } catch (er) { if (er.name !== 'AbortError') toast(er.message, 5000); }
      }
    } else if (b.id === 'oScan') {
      b.disabled = true;
      try { rows = await scan(prog); prog(null, ''); drawRes(); $('#oRes').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      catch (er) { prog(null, ''); toast(er.message || String(er), 5000); }
      b.disabled = false;
    } else if (b.id === 'oAll') { const on = !rows.every(r => r.on || r.same); rows.forEach(r => r.on = on); drawRes(); }
    else if (b.id === 'oGo') {
      b.disabled = true; b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>Moving';
      try {
        const res = await apply(rows, (p, n) => { b.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>${Math.round(p * 100)}%`; });
        let added = 0; if (c.lib) added = await addToLibrary(rows);
        toast(`Moved ${res.moved} file${res.moved === 1 ? '' : 's'}${res.fails ? `, ${res.fails} failed` : ''}${added ? `. ${added} in B-roll` : ''}`, 4000);
        const keep = rows; await organizePage(main); rows = keep; drawRes();
      } catch (er) { toast(er.message || String(er), 5000); b.disabled = false; }
    } else if (b.id === 'oUndo') {
      b.disabled = true;
      try { const n = await undoLast((p, nm) => { b.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>${Math.round(p * 100)}%`; }); toast(`Moved ${n} file${n === 1 ? '' : 's'} back`); rows = null; organizePage(main); }
      catch (er) { toast(er.message, 5000); b.disabled = false; }
    }
  };
  return () => { main.onchange = main.onclick = main.onkeydown = null; };
}

/** Linked B-roll on this computer needs one click per visit (unless the browser remembers it) */
export async function brollAccessBanner() {
  const h = await local.get('broll'); if (!h) return '';
  const any = (await mediaList()).some(m => m.link && m.link.src === 'local'); if (!any) return '';
  return (await local.can(h, false)) ? '' : `<div class="card pad row banner" style="gap:10px"><i class="fa-solid fa-lock" style="color:var(--t3)"></i><span class="t2" style="flex:1">Clips linked from <b>${esc(h.name)}</b> need your OK to open on this visit.</span><button class="btn sm p" id="bAllow">Allow access</button></div>`;
}
export async function allowBroll() { const h = await local.get('broll'); return h && local.allow(h, false); }
