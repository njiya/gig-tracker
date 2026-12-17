// Media library: import, probe, convert, and the B-roll page. Files are stored on this computer.
import { $, $$, esc, toast, modal, confirmBox, uid, tc, download } from './ui.js';
import { mediaList, mediaPut, mediaDel, mediaPatch, mediaURL, mediaBlob, persist } from './db.js';
import { helper } from './helper.js';
import { S } from './store.js';

const kindOf = f => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name) ? 'video' : /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name) ? 'image' : /^audio\//.test(f.type) || /\.(mp3|m4a|wav|aac|ogg|opus)$/i.test(f.name) ? 'audio' : null;

export function probeVideo(url) {
  return new Promise((res, rej) => {
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = url;
    const fail = () => rej(new Error('cannot-decode'));
    v.onerror = fail;
    v.onloadedmetadata = () => {
      if (!v.videoWidth) return fail();
      const dur = v.duration; v.currentTime = Math.min(1, dur / 3);
      v.onseeked = () => {
        const c = document.createElement('canvas'); const s = 320 / Math.max(v.videoWidth, v.videoHeight);
        c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        res({ dur, w: v.videoWidth, h: v.videoHeight, thumb: c.toDataURL('image/jpeg', .72) }); v.src = '';
      };
    };
    setTimeout(fail, 20000);
  });
}
export function probeImage(url) {
  return new Promise((res, rej) => {
    const i = new Image(); i.onload = () => {
      const c = document.createElement('canvas'); const s = 320 / Math.max(i.naturalWidth, i.naturalHeight);
      c.width = Math.round(i.naturalWidth * s); c.height = Math.round(i.naturalHeight * s);
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      res({ dur: 3, w: i.naturalWidth, h: i.naturalHeight, thumb: c.toDataURL('image/jpeg', .75) });
    }; i.onerror = () => rej(new Error('cannot-decode')); i.src = url;
  });
}
function probeAudio(url) {
  return new Promise((res, rej) => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => res({ dur: a.duration, w: 0, h: 0, thumb: '' }); a.onerror = () => rej(new Error('cannot-decode')); a.src = url; });
}

/** Add files to the library. Returns the new media records (without blobs). */
export async function importFiles(files, extra = {}) {
  persist();
  const out = [];
  for (const f of files) {
    const kind = kindOf(f); if (!kind) { toast(`${f.name}: not a video, photo or audio file`); continue; }
    let blob = f, name = f.name;
    const url = URL.createObjectURL(blob);
    let meta;
    try { meta = await (kind === 'video' ? probeVideo : kind === 'image' ? probeImage : probeAudio)(url); }
    catch (e) {
      URL.revokeObjectURL(url);
      if (kind === 'image') { toast(`${f.name}: this browser can't open that photo (HEIC). Export it as JPG first.`, 4000); continue; }
      const conv = await convertForBrowser(f); if (!conv) continue;
      blob = conv; name = f.name.replace(/\.\w+$/, '') + '.mp4';
      const u2 = URL.createObjectURL(blob);
      try { meta = await (kind === 'video' ? probeVideo : probeAudio)(u2); } catch (er) { toast(`${f.name}: still can't open it after converting`); continue; } finally { URL.revokeObjectURL(u2); }
    }
    URL.revokeObjectURL(url);
    const m = { id: uid('m'), name, kind, type: blob.type || f.type, size: blob.size, ...meta, tags: [], broll: false, created: Date.now(), ...extra, blob };
    await mediaPut(m);
    const { blob: _b, ...rest } = m; out.push(rest);
  }
  return out;
}

