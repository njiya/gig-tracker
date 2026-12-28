// The reels editor: media bin, 9:16 preview, properties, and a multi-track timeline.
import { $, $$, esc, toast, modal, uid, clamp, tc, download, slug, fmtDate } from './ui.js';
import { db, mediaList, mediaURL } from './db.js';
import { S, save, touch, stageOf, STAGES } from './store.js';
import { layout, duration, drawFrame, clipLen, fontsReady, exportVideo, COLORS, FONTS, FONT_MORE, FONT_EXTRA, FORMATS } from './render.js';
import { loadFonts, assetIndex, assetMedia, assetBlob } from './assets.js';
import { fontPick } from './fontpick.js';
import { importFiles, pickFiles, importFromLink, progressToast } from './media.js';
import { helper } from './helper.js';

const TEXT_PRESETS = [
  { name: 'Title card', text: 'day in my life', style: { font: 'Instrument Serif', size: 150, color: '#FFFFFF', y: .3 }, dur: 1.5 },
  { name: 'Episode tag', text: 'ep. 02 · first wfo week', style: { font: 'Homemade Apple', size: 46, color: '#F6FFAD', y: .4 }, dur: 1.5 },
  { name: 'Caption', text: 'lock in', style: { font: 'Instrument Sans', size: 64, color: '#FFFFFF', y: .62 }, dur: 2 },
  { name: 'Highlight', text: 'jam 5. bebas.', style: { font: 'Instrument Sans', size: 60, color: '#2E3440', bg: '#FFF3C4', y: .7 }, dur: 2 },
  { name: 'End card', text: 'bubye, besok lagi ya', style: { font: 'Homemade Apple', size: 52, color: '#FFDDDD', y: .55 }, dur: 2 },
];
const blank = id => ({ id, w: 1080, h: 1920, fps: 30, fmt: '9:16', clips: [], overlays: [], texts: [], caps: [], audio: [],
  capStyle: { preset: 'time', font: 'Instrument Sans', color: '#FFFFFF', accent: '#F6FFAD', size: 60, y: .62, case: 'lower', bg: '' } });

export async function loadEdit(id) { const d = await db.get('edits', id); return d ? { ...blank(id), ...d } : blank(id); }
export async function addToEdit(pid, mid) {
  const doc = await loadEdit(pid); const m = (await mediaList()).find(x => x.id === mid); if (!m) return;
  if (m.kind === 'audio') doc.audio.push({ id: uid('a'), mid, kind: 'audio', start: 0, in: 0, out: m.dur, vol: .6 });
  else doc.clips.push({ id: uid('v'), mid, kind: m.kind, in: 0, out: m.kind === 'image' ? 3 : m.dur, vol: 1 });
  doc.updated = Date.now(); await db.put('edits', doc);
}