/** Re-encode a file the browser can't decode (often iPhone HEVC). Uses the PC helper when on, otherwise ffmpeg.wasm. */
export async function convertForBrowser(file) {
  const ok = await new Promise(r => {
    const s = modal({ title: `Convert ${file.name}?`, body: `<p class="t2" style="margin:0">This browser can't play this file, often because it's HEVC from an iPhone. Studio can convert it to a standard MP4.</p>
      <p class="small muted" style="margin:0">${helper.has('ffmpeg') ? 'The PC helper will convert it quickly.' : 'Converting in the browser is slow: about as long as the clip, sometimes longer. Turning on the PC helper makes it much faster.'}</p>`,
      foot: `<button class="btn" data-no>Skip this file</button><button class="btn p" data-ok>Convert</button>`, onClose: () => r(false) });
    s.querySelector('[data-no]').onclick = () => { r(false); s.close(); };
    s.querySelector('[data-ok]').onclick = () => { r(true); s.close(); };
  });
  if (!ok) return null;
  const prog = progressToast('Converting');
  try {
    if (helper.has('ffmpeg')) {
      const { id } = await helper.start('/convert?name=' + encodeURIComponent(file.name), file, true);
      await helper.wait(id, p => prog.set(p));
      const { blob } = await helper.file(id); return blob;
    }
    const ff = await ffmpegWasm(p => prog.set(p));
    const inName = 'in.' + (file.name.split('.').pop() || 'mov');
    await ff.writeFile(inName, new Uint8Array(await file.arrayBuffer()));
    await ff.exec(['-i', inName, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', 'out.mp4']);
    const data = await ff.readFile('out.mp4'); await ff.deleteFile(inName); await ff.deleteFile('out.mp4');
    return new Blob([data.buffer], { type: 'video/mp4' });
  } catch (e) { console.error(e); toast('Convert failed: ' + (e.message || e), 5000); return null; }
  finally { prog.done(); }
}
let ffP = null;
async function ffmpegWasm(onProgress) {
  if (!ffP) ffP = (async () => {
    const { FFmpeg } = await import('../vendor/ffmpeg/index.js');
    const ff = new FFmpeg();
    const base = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';
    await ff.load({ coreURL: `${base}/ffmpeg-core.js`, wasmURL: `${base}/ffmpeg-core.wasm` });
    return ff;
  })();
  const ff = await ffP; ff.off && ff.off('progress'); ff.on('progress', ({ progress }) => onProgress && onProgress(Math.max(0, Math.min(1, progress))));
  return ff;
}
export function progressToast(label) {
  const t = $('#toast'); let p = 0;
  const draw = () => { t.textContent = `${label} … ${Math.round(p * 100)}%`; t.classList.add('on'); };
  draw();
  return { set(v) { p = v; draw(); }, done() { t.classList.remove('on'); } };
}

/** Save a video from a link into the library with the PC helper (yt-dlp). */
export async function importFromLink(url, extra = {}) {
  if (!helper.on) { await helper.check(); }
  if (!helper.has('ytdlp')) {
    modal({ title: 'Needs the PC helper', body: `<p class="t2" style="margin:0">Saving a video from a link uses yt-dlp, which runs in the Studio helper on your PC. Set it up once from the Helper page.</p>`, foot: `<a class="btn p" href="#/settings" data-x>Open Helper</a>` });
    return [];
  }
  const prog = progressToast('Downloading');
  try {
    const { id } = await helper.start('/download', { url });
    await helper.wait(id, p => prog.set(p));
    const { blob, name } = await helper.file(id);
    const f = new File([blob], name || 'video.mp4', { type: blob.type || 'video/mp4' });
    const added = await importFiles([f], { src: url, broll: true, ...extra, tags: [...(extra.tags || [])] });
    if (added.length) toast(`Saved to B-roll: ${added[0].name}`);
    return added;
  } catch (e) { toast('Download failed: ' + (e.message || e), 5000); return []; }
  finally { prog.done(); }
}
/** Pick files with the system dialog */
export function pickFiles(accept = 'video/*,image/*,audio/*', multiple = true) {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => res(Array.from(i.files || [])); i.click(); });
}

/* ======================= B-roll page ======================= */
let flt = { kind: 'all', q: '', tag: '', shape: 'all' };
export async function brollPage(main) {
  main.innerHTML = `<div class="head"><div><h1>B-roll</h1><div class="sub">Clips and photos for your edits, tagged so you find them fast</div></div>
    <div class="acts"><a class="btn" href="#/organize"><i class="fa-solid fa-folder-tree"></i>Auto organize</a><button class="btn" id="bLink"><i class="fa-solid fa-link"></i>Save from link</button><button class="btn p" id="bAdd"><i class="fa-solid fa-plus"></i>Add files</button></div></div>
    <div id="bBan"></div>
    <div class="drop-zone" id="dz"><i class="fa-solid fa-cloud-arrow-up" style="font-size:20px;color:var(--t3)"></i><span>Drop clips here</span><span class="small muted">They stay on this computer and are not uploaded</span></div>
    <div class="toolbar"><div class="seg" id="fk">${[['all', 'All'], ['video', 'Video'], ['image', 'Photo'], ['audio', 'Audio']].map(([v, l]) => `<button data-k="${v}" class="${flt.kind === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="seg" id="fs">${[['all', 'Any shape'], ['v', '9:16'], ['h', '16:9']].map(([v, l]) => `<button data-s="${v}" class="${flt.shape === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="search" style="margin-left:auto"><i class="fa-solid fa-magnifying-glass"></i><input id="bq" placeholder="Search names and tags" value="${esc(flt.q)}"></label></div>
    <div class="chips" id="tagRow"></div><div id="lib"></div>`;
  const { brollAccessBanner, allowBroll } = await import('./organize.js');
  const ban = async () => { $('#bBan').innerHTML = await brollAccessBanner(); const b = $('#bAllow'); if (b) b.onclick = async () => { if (await allowBroll()) ban(); }; };
  ban();
  const draw = async () => {
    const all = (await mediaList()).filter(m => !m.asset);
    const tags = [...new Set(all.flatMap(m => m.tags || []))].sort();
    $('#tagRow').innerHTML = tags.length ? tags.map(t => `<button class="chip${flt.tag === t ? ' on' : ''}" data-tag="${esc(t)}">#${esc(t)}</button>`).join('') : '';
    const q = flt.q.toLowerCase();
    const list = all.filter(m => (flt.kind === 'all' || m.kind === flt.kind) && (!flt.tag || (m.tags || []).includes(flt.tag))
      && (flt.shape === 'all' || (flt.shape === 'v' ? m.h > m.w : m.w >= m.h)) && (!q || (m.name + ' ' + (m.tags || []).join(' ')).toLowerCase().includes(q)));
    $('#lib').innerHTML = list.length ? `<div class="lib">${list.map(m => `<div class="md" data-m="${m.id}" tabindex="0"><div class="im">${m.thumb ? `<img src="${m.thumb}" alt="">` : `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#aaa"><i class="fa-solid fa-${m.kind === 'video' ? 'film' : m.kind === 'image' ? 'image' : 'music'}" style="font-size:22px"></i></div>`}
      <span class="k">${m.link ? `<i class="fa-${m.link.src === 'drive' ? 'brands fa-google-drive' : 'solid fa-folder'}" title="${m.link.src === 'drive' ? 'In Google Drive' : 'In a folder on this computer'}"></i> ` : ''}${m.kind === 'video' ? `${m.w}×${m.h}` : m.kind}</span>${m.kind !== 'image' ? `<span class="d">${tc(m.dur, true)}</span>` : ''}</div>
      <div class="bd"><b>${esc(m.name)}</b><div class="tags">${(m.tags || []).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</div></div></div>`).join('')}</div>`
      : `<div class="card empty"><i class="fa-solid fa-photo-film big"></i><b>${all.length ? 'Nothing matches' : 'No clips yet'}</b><span>${all.length ? 'Try another filter.' : 'Drop clips above. Tag them (coffee, commute, sky) and they show up in the editor.'}</span></div>`;
    // play on hover
    $$('.md', $('#lib')).forEach(el => {
      const m = list.find(x => x.id === el.dataset.m); if (m.kind !== 'video' || (m.link && m.link.src === 'drive')) return;
      let v; el.onmouseenter = async () => { let u; try { u = await mediaURL(m.id); } catch (e) { return; } if (!u) return; v = document.createElement('video'); v.src = u; v.muted = true; v.loop = true; v.playsInline = true; v.play().catch(() => {}); const im = el.querySelector('.im'); im.prepend(v); im.querySelector('img').style.display = 'none'; };
      el.onmouseleave = () => { if (v) { v.remove(); v = null; const i = el.querySelector('.im img'); if (i) i.style.display = ''; } };
    });
  };
  await draw();
  const add = async files => { if (!files.length) return; const p = progressToast('Adding'); const out = await importFiles(files, { broll: true }); p.done(); if (out.length) toast(`${out.length} added`); draw(); };
  $('#bAdd').onclick = async () => add(await pickFiles());
  $('#bLink').onclick = () => {
    const s = modal({ title: 'Save from link', body: `<div class="field"><label>Video link</label><input id="lu" type="url" placeholder="https://www.tiktok.com/@enjiafterfive/video/…"></div><p class="small muted" style="margin:0">Uses yt-dlp on your PC. Best for your own posts and clips you have the right to reuse.</p>`, foot: `<button class="btn" data-x>Cancel</button><button class="btn p" id="lg">Save</button>` });
    $('#lg', s).onclick = async () => { const u = $('#lu', s).value.trim(); if (!u) return; s.close(); await importFromLink(u); draw(); };
  };
  const dz = $('#dz');
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); }; dz.ondragleave = () => dz.classList.remove('over');
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); add(Array.from(e.dataTransfer.files)); };
  main.ondragover = e => e.preventDefault(); main.ondrop = e => { if (!e.target.closest('#dz')) { e.preventDefault(); add(Array.from(e.dataTransfer.files)); } };
  $('#fk').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { flt.kind = b.dataset.k; $$('#fk button').forEach(x => x.classList.toggle('on', x === b)); draw(); } };
  $('#fs').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { flt.shape = b.dataset.s; $$('#fs button').forEach(x => x.classList.toggle('on', x === b)); draw(); } };
  $('#bq').oninput = e => { flt.q = e.target.value; draw(); };
  $('#tagRow').onclick = e => { const b = e.target.closest('[data-tag]'); if (b) { flt.tag = flt.tag === b.dataset.tag ? '' : b.dataset.tag; draw(); } };
  $('#lib').onclick = e => { const el = e.target.closest('[data-m]'); if (el) mediaSheet(el.dataset.m, draw); };
  return () => { main.ondragover = main.ondrop = null; };
}
async function mediaSheet(id, after) {
  const all = await mediaList(); const m = all.find(x => x.id === id); if (!m) return;
  let url = ''; try { url = await mediaURL(id) || ''; } catch (e) { toast(e.message, 5000); }
  const vids = S.projects.filter(p => p.stage !== 'posted');
  const s = modal({ title: m.name, wide: true, body: `<div style="display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:16px">
      <div style="background:#111;border-radius:10px;display:flex;align-items:center;justify-content:center;max-height:60vh;overflow:hidden">${m.kind === 'video' ? `<video src="${url}" controls playsinline style="max-width:100%;max-height:60vh"></video>` : m.kind === 'image' ? `<img src="${url}" style="max-width:100%;max-height:60vh">` : `<audio src="${url}" controls style="width:90%;margin:40px 0"></audio>`}</div>
      <div class="sec"><div class="field"><label>Name</label><input id="mn" value="${esc(m.name)}"></div>
      <div class="field"><label>Tags</label><input id="mt" value="${esc((m.tags || []).join(', '))}" placeholder="coffee, commute, sky"></div>
      <div class="small muted">${m.kind === 'image' ? `${m.w}×${m.h}` : `${tc(m.dur, true)}${m.w ? ` · ${m.w}×${m.h}` : ''}`} · ${(m.size / 1e6).toFixed(1)} MB${m.link ? `<br>${m.link.src === 'drive' ? 'In Google Drive' : 'In a folder on this computer'}${m.folder ? ': ' + esc(m.folder) : ''}` : ''}${m.src ? `<br><a href="${esc(m.src)}" target="_blank" rel="noopener">Source</a>` : ''}</div>
      ${vids.length ? `<div class="field"><label>Add to a video's editor</label><select id="mv"><option value="">Choose a video</option>${vids.map(p => `<option value="${p.id}">${esc(p.title)}</option>`).join('')}</select></div>` : ''}</div></div>`,
    foot: `<button class="btn danger" id="md"><i class="fa-solid fa-trash"></i>${m.link ? 'Remove from Studio' : 'Delete'}</button><button class="btn" id="mdl"><i class="fa-solid fa-download"></i>Download</button><span class="grow"></span><button class="btn p" id="ms">Save</button>` });
  $('#ms', s).onclick = async () => {
    await mediaPatch(id, { name: $('#mn', s).value.trim() || m.name, tags: $('#mt', s).value.split(',').map(t => t.trim().replace(/^#/, '').toLowerCase()).filter(Boolean) });
    const v = $('#mv', s) && $('#mv', s).value;
    if (v) { const { addToEdit } = await import('./editor.js'); await addToEdit(v, id); toast('Added to the end of the video'); }
    s.close(); after && after();
  };
  $('#mdl', s).onclick = async () => download(await mediaBlob(id), m.name);
  $('#md', s).onclick = async () => { if (await confirmBox(m.link ? `Remove ${m.name} from Studio? The file stays in its folder.` : `Delete ${m.name} from this computer?`, m.link ? 'Remove' : 'Delete')) { await mediaDel(id); after && after(); } };
}