export async function editorPage(main, pid) {
  if (!pid) return pickVideo(main);
  const p = S.projects.find(x => x.id === pid);
  const title = p ? p.title : 'Quick edit';
  let doc = await loadEdit(pid);
  let media = await mediaList();
  let sel = null;                 // {type:'clips'|'texts'|'caps'|'audio'|'overlays', id}
  let t = 0, playing = false, pps = 0; // pixels per second
  let binTab = 'media', binTag = '';
  const undo = [], redo = [];

  main.innerHTML = `<div class="head ed-h"><div><a class="quiet" href="${p ? `#/v/${p.id}/edit` : '#/home'}"><i class="fa-solid fa-arrow-left"></i> ${p ? 'Video' : 'Pipeline'}</a><h1>${esc(title)}</h1></div>
    <div class="acts"><span class="small muted" id="eInfo"></span><button class="btn" id="eCap"><i class="fa-solid fa-closed-captioning"></i>Auto-captions</button><button class="btn p" id="eExp"><i class="fa-solid fa-download"></i>Export</button></div></div>
  <div class="ed" id="ed">
    <div class="tools" role="tablist">${[['media', 'fa-photo-film', 'Media'], ['text', 'fa-font', 'Text'], ['caps', 'fa-closed-captioning', 'Captions'], ['el', 'fa-shapes', 'Elements'], ['audio', 'fa-music', 'Audio']].map(([k, i, l]) => `<button data-bt="${k}" role="tab"><i class="fa-solid ${i}"></i><span>${l}</span></button>`).join('')}</div>
    <div class="bin"><h4 id="binH">Media</h4><div id="binB" style="display:flex;flex-direction:column;gap:10px;min-height:0;flex:1"></div></div>
    <div class="stagev"><div class="pv-wrap"><canvas id="pv"></canvas></div>
      <div class="transport"><button class="btn ghost icon sm" id="tBack" title="Back to start"><i class="fa-solid fa-backward-step"></i></button><button class="btn ghost icon" id="tPlay" title="Play (Space)"><i class="fa-solid fa-play"></i></button><button class="btn ghost icon sm" id="tEnd" title="To end"><i class="fa-solid fa-forward-step"></i></button><span class="tc" id="tTc"></span></div></div>
    <div class="props" id="props"></div>
    <div class="tl"><div class="tlh">
      <button class="btn sm" id="xSplit" title="Split at the playhead"><i class="fa-solid fa-scissors"></i>Split<kbd>S</kbd></button>
      <button class="btn sm" id="xDel" title="Delete selected"><i class="fa-solid fa-trash"></i>Delete</button>
      <button class="btn sm ghost icon" id="xUndo" title="Undo (Ctrl+Z)"><i class="fa-solid fa-rotate-left"></i></button><button class="btn sm ghost icon" id="xRedo" title="Redo (Ctrl+Shift+Z)"><i class="fa-solid fa-rotate-right"></i></button>
      <div class="zoom">Zoom <input type="range" id="xZoom" min="0" max="100" value="0" aria-label="Zoom"></div></div>
      <div class="tlx"><div class="labs"><div></div><div><i class="fa-solid fa-font"></i>Text</div><div><i class="fa-solid fa-closed-captioning"></i>Captions</div><div><i class="fa-solid fa-video"></i>Video</div><div><i class="fa-solid fa-layer-group"></i>Overlay</div><div><i class="fa-solid fa-music"></i>Audio</div></div>
        <div class="lanes" id="lanes"><div class="lanes-in" id="lanesIn"></div></div></div></div>
  </div>`;
  const cv = $('#pv'), ctx = cv.getContext('2d');
  await loadFonts().catch(() => {});
  await fontsReady();
  let assets = await assetIndex(), elGroup = '', sfxPlay = null;

  /* ---------------- state + persistence ---------------- */
  const snapshot = () => JSON.stringify(doc);
  let persistT;
  const commit = (keepRedo) => {
    doc.updated = Date.now();
    clearTimeout(persistT); persistT = setTimeout(() => db.put('edits', doc), 300);
    if (!keepRedo) redo.length = 0;
    drawAll();
  };
  const change = fn => { undo.push(snapshot()); if (undo.length > 80) undo.shift(); fn(); commit(); };
  const metaOf = id => media.find(m => m.id === id) || {};

  /* ---------------- preview sources ---------------- */
  const vids = new Map(), imgs = new Map(); let warned = false;
  async function ensureSources() {
    const ids = new Set([...doc.clips, ...doc.overlays, ...doc.audio].map(c => c.mid));
    for (const id of ids) {
      const m = metaOf(id); if (!m.id) continue;
      if (m.link && !imgs.has(id) && !vids.has(id)) { try { await mediaURL(id); } catch (e) { if (!warned) { warned = true; toast(e.message, 6000); } continue; } }
      if (m.kind === 'image' && !imgs.has(id)) { const im = new Image(); im.src = await mediaURL(id); imgs.set(id, im); im.onload = () => paint(); }
      if ((m.kind === 'video' || m.kind === 'audio') && !vids.has(id)) {
        const el = document.createElement(m.kind === 'audio' ? 'audio' : 'video'); el.preload = 'auto'; el.playsInline = true; el.src = await mediaURL(id);
        el.addEventListener('seeked', () => { if (!playing) paint(); }); el.addEventListener('loadeddata', () => paint());
        vids.set(id, el);
      }
    }
  }
  const src = (c) => {
    const m = metaOf(c.mid);
    if (m.kind === 'image') { const im = imgs.get(c.mid); return im && im.complete && im.naturalWidth ? { img: im, w: im.naturalWidth, h: im.naturalHeight } : null; }
    const v = vids.get(c.mid); return v && v.readyState >= 2 ? { img: v, w: v.videoWidth, h: v.videoHeight } : null;
  };
  const paint = () => { cv.width = doc.w / 2; cv.height = doc.h / 2; drawFrame(ctx, doc, t, src); };
  /** Put every media element at the right moment for time t */
  function syncMedia(forceSeek) {
    const lay = layout(doc);
    const want = new Map(); // mid -> {time, vol, active}
    const cur = lay.find(c => t >= c.start && t < c.end);
    if (cur && cur.kind !== 'image') want.set(cur.mid, { time: cur.in + t - cur.start, vol: cur.vol ?? 1 });
    for (const o of doc.overlays) if (t >= o.start && t < o.start + clipLen(o) && metaOf(o.mid).kind === 'video' && !want.has(o.mid)) want.set(o.mid, { time: o.in + t - o.start, vol: 0 });
    for (const a of doc.audio) if (t >= a.start && t < a.start + clipLen(a) && !want.has(a.mid)) want.set(a.mid, { time: a.in + t - a.start, vol: a.vol ?? 1 });
    for (const [id, el] of vids) {
      const w = want.get(id);
      if (!w) { if (!el.paused) el.pause(); continue; }
      el.volume = clamp(w.vol, 0, 1); el.muted = w.vol <= 0;
      if (forceSeek || Math.abs(el.currentTime - w.time) > (playing ? .3 : .02)) { try { el.currentTime = w.time; } catch (e) {} }
      if (playing && el.paused) el.play().catch(() => {});
      if (!playing && !el.paused) el.pause();
    }
  }
  let raf = 0, last = 0;
  function loop(now) {
    if (!playing) return;
    t += (now - last) / 1000; last = now;
    const D = duration(doc);
    if (t >= D) { t = D; setPlaying(false); }
    syncMedia(false); paint(); drawHead();
    raf = requestAnimationFrame(loop);
  }
  function setPlaying(on) {
    playing = on; $('#tPlay').innerHTML = `<i class="fa-solid fa-${on ? 'pause' : 'play'}"></i>`;
    if (on) { if (t >= duration(doc) - .05) t = 0; last = performance.now(); syncMedia(true); raf = requestAnimationFrame(loop); }
    else { cancelAnimationFrame(raf); syncMedia(true); paint(); }
  }
  function seek(nt) { t = clamp(nt, 0, duration(doc)); syncMedia(true); paint(); drawHead(); }

  /* ---------------- bin ---------------- */
  function drawBin() {
    $$('[data-bt]').forEach(b => b.classList.toggle('on', b.dataset.bt === binTab));
    $('#binH').textContent = { media: 'Media', text: 'Text', caps: 'Captions', el: 'Elements', audio: 'Audio' }[binTab];
    const B = $('#binB');
    if (binTab === 'media') {
      const tags = [...new Set(media.filter(m => m.kind !== 'audio' && !m.asset).flatMap(m => m.tags || []))].sort();
      const list = media.filter(m => m.kind !== 'audio' && !m.asset && (!binTag || (m.tags || []).includes(binTag)));
      B.innerHTML = `<div class="row" style="gap:6px"><button class="btn sm" id="bImp" style="flex:1"><i class="fa-solid fa-plus"></i>Import</button><button class="btn sm" id="bLink" title="Save from a link with the PC helper"><i class="fa-solid fa-link"></i>Link</button></div>
        ${tags.length ? `<div class="chips">${tags.map(x => `<button class="chip${binTag === x ? ' on' : ''}" data-btag="${esc(x)}" style="height:24px;font-size:11.5px">#${esc(x)}</button>`).join('')}</div>` : ''}
        <div class="g">${list.map(m => `<button class="bi" draggable="true" data-mid="${m.id}" title="${esc(m.name)}">${m.thumb ? `<img src="${m.thumb}" alt="">` : ''}<span class="d">${m.kind === 'image' ? 'photo' : tc(m.dur, true)}</span><span class="add"><i class="fa-solid fa-plus"></i></span></button>`).join('') || `<p class="small muted" style="grid-column:1/3;margin:0">Import clips or drop them here. They stay on this computer.</p>`}</div>`;
      $('#bImp').onclick = async () => addFiles(await pickFiles('video/*,image/*'));
      $('#bLink').onclick = () => linkBox();
    } else if (binTab === 'text') {
      B.innerHTML = `<div class="g" style="grid-template-columns:1fr">${TEXT_PRESETS.map((x, i) => `<button class="tpl" data-tp="${i}"><div style="font-family:'${x.style.font}';font-size:${x.style.font === 'Homemade Apple' ? 13 : 20}px;line-height:1.3;${x.style.bg ? `background:${x.style.bg};display:inline-block;padding:0 6px;border-radius:4px;` : ''}color:#2E3440">${esc(x.text)}</div><div class="small muted" style="margin-top:4px">${x.name}</div></button>`).join('')}</div>
        <button class="btn sm" id="hfBtn"><i class="fa-solid fa-wand-magic-sparkles"></i>Animated title (HyperFrames)</button>
        <p class="small muted" style="margin:0">Click a style to add it at the playhead. Animated titles render on your PC with the helper.</p>`;
      $('#hfBtn').onclick = hyperTitle;
    } else if (binTab === 'caps') {
      const caps = [...doc.caps].sort((a, b) => a.start - b.start);
      B.innerHTML = `<div class="row" style="gap:6px"><button class="btn sm" id="capAuto" style="flex:1"><i class="fa-solid fa-closed-captioning"></i>Auto-captions</button><button class="btn sm" id="capAdd" title="Add a caption at the playhead"><i class="fa-solid fa-plus"></i>Add</button></div>
        <div class="caplist">${caps.map(c => `<button class="capr${sel && sel.id === c.id ? ' on' : ''}" data-capsel="${c.id}"><span class="mono">${tc(c.start, true)}</span><span class="cx">${esc(c.text)}</span></button>`).join('') || '<p class="small muted" style="margin:0">No captions yet. Auto-captions listens to your clips, or add one at the playhead.</p>'}</div>
        <p class="small muted" style="margin:0">Select a caption to change the style of all captions on the right.</p>`;
      $('#capAuto').onclick = () => $('#eCap').click();
      $('#capAdd').onclick = () => { const n = { id: uid('c'), start: t, dur: 2, text: 'caption' }; change(() => doc.caps.push(n)); sel = { type: 'caps', id: n.id }; drawAll(); drawBin(); };
    } else if (binTab === 'el') {
      const els = assets.items.filter(i => i.kind === 'element');
      const groups = [...new Set(els.map(i => i.group).filter(Boolean))].sort();
      const list = els.filter(i => !elGroup || i.group === elGroup);
      B.innerHTML = els.length ? `${groups.length ? `<div class="chips">${groups.map(x => `<button class="chip${elGroup === x ? ' on' : ''}" data-elg="${esc(x)}" style="height:24px;font-size:11.5px">${esc(x)}</button>`).join('')}</div>` : ''}
        <div class="g">${list.map(i => `<button class="bi el" data-asset="${esc(i.id)}" title="${esc(i.name)}">${i.thumb ? `<img src="${i.thumb}" alt="">` : '<i class="fa-solid fa-shapes"></i>'}${i.video ? '<span class="d">video</span>' : ''}<span class="add"><i class="fa-solid fa-plus"></i></span></button>`).join('')}</div>
        <p class="small muted" style="margin:0">Click to add at the playhead, on the Overlay track. <a href="#/assets">Manage assets</a></p>`
        : `<div class="small t2" style="display:flex;flex-direction:column;gap:8px"><span>Stickers, arrows and frames from your assets folder show up here.</span><a class="btn sm" href="#/assets"><i class="fa-solid fa-shapes"></i>Set up assets</a></div>`;
    } else {
      const list = media.filter(m => m.kind === 'audio' && !m.asset);
      const sfx = assets.items.filter(i => i.kind === 'sfx');
      const groups = [...new Set(sfx.map(i => i.group || 'Sounds'))].sort();
      B.innerHTML = `<div class="small muted" style="font-weight:500">Sound effects</div>
        ${sfx.length ? groups.map(g => `${groups.length > 1 ? `<div class="small t2" style="margin-top:2px">${esc(g)}</div>` : ''}<div class="g" style="grid-template-columns:1fr;gap:4px">${sfx.filter(i => (i.group || 'Sounds') === g).map(i => `<div class="bi au sfx"><button class="btn ghost icon sm" data-sfxp="${esc(i.id)}" aria-label="Listen"><i class="fa-solid fa-play"></i></button><button class="nm" data-asset="${esc(i.id)}" title="Add at the playhead">${esc(i.name.replace(/\.[^.]+$/, ''))}</button><span class="d" style="position:static">${i.dur ? (i.dur < 60 ? i.dur.toFixed(1) + 's' : tc(i.dur, true)) : ''}</span></div>`).join('')}</div>`).join('')
          : `<p class="small muted" style="margin:0">Whooshes, pops and dings from your assets folder show up here. <a href="#/assets">Set up assets</a></p>`}
        <div class="small muted" style="font-weight:500;margin-top:6px">Music and voiceover</div>
        <button class="btn sm" id="bImpA"><i class="fa-solid fa-plus"></i>Import music or voiceover</button>
        <div class="g" style="grid-template-columns:1fr">${list.map(m => `<button class="bi au" draggable="true" data-mid="${m.id}"><i class="fa-solid fa-music"></i>${esc(m.name)}<span class="d" style="position:static">${tc(m.dur, true)}</span></button>`).join('') || '<p class="small muted" style="margin:0">No audio yet. Use music you have the rights to.</p>'}</div>`;
      $('#bImpA').onclick = async () => addFiles(await pickFiles('audio/*'));
    }
  }
  async function addFiles(files) {
    if (!files.length) return;
    const pr = progressToast('Adding'); const added = await importFiles(files); pr.done();
    media = await mediaList(); drawBin();
    if (added.length) { change(() => added.forEach(m => appendMedia(m))); await ensureSources(); toast(`${added.length} added to the timeline`); }
  }
  function appendMedia(m, at) {
    if (m.kind === 'audio') doc.audio.push({ id: uid('a'), mid: m.id, kind: 'audio', start: at ?? 0, in: 0, out: m.dur, vol: .6 });
    else if (at !== undefined && at !== null && at < 0) doc.overlays.push({ id: uid('o'), mid: m.id, kind: m.kind, start: -at - 1, in: 0, out: m.kind === 'image' ? 3 : m.dur, full: true });
    else {
      const c = { id: uid('v'), mid: m.id, kind: m.kind, in: 0, out: m.kind === 'image' ? 3 : m.dur, vol: 1 };
      if (at === undefined || at === null) doc.clips.push(c); else doc.clips.splice(at, 0, c);
    }
  }
  function linkBox() {
    const s = modal({ title: 'Save from link', body: `<div class="field"><label>Video link</label><input id="lu" type="url" placeholder="https://…"></div><p class="small muted" style="margin:0">Uses yt-dlp in the PC helper. Best for your own posts and clips you have the right to reuse.</p>`, foot: `<button class="btn" data-x>Cancel</button><button class="btn p" id="lg">Save</button>` });
    $('#lg', s).onclick = async () => { const u = $('#lu', s).value.trim(); if (!u) return; s.close(); const added = await importFromLink(u); media = await mediaList(); drawBin(); if (added.length) { change(() => added.forEach(m => appendMedia(m))); ensureSources(); } };
  }
  async function hyperTitle() {
    await helper.check();
    if (!helper.has('hyperframes')) { modal({ title: 'Needs the PC helper', body: `<p class="t2" style="margin:0">Animated titles are rendered by HyperFrames on your PC. Set up the helper once from the Helper page, then try again.</p>`, foot: `<a class="btn p" href="#/settings" data-x>Open Helper</a>` }); return; }
    const s = modal({ title: 'Animated title', body: `<div class="field"><label>Big line</label><input id="h1" value="day in my life"></div><div class="field"><label>Small line</label><input id="h2" value="ep. 02 · first wfo week"></div>
      <div class="field"><label>Look</label><div class="chips" id="hl"><button class="chip on" data-v="rise">Rise in</button><button class="chip" data-v="type">Type on</button><button class="chip" data-v="pop">Sticker pop</button></div></div>
      <div class="field"><label>Length</label><input id="hd" type="number" min="1" max="8" step=".5" value="2.5"></div>`, foot: `<button class="btn" data-x>Cancel</button><button class="btn p" id="hgo">Render</button>` });
    s.addEventListener('click', e => { const c = e.target.closest('#hl .chip'); if (c) $$('#hl .chip', s).forEach(x => x.classList.toggle('on', x === c)); });
    $('#hgo', s).onclick = async () => {
      const opt = { big: $('#h1', s).value, small: $('#h2', s).value, look: $('#hl .chip.on', s).dataset.v, dur: +$('#hd', s).value || 2.5, w: doc.w, h: doc.h };
      s.close(); const pr = progressToast('Rendering with HyperFrames');
      try {
        const { hyperframesHTML } = await import('./motion.js');
        const { id } = await helper.start('/hyperframes', { html: hyperframesHTML(opt), duration: opt.dur, width: doc.w, height: doc.h });
        await helper.wait(id, p => pr.set(p));
        const { blob, name } = await helper.file(id);
        const [m] = await importFiles([new File([blob], name || 'title.webm', { type: blob.type || 'video/webm' })], { tags: ['title'] });
        media = await mediaList(); drawBin();
        if (m) { change(() => doc.overlays.push({ id: uid('o'), mid: m.id, kind: 'video', start: t, in: 0, out: m.dur, full: true })); ensureSources(); toast('Title added on the Overlay track'); }
      } catch (e) { toast('HyperFrames: ' + (e.message || e), 5000); } finally { pr.done(); }
    };
  }

  /* ---------------- properties ---------------- */
  const swatches = (cur, key) => `<div class="sw">${COLORS.map(c => `<button style="background:${c}" class="${(cur || '').toLowerCase() === c.toLowerCase() ? 'on' : ''}" data-${key}="${c}" title="${c}"></button>`).join('')}</div>`;
  const fontSel = (cur, key) => { const opt = f => `<option${f === cur ? ' selected' : ''}>${esc(f)}</option>`; const extra = FONT_EXTRA.filter(f => !FONTS.includes(f) && !FONT_MORE.includes(f));
    const missing = cur && !FONTS.includes(cur) && !FONT_MORE.includes(cur) && !extra.includes(cur) ? `<option selected>${esc(cur)}</option>` : '';
    return `<select class="in" data-${key}><optgroup label="Brand">${FONTS.map(opt).join('')}</optgroup><optgroup label="More fonts">${FONT_MORE.map(opt).join('')}</optgroup>${extra.length || missing ? `<optgroup label="Your fonts">${extra.map(opt).join('')}${missing}</optgroup>` : ''}</select>`; };
  function selected() { if (!sel) return null; return (doc[sel.type] || []).find(x => x.id === sel.id) || null; }
  function drawProps() {
    const P = $('#props'), x = selected();
    if (!x) {
      const cs = doc.capStyle;
      P.innerHTML = `<h4>Video</h4>
        <div class="field"><label>Shape</label><div class="seg">${Object.keys(FORMATS).map(k => `<button data-fmt="${k}" class="${doc.fmt === k ? 'on' : ''}">${k}</button>`).join('')}</div></div>
        <h4 style="margin-top:6px">Caption style</h4>
        <div class="field"><label>Style</label><div class="seg"><button data-cp="time" class="${cs.preset === 'time' ? 'on' : ''}">Time + words</button><button data-cp="plain" class="${cs.preset !== 'time' ? 'on' : ''}">Plain</button></div></div>
        <div class="field"><label>Words colour</label>${swatches(cs.color, 'cc')}</div>
        <div class="field"><label>Time colour</label>${swatches(cs.accent, 'ca')}</div>
        <div class="field"><label>Font</label>${fontSel(cs.font, 'cf')}</div>
        <div class="field"><label>Size</label><input type="range" min="32" max="110" value="${cs.size}" data-cs="size"></div>
        <div class="field"><label>Height on screen</label><input type="range" min="10" max="90" value="${Math.round(cs.y * 100)}" data-cs="y"></div>
        <label class="check"><input type="checkbox" data-clow ${cs.case === 'lower' ? 'checked' : ''}><span>Lowercase captions</span></label>
        <p class="small muted" style="margin:0">Select a clip, text or caption on the timeline to change it.</p>`;
      fontPick($('[data-cf]', P), { words: () => doc.caps[0]?.text || 'what i do after 5' });
      return;
    }
    if (sel.type === 'clips' || sel.type === 'audio' || sel.type === 'overlays') {
      const m = metaOf(x.mid);
      P.innerHTML = `<h4>${sel.type === 'audio' ? 'Audio' : sel.type === 'overlays' ? 'Overlay' : 'Clip'}</h4><div class="small t2" style="word-break:break-all">${esc(m.name || '')}</div>
        <div class="small muted">Uses ${tc(x.in)} to ${tc(x.out)} of the file · ${tc(clipLen(x))} long</div>
        ${m.kind === 'image' ? `<div class="field"><label>Length (seconds)</label><input class="in" type="number" min=".5" step=".5" value="${clipLen(x).toFixed(1)}" data-len></div>` : `<div class="field"><label>Volume</label><input type="range" min="0" max="150" value="${Math.round((x.vol ?? 1) * 100)}" data-vol></div>`}
        ${sel.type === 'overlays' && x.full === false ? `<div class="field"><label>Size</label><input type="range" min="5" max="100" value="${Math.round((x.scale ?? .5) * 100)}" data-osz></div>
          <div class="field"><label>Left to right</label><input type="range" min="0" max="100" value="${Math.round((x.x ?? .5) * 100)}" data-ox></div>
          <div class="field"><label>Height on screen</label><input type="range" min="0" max="100" value="${Math.round((x.y ?? .3) * 100)}" data-oy></div>`
        : sel.type !== 'audio' && m.kind !== 'audio' ? `<div class="field"><label>Zoom</label><input type="range" min="100" max="200" value="${Math.round((x.scale || 1) * 100)}" data-scale></div>` : ''}
        ${sel.type === 'overlays' ? `<label class="check"><input type="checkbox" data-full ${x.full !== false ? 'checked' : ''}><span>Fill the frame</span></label>` : ''}
        <div class="row" style="gap:6px"><button class="btn sm" data-act="split"><i class="fa-solid fa-scissors"></i>Split</button><button class="btn sm danger" data-act="del"><i class="fa-solid fa-trash"></i>Delete</button></div>`;
      return;
    }
    if (sel.type === 'texts') {
      const s = x.style || {};
      P.innerHTML = `<h4>Text</h4><div class="field"><textarea class="in" data-tt style="min-height:70px">${esc(x.text)}</textarea></div>
        <div class="field"><label>Font</label>${fontSel(s.font, 'tf')}</div>
        <div class="field"><label>Colour</label>${swatches(s.color, 'tc')}</div>
        <div class="field"><label>Background</label><div class="sw"><button data-tb="" class="${!s.bg ? 'on' : ''}" title="None" style="background:repeating-linear-gradient(45deg,#fff 0 4px,#eee 4px 8px)"></button>${COLORS.map(c => `<button style="background:${c}" class="${s.bg === c ? 'on' : ''}" data-tb="${c}"></button>`).join('')}</div></div>
        <div class="field"><label>Size</label><input type="range" min="24" max="220" value="${s.size || 72}" data-ts="size"></div>
        <div class="field"><label>Height on screen</label><input type="range" min="5" max="95" value="${Math.round((s.y ?? .5) * 100)}" data-ts="y"></div>
        <div class="field"><label>Length (seconds)</label><input class="in" type="number" min=".3" step=".1" value="${x.dur.toFixed(1)}" data-dur></div>
        <button class="btn sm danger" data-act="del"><i class="fa-solid fa-trash"></i>Delete text</button>`;
      fontPick($('[data-tf]', P), { words: () => x.text });
      return;
    }
    if (sel.type === 'caps') {
      const i = doc.caps.indexOf(x);
      P.innerHTML = `<h4>Caption ${i + 1} of ${doc.caps.length}</h4><div class="field"><textarea class="in" data-tt style="min-height:70px">${esc(x.text)}</textarea></div>
        <div class="small muted">${tc(x.start)} · ${x.dur.toFixed(1)}s. Tip: start with a time like 09.00 to get the big time style.</div>
        <div class="row" style="gap:6px"><button class="btn sm" data-act="prev"${i <= 0 ? ' disabled' : ''}><i class="fa-solid fa-chevron-left"></i></button><button class="btn sm" data-act="next"${i >= doc.caps.length - 1 ? ' disabled' : ''}><i class="fa-solid fa-chevron-right"></i></button><button class="btn sm danger" data-act="del"><i class="fa-solid fa-trash"></i>Delete</button></div>
        <button class="btn sm" data-act="allcaps">Caption style</button>`;
    }
  }
  $('#props').addEventListener('input', e => {
    const x = selected(), el = e.target; const cs = doc.capStyle;
    const live = fn => { fn(); commit(); };
    if (el.dataset.cs) live(() => { cs[el.dataset.cs] = el.dataset.cs === 'y' ? +el.value / 100 : +el.value; });
    else if (el.matches('[data-vol]')) live(() => x.vol = +el.value / 100);
    else if (el.matches('[data-scale]')) live(() => x.scale = +el.value / 100);
    else if (el.matches('[data-osz]')) live(() => x.scale = +el.value / 100);
    else if (el.matches('[data-ox]')) live(() => x.x = +el.value / 100);
    else if (el.matches('[data-oy]')) live(() => x.y = +el.value / 100);
    else if (el.matches('[data-tt]')) live(() => x.text = el.value);
    else if (el.dataset.ts) live(() => { x.style = { ...x.style, [el.dataset.ts]: el.dataset.ts === 'y' ? +el.value / 100 : +el.value }; });
    else if (el.matches('[data-dur]')) live(() => x.dur = Math.max(.3, +el.value || 1));
    else if (el.matches('[data-len]')) live(() => x.out = x.in + Math.max(.5, +el.value || 3));
  });
  $('#props').addEventListener('change', e => {
    const x = selected(), el = e.target;
    if (el.matches('[data-cf]')) change(() => doc.capStyle.font = el.value);
    else if (el.matches('[data-tf]')) change(() => x.style = { ...x.style, font: el.value });
    else if (el.matches('[data-clow]')) change(() => doc.capStyle.case = el.checked ? 'lower' : 'as-is');
    else if (el.matches('[data-full]')) { change(() => { x.full = el.checked; x.scale = el.checked ? 1 : .5; }); drawProps(); }
    else if (el.matches('[data-vol],[data-scale],[data-osz],[data-ox],[data-oy],[data-tt],[data-ts],[data-dur],[data-len],[data-cs]')) { undo.push(snapshot()); }
  });
  $('#props').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const x = selected();
    if (b.dataset.fmt) change(() => { doc.fmt = b.dataset.fmt; [doc.w, doc.h] = FORMATS[b.dataset.fmt]; });
    else if (b.dataset.cp) change(() => doc.capStyle.preset = b.dataset.cp);
    else if (b.dataset.cc) change(() => doc.capStyle.color = b.dataset.cc);
    else if (b.dataset.ca) change(() => doc.capStyle.accent = b.dataset.ca);
    else if (b.dataset.tc) change(() => x.style = { ...x.style, color: b.dataset.tc });
    else if (b.dataset.tb !== undefined) change(() => x.style = { ...x.style, bg: b.dataset.tb });
    else if (b.dataset.act === 'del') del();
    else if (b.dataset.act === 'split') split();
    else if (b.dataset.act === 'allcaps') { sel = null; drawAll(); }
    else if (b.dataset.act === 'prev' || b.dataset.act === 'next') { const i = doc.caps.indexOf(x) + (b.dataset.act === 'next' ? 1 : -1); const c = doc.caps[i]; if (c) { sel = { type: 'caps', id: c.id }; seek(c.start + .01); drawAll(); } }
  });

  /* ---------------- timeline ---------------- */
  const lanesEl = $('#lanes'), inner = $('#lanesIn');
  const LANES = ['texts', 'caps', 'clips', 'overlays', 'audio'];
  function fitPps() { const z = +$('#xZoom').value; const D = Math.max(duration(doc), 10); const base = (lanesEl.clientWidth - 40) / D; pps = base * Math.pow(12, z / 100); }
  function drawTimeline() {
    fitPps();
    const D = duration(doc), W = Math.max(lanesEl.clientWidth, (D + 5) * pps);
    const lay = layout(doc);
    const step = [1, 2, 5, 10, 15, 30, 60].find(s => s * pps >= 64) || 60;
    let ruler = ''; for (let s = 0; s <= D + 5; s += step) ruler += `<b style="left:${s * pps}px"></b><span style="left:${s * pps}px">${tc(s, true)}</span>`;
    const shots = (p && p.shots) || [], marks = shots.length && lay.length;
    if (marks) ruler += lay.slice(0, shots.length).map((c, i) => shots[i].t ? `<em style="left:${c.start * pps + 4}px" title="Shot ${i + 1}: ${esc(shots[i].shot || '')}">${esc(shots[i].t)}</em>` : '').join('');
    const box = (type, x, start, len, cls, label, bg) => `<div class="clip ${cls}${sel && sel.id === x.id ? ' sel' : ''}" data-type="${type}" data-id="${x.id}" style="left:${start * pps}px;width:${Math.max(6, len * pps - 2)}px;${bg ? `background-image:url(${bg})` : ''}"><i class="h l"></i><span>${esc(label)}</span><i class="h r"></i></div>`;
    inner.style.width = W + 'px';
    inner.innerHTML = `<div class="ruler" id="ruler">${ruler}</div>
      <div class="lane" data-lane="texts">${doc.texts.map(x => box('texts', x, x.start, x.dur, 'ct', x.text)).join('')}</div>
      <div class="lane" data-lane="caps">${doc.caps.map(x => box('caps', x, x.start, x.dur, 'cc', x.text)).join('')}</div>
      <div class="lane" data-lane="clips">${lay.map(c => box('clips', c, c.start, clipLen(c), 'cv', metaOf(c.mid).name || 'clip', metaOf(c.mid).thumb)).join('')}</div>
      <div class="lane" data-lane="overlays">${doc.overlays.map(o => box('overlays', o, o.start, clipLen(o), 'co', metaOf(o.mid).name || 'overlay', metaOf(o.mid).thumb)).join('')}</div>
      <div class="lane" data-lane="audio">${doc.audio.map(a => box('audio', a, a.start, clipLen(a), 'ca', metaOf(a.mid).name || 'audio')).join('')}</div>
      <div class="playhead" id="ph"></div>`;
    drawHead();
  }
  function drawHead() {
    const ph = $('#ph'); if (ph) ph.style.left = (t * pps) + 'px';
    $('#tTc').textContent = `${tc(t)} / ${tc(duration(doc))}`;
    if (playing) { const x = t * pps; if (x > lanesEl.scrollLeft + lanesEl.clientWidth - 40) lanesEl.scrollLeft = x - 80; }
  }
  function drawAll() {
    drawTimeline(); drawProps(); paint();
    $('#eInfo').textContent = `${doc.fmt} · ${tc(duration(doc), true)}`;
    $('#xUndo').disabled = !undo.length; $('#xRedo').disabled = !redo.length;
  }

  // pointer: seek, select, move, trim
  inner.addEventListener('pointerdown', e => {
    const x0 = e.clientX, rect = inner.getBoundingClientRect();
    const tAt = cx => (cx - rect.left) / pps;
    const clipEl = e.target.closest('.clip');
    if (!clipEl) { if (playing) setPlaying(false); seek(tAt(e.clientX)); sel = null; drawProps(); $$('.clip.sel', inner).forEach(c => c.classList.remove('sel'));
      const mv = ev => seek(tAt(ev.clientX)); const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); return; }
    const type = clipEl.dataset.type, id = clipEl.dataset.id;
    sel = { type, id }; const item = selected();
    const edge = e.target.classList.contains('l') ? 'l' : e.target.classList.contains('r') ? 'r' : null;
    $$('.clip.sel', inner).forEach(c => c.classList.remove('sel')); clipEl.classList.add('sel'); drawProps();
    const before = snapshot(); let moved = false;
    const orig = JSON.parse(JSON.stringify(item));
    const m = metaOf(item.mid || '');
    const maxOut = m.kind === 'video' || m.kind === 'audio' ? m.dur : Infinity;
    clipEl.setPointerCapture(e.pointerId);
    const mv = ev => {
      const dt = (ev.clientX - x0) / pps; if (Math.abs(ev.clientX - x0) > 3) moved = true; if (!moved) return;
      if (type === 'clips') {
        if (edge === 'l') item.in = clamp(orig.in + dt, 0, orig.out - .1);
        else if (edge === 'r') item.out = clamp(orig.out + dt, orig.in + .1, maxOut);
        else { clipEl.style.transform = `translateX(${ev.clientX - x0}px)`; clipEl.style.zIndex = 5; return; }
      } else if (type === 'texts' || type === 'caps') {
        if (edge === 'l') { const ns = clamp(orig.start + dt, 0, orig.start + orig.dur - .2); item.dur = orig.dur - (ns - orig.start); item.start = ns; }
        else if (edge === 'r') item.dur = Math.max(.2, orig.dur + dt);
        else item.start = Math.max(0, orig.start + dt);
      } else {
        if (edge === 'l') { const nin = clamp(orig.in + dt, 0, orig.out - .1); item.start = Math.max(0, orig.start + (nin - orig.in)); item.in = nin; }
        else if (edge === 'r') item.out = clamp(orig.out + dt, orig.in + .1, maxOut);
        else item.start = Math.max(0, orig.start + dt);
      }
      drawTimeline(); paint();
    };
    const up = ev => {
      clipEl.removeEventListener('pointermove', mv); clipEl.removeEventListener('pointerup', up);
      if (!moved) { seek(tAt(ev.clientX)); return; }
      if (type === 'clips' && !edge) { // reorder on the main track
        const dropT = tAt(ev.clientX); const lay = layout(doc).filter(c => c.id !== id);
        let idx = lay.findIndex(c => dropT < (c.start + c.end) / 2); if (idx < 0) idx = lay.length;
        const arr = doc.clips.filter(c => c.id !== id); arr.splice(idx, 0, item); doc.clips = arr;
      }
      undo.push(before); redo.length = 0; commit(true); syncMedia(true);
    };
    clipEl.addEventListener('pointermove', mv); clipEl.addEventListener('pointerup', up);
  });
  // drag from bin onto lanes
  $('#binB').addEventListener('dragstart', e => { const b = e.target.closest('[data-mid]'); if (b) e.dataTransfer.setData('studio/mid', b.dataset.mid); });
  inner.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('studio/mid') || [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); const l = e.target.closest('.lane'); $$('.lane.drop', inner).forEach(x => x.classList.toggle('drop', x === l)); } });
  inner.addEventListener('dragleave', () => $$('.lane.drop', inner).forEach(x => x.classList.remove('drop')));
  inner.addEventListener('drop', async e => {
    e.preventDefault(); $$('.lane.drop', inner).forEach(x => x.classList.remove('drop'));
    const lane = e.target.closest('.lane')?.dataset.lane || 'clips';
    const tt = (e.clientX - inner.getBoundingClientRect().left) / pps;
    let ms = [];
    const mid = e.dataTransfer.getData('studio/mid');
    if (mid) ms = [media.find(m => m.id === mid)];
    else if (e.dataTransfer.files.length) { const pr = progressToast('Adding'); ms = await importFiles(Array.from(e.dataTransfer.files)); pr.done(); media = await mediaList(); drawBin(); }
    ms = ms.filter(Boolean); if (!ms.length) return;
    change(() => ms.forEach(m => {
      if (m.kind === 'audio') appendMedia(m, Math.max(0, tt));
      else if (lane === 'overlays') appendMedia(m, -(Math.max(0, tt) + 1));
      else { const lay = layout(doc); let idx = lay.findIndex(c => tt < (c.start + c.end) / 2); appendMedia(m, idx < 0 ? null : idx); }
    }));
    await ensureSources(); paint();
  });
  async function addAsset(id) {
    const it = assets.items.find(i => i.id === id); if (!it) return;
    let m;
    try { m = await assetMedia(it); } catch (er) { toast(er.message || String(er), 4000); return; }
    if (!m) return;
    media = await mediaList();
    if (it.kind === 'sfx') {
      const a = { id: uid('a'), mid: m.id, kind: 'audio', start: t, in: 0, out: m.dur, vol: 1 };
      change(() => doc.audio.push(a)); sel = { type: 'audio', id: a.id };
    } else {
      const o = { id: uid('o'), mid: m.id, kind: m.kind, start: t, in: 0, out: m.kind === 'image' ? 2 : m.dur, full: false, scale: .45, x: .5, y: .3 };
      change(() => doc.overlays.push(o)); sel = { type: 'overlays', id: o.id };
    }
    await ensureSources(); drawAll(); toast(it.kind === 'sfx' ? 'Sound added at the playhead' : 'Element added at the playhead');
  }
  $('#binB').addEventListener('click', async e => {
    const sp = e.target.closest('[data-sfxp]');
    if (sp) {
      const was = sfxPlay && sfxPlay.dataset.id; if (sfxPlay) { sfxPlay.pause(); sfxPlay = null; $$('[data-sfxp] i').forEach(i => i.className = 'fa-solid fa-play'); }
      if (was === sp.dataset.sfxp) return;
      const it = assets.items.find(i => i.id === sp.dataset.sfxp);
      try { sfxPlay = new Audio(URL.createObjectURL(await assetBlob(it))); sfxPlay.dataset.id = it.id; sfxPlay.play(); sp.querySelector('i').className = 'fa-solid fa-stop'; sfxPlay.onended = () => { sp.querySelector('i').className = 'fa-solid fa-play'; sfxPlay = null; }; } catch (er) { toast(er.message, 4000); }
      return;
    }
    const cs = e.target.closest('[data-capsel]'); if (cs) { const c = doc.caps.find(x => x.id === cs.dataset.capsel); if (c) { sel = { type: 'caps', id: c.id }; seek(c.start + .01); drawAll(); drawBin(); } return; }
    const as = e.target.closest('[data-asset]'); if (as) { addAsset(as.dataset.asset); return; }
    const eg = e.target.closest('[data-elg]'); if (eg) { elGroup = elGroup === eg.dataset.elg ? '' : eg.dataset.elg; drawBin(); return; }
    const b = e.target.closest('[data-mid]');
    if (b) { const m = media.find(x => x.id === b.dataset.mid); change(() => appendMedia(m, m.kind === 'audio' ? t : null)); await ensureSources(); paint(); toast(m.kind === 'audio' ? 'Added to Audio at the playhead' : 'Added to the end of the video'); return; }
    const tp = e.target.closest('[data-tp]');
    if (tp) { const x = TEXT_PRESETS[+tp.dataset.tp]; const n = { id: uid('t'), start: t, dur: x.dur, text: x.text, style: { ...x.style } }; change(() => doc.texts.push(n)); sel = { type: 'texts', id: n.id }; drawAll(); setTimeout(() => { const ta = $('#props [data-tt]'); if (ta) { ta.focus(); ta.select(); } }, 30); return; }
    const tg = e.target.closest('[data-btag]'); if (tg) { binTag = binTag === tg.dataset.btag ? '' : tg.dataset.btag; drawBin(); }
  });
  $$('[data-bt]').forEach(b => b.onclick = () => { binTab = b.dataset.bt; drawBin(); });
  $('#ed').addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  $('#ed').addEventListener('drop', e => { if (!e.target.closest('#lanesIn') && e.dataTransfer.files.length) { e.preventDefault(); addFiles(Array.from(e.dataTransfer.files)); } });

  /* ---------------- edit actions ---------------- */
  function split() {
    let x = selected(), type = sel && sel.type;
    const lay = layout(doc);
    if (!x || !['clips', 'audio', 'overlays', 'texts', 'caps'].includes(type)) { const c = lay.find(c => t > c.start && t < c.end); if (!c) return toast('Move the playhead over a clip'); x = doc.clips.find(k => k.id === c.id); type = 'clips'; }
    if (type === 'clips') {
      const L = lay.find(c => c.id === x.id); if (t <= L.start + .05 || t >= L.end - .05) return toast('Move the playhead inside the clip');
      const cut = x.in + (t - L.start);
      change(() => { const b = { ...x, id: uid('v'), in: cut }; x.out = cut; doc.clips.splice(doc.clips.indexOf(x) + 1, 0, b); sel = { type: 'clips', id: b.id }; });
    } else if (type === 'texts' || type === 'caps') {
      if (t <= x.start + .05 || t >= x.start + x.dur - .05) return toast('Move the playhead inside it');
      change(() => { const b = { ...x, id: uid('t'), start: t, dur: x.start + x.dur - t }; x.dur = t - x.start; doc[type].splice(doc[type].indexOf(x) + 1, 0, b); });
    } else {
      const end = x.start + clipLen(x); if (t <= x.start + .05 || t >= end - .05) return toast('Move the playhead inside it');
      const cut = x.in + (t - x.start);
      change(() => { const b = { ...x, id: uid('a'), start: t, in: cut }; x.out = cut; doc[type].push(b); });
    }
  }
  function del() {
    const x = selected(); if (!x) return toast('Select something on the timeline first');
    change(() => { doc[sel.type] = doc[sel.type].filter(k => k.id !== x.id); sel = null; });
    syncMedia(true);
  }
  function doUndo() { if (!undo.length) return; redo.push(snapshot()); doc = JSON.parse(undo.pop()); sel = null; commit(true); syncMedia(true); }
  function doRedo() { if (!redo.length) return; undo.push(snapshot()); doc = JSON.parse(redo.pop()); sel = null; commit(true); syncMedia(true); }
  $('#xSplit').onclick = split; $('#xDel').onclick = del; $('#xUndo').onclick = doUndo; $('#xRedo').onclick = doRedo;
  $('#xZoom').oninput = () => drawTimeline();
  $('#tPlay').onclick = () => setPlaying(!playing);
  $('#tBack').onclick = () => { setPlaying(false); seek(0); lanesEl.scrollLeft = 0; };
  $('#tEnd').onclick = () => { setPlaying(false); seek(duration(doc)); };
  const key = e => {
    if (e.target.closest('input,textarea,select,[contenteditable]')) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); doRedo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === ' ') { e.preventDefault(); setPlaying(!playing); }
    else if (k === 's') { e.preventDefault(); split(); }
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); del(); }
    else if (k === 'arrowleft') { e.preventDefault(); seek(t - (e.shiftKey ? 1 : 1 / doc.fps)); }
    else if (k === 'arrowright') { e.preventDefault(); seek(t + (e.shiftKey ? 1 : 1 / doc.fps)); }
    else if (k === 'home') seek(0);
    else if (k === 'escape') { sel = null; drawAll(); }
  };
  document.addEventListener('keydown', key);
  const ro = new ResizeObserver(() => drawTimeline()); ro.observe(lanesEl);

  /* ---------------- captions + export ---------------- */
  $('#eCap').onclick = async () => {
    if (!doc.clips.length) return toast('Add a clip with talking first');
    const s = modal({ title: 'Auto-captions', body: `<p class="t2" style="margin:0">Whisper listens to the clips on the Video track and writes captions in your style${doc.caps.length ? '. This replaces the captions you have now' : ''}.</p>
      <div class="field"><label>Language</label><div class="chips" id="cl"><button class="chip on" data-v="auto">Detect</button><button class="chip" data-v="id">Bahasa Indonesia</button><button class="chip" data-v="en">English</button></div></div>
      <p class="small muted" style="margin:0">${helper.has('whisper') ? 'Runs on your PC with the helper.' : 'Runs in this browser. The first time downloads the speech model (about 80 MB). With the PC helper on it is faster and more accurate.'}</p>`,
      foot: `<button class="btn" data-x>Cancel</button><button class="btn p" id="cgo">Make captions</button>` });
    s.addEventListener('click', e => { const c = e.target.closest('#cl .chip'); if (c) $$('#cl .chip', s).forEach(x => x.classList.toggle('on', x === c)); });
    $('#cgo', s).onclick = async () => {
      const lang = $('#cl .chip.on', s).dataset.v; s.close();
      const busy = busyBox('Making captions');
      try {
        const { transcribe, toCaptions } = await import('./captions.js');
        const words = await transcribe(doc, { lang, onProgress: busy.set });
        const caps = toCaptions(words, { lower: doc.capStyle.case === 'lower' });
        if (!caps.length) toast('No speech found');
        else { change(() => doc.caps = caps); toast(`${caps.length} captions added. Click one to fix a word.`); }
      } catch (e) { console.error(e); toast('Captions failed: ' + (e.message || e), 6000); }
      finally { busy.done(); }
    };
  };
  $('#eExp').onclick = async () => {
    if (!doc.clips.length && !doc.overlays.length) return toast('Add a clip first');
    if (!('VideoEncoder' in window)) return toast("This browser can't export video. Use Chrome or Edge on a computer.", 5000);
    setPlaying(false);
    const ctl = new AbortController();
    const busy = busyBox('Exporting', () => ctl.abort());
    try {
      const out = await exportVideo(doc, media, { onProgress: busy.set, signal: ctl.signal });
      const name = `${slug(title)}.${out.ext}`;
      download(out.blob, name);
      if (p) { p.exportedAt = Date.now(); touch(p); save(); }
      toast(`Saved ${name} (${(out.blob.size / 1e6).toFixed(1)} MB)${out.ext !== 'mp4' ? '. This browser could only make WebM' : ''}`, 5000);
    } catch (e) { if (e.name !== 'AbortError') { console.error(e); toast('Export failed: ' + (e.message || e), 6000); } }
    finally { busy.done(); }
  };
  function busyBox(label, onStop) {
    const el = document.createElement('div'); el.className = 'busy';
    el.innerHTML = `<b>${esc(label)}</b><div class="bar"><i style="width:0%"></i></div><span class="small t2" data-n></span>${onStop ? '<button class="btn sm">Stop</button>' : ''}`;
    $('#ed').appendChild(el); if (onStop) el.querySelector('button').onclick = onStop;
    return { set(p, note) { el.querySelector('.bar i').style.width = Math.round(p * 100) + '%'; if (note) el.querySelector('[data-n]').textContent = note; }, done() { el.remove(); } };
  }

  /* ---------------- start ---------------- */
  await ensureSources();
  drawBin(); drawAll();
  if (!doc.clips.length && p && stageOf(p) !== 'edit') {/* nothing yet */}
  return () => { setPlaying(false); if (sfxPlay) sfxPlay.pause(); document.removeEventListener('keydown', key); ro.disconnect(); clearTimeout(persistT); db.put('edits', doc); vids.forEach(v => { v.pause(); v.src = ''; }); };
}

async function pickVideo(main) {
  main.className = 'main';
  const [edits, media] = await Promise.all([db.all('edits').catch(() => []), mediaList()]);
  const byId = Object.fromEntries(edits.map(d => [d.id, d]));
  const thumbOf = d => { const c = d && d.clips && d.clips[0]; const m = c && media.find(x => x.id === c.mid); return m && m.thumb; };
  const ago = ts => { if (!ts) return ''; const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  const live = S.projects.filter(p => stageOf(p) !== 'posted');
  const started = live.filter(p => byId[p.id] && (byId[p.id].clips || []).length).sort((x, y) => (byId[y.id].updated || 0) - (byId[x.id].updated || 0));
  const scratch = byId.scratch && (byId.scratch.clips || []).length ? byId.scratch : null;
  const ready = live.filter(p => !started.includes(p) && ['edit', 'shoot'].includes(stageOf(p)));
  const later = live.filter(p => !started.includes(p) && !ready.includes(p));
  const fills = ['#C4DAFF', '#FFF3C4', '#FFDDDD', '#2E3440'];
  const fillOf = id => fills[[...(id || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % fills.length];
  const TAPE = ['#C4DAFF', '#FFF3C4', '#FFDDDD'];
  const deskCard = (id, title, d, i) => {
    const th = thumbOf(d), f = fillOf(id), clips = (d.clips || []).length, caps = (d.caps || []).length;
    return `<a class="desk" href="#/edit/${id}" style="--tape:${TAPE[i % 3]};--tilt:${[-.4, .4, -.2, .3][i % 4]}deg">
      <div class="dk-f" style="background:${f}">${th ? `<img src="${th}" alt="">` : `<span class="${f === '#2E3440' ? 'dk' : ''}">${esc(title)}</span>`}<span class="dur mono">${tc(duration(d), true)}</span></div>
      <b>${esc(title)}</b><small>${clips} clip${clips === 1 ? '' : 's'}${caps ? ` · ${caps} captions` : ''} · edited ${ago(d.updated)}</small></a>`;
  };
  const row = p => { const st = STAGES.find(x => x.id === stageOf(p)); const shots = (p.shots || []).length;
    return `<a class="er" href="#/edit/${p.id}"><span class="sw" style="background:${fillOf(p.id)}"></span><span class="grow"><b>${esc(p.title || 'Untitled')}</b><small>${st ? st.label : ''}${shots ? ` · ${shots} shots planned` : ''}${p.scheduledDate ? ` · posts ${esc(fmtDate(p.scheduledDate, true))}` : ''}</small></span><span class="go">Start editing<i class="fa-solid fa-arrow-right"></i></span></a>`; };
  main.innerHTML = `<div class="head"><div><h1>Editor<span class="hand">pick up where you left off</span></h1><div class="sub">${started.length ? `${started.length} edit${started.length === 1 ? '' : 's'} in progress` : 'No edits started yet'}${ready.length ? ` · ${ready.length} ready to cut` : ''}</div></div>
      <div class="acts"><a class="btn p" href="#/edit/scratch"><i class="fa-solid fa-bolt"></i>Quick edit</a></div></div>
    ${started.length || scratch ? `<section class="eo"><div class="eo-h"><b>On the desk</b><span>${started.length + (scratch ? 1 : 0)}</span></div><div class="desks">${started.map((p, i) => deskCard(p.id, p.title || 'Untitled', byId[p.id], i)).join('')}${scratch ? deskCard('scratch', 'Quick edit', scratch, started.length) : ''}</div></section>` : `<div class="card empty"><i class="fa-solid fa-film big"></i><b>Nothing on the desk yet</b><span>Open a video below to start cutting, or try a quick edit with any clips.</span></div>`}
    ${ready.length ? `<section class="eo"><div class="eo-h"><b>Ready to cut</b><span>${ready.length}</span><small>Filmed or filming, not edited yet</small></div><div class="card er-list">${ready.map(row).join('')}</div></section>` : ''}
    ${later.length ? `<details class="eo later"><summary class="eo-h"><b>Still in planning</b><span>${later.length}</span><small>Ideas, scripts and scheduled posts</small><i class="fa-solid fa-chevron-down"></i></summary><div class="card er-list">${later.map(row).join('')}</div></details>` : ''}`;
}
