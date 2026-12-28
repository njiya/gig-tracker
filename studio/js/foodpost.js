// Food posts: a place photo, a cut-out of the food and a few words become one 3:4 post. Photos stay on this device.
import { $, $$, esc, toast, modal, confirmBox, download, slug, debounce, clamp } from './ui.js';
import { db } from './db.js';
import { fontsReady, FONTS, FONT_MORE, FONT_EXTRA } from './render.js';
import { loadFonts, myFonts, addFontFiles, dropFont, fontInfo } from './assets.js';
import { fontPick } from './fontpick.js';
import { pickFiles } from './media.js';
import { cutFood } from './cutout.js';
import { W, H, TEMPLATES, STICKERS, stickerName, sticker, stickersOf, setHouse, ownFont, drawSticker, tplOf, canvas, drawPost, boxOf, hit, makeCut, blurred, samplePics } from './food-draw.js';

const KEY = 'food_draft', COLORS = ['#FFF3C4', '#C4DAFF', '#FFDDDD', '#FFFFFF', '#2E3440', '#F25A3C', '#F98513', '#E9D767', '#9EA517', '#BBE0CE', '#0A8F98', '#F8A28D', '#FFDDC2'], WORDS = ['#FBFFA0', '#FFFFFF', '#FFF3C4', '#C4DAFF', '#FFDDDD', '#2E3440'], PLAIN = ['#5B1720', '#2E3440', '#27406B', '#3F5B45', '#C4DAFF', '#FFF3C4'];
const LAYERS = [['bg', 'Place'], ['food', 'Food'], ['title', 'Title'], ['name', 'Food name'], ['line', 'Small line']];
const SAMPLE = { title: 'KOPI BLOK M', name: 'mie ayam, extra pangsit', line: 'after 5, jakarta' };
const place = t => ({ bg: { x: W / 2, y: H / 2, s: 1 }, ...Object.fromEntries(['food', 'title', 'name', 'line'].map(k => { const { x, y, s, r } = t[k]; return [k, { x, y, s, r }]; })) });
const fresh = () => { const t = TEMPLATES[0]; return { tpl: t.id, L: place(t), S: stickersOf(t), title: '', name: '', line: '', words: t.words, dim: t.dim, fonts: {}, plain: '', edge: true }; };
/** Posts kept from before there were separate stickers */
const upgrade = o => { if (o.S) return o; const { stk, ...L } = o.L || {}, { font, color, ...rest } = o; return { ...rest, L, fonts: font ? { title: font } : {}, S: stk ? [sticker({ burst: 'badge', flower: 'petals', side: 'ripple' }[o.tpl] || o.tpl, stk.x, stk.y, stk.s, stk.r, color)] : [] }; };
const blobOf = (c, type = 'image/png', q) => new Promise(r => c.toBlob(r, type, q));

/** Opens a photo at a size that is easy to work with */
async function openPhoto(file, max = 1600) {
  let im; try { im = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { throw new Error(/hei[cf]/i.test(file.type + file.name) ? 'This browser can\'t open HEIC photos. Save it as JPG first' : 'That photo could not be opened'); }
  const k = Math.min(1, max / Math.max(im.width, im.height)), c = canvas(im.width * k, im.height * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); im.close(); return c;
}

export async function foodPage(main) {
  await loadFonts().catch(() => {}); await fontsReady();
  let st = fresh(), food = null, mask = null, bg = null, sel = 'food', undo = [], alive = true, cutting = 0, held = false; // held: something was picked, so show its frame
  const pic = { bg: null, cut: null };
  const saved = await db.get('kv', KEY).catch(() => null);
  if (saved) try { st = { ...st, ...upgrade(saved.st) }; if (saved.food) food = await openPhoto(saved.food); if (saved.mask) mask = await openPhoto(saved.mask); if (saved.bg) bg = await openPhoto(saved.bg, 2000); } catch (e) { console.error(e); }
  const own = () => FONT_EXTRA.filter(f => !FONTS.includes(f) && !FONT_MORE.includes(f)), opts = (l, a) => a.length ? `<optgroup label="${l}">${a.map(f => `<option>${esc(f)}</option>`).join('')}</optgroup>` : '';
  for (const k in st.fonts) if (![...FONTS, ...FONT_MORE, ...own()].includes(st.fonts[k])) delete st.fonts[k];
  const fontOpts = () => `<option value="">Template font</option>${opts('Brand', FONTS)}${opts('More fonts', FONT_MORE)}${opts('Your fonts', own())}`, fontSel = (k, l) => `<select class="in" data-f="${k}" aria-label="${l} font">${fontOpts()}</select>`;
  const house = () => setHouse(FONT_EXTRA.includes('Lemon Milk') ? 'Lemon Milk' : 'League Spartan'); house();
  /* the thing with this key (a sticker's id or a layer's name), and the size it started with */
  const it = k => st.S.find(q => q.id === k) || st.L[k], stk = k => st.S.find(q => q.id === k), base = k => k === 'bg' ? 1 : stk(k)?.b || tplOf(st.tpl)[k].s;

  main.innerHTML = `<div class="head"><div><h1><em>I ate.</em></h1><div class="sub">A place, a plate and a few words, turned into one post. Your photos stay on this device</div></div>
    <div class="acts"><button class="btn" id="fNew"><i class="fa-solid fa-rotate-left"></i>Start over</button><button class="btn p" id="fDl"><i class="fa-solid fa-download"></i>Download post</button></div></div>
  <div class="fp"><div class="fp-l"><div class="fp-stage"><div class="fp-cv"><canvas id="fc" width="${W}" height="${H}" tabindex="0" aria-label="Your food post"></canvas><i class="fp-box" id="fBox"><b data-grip></b></i><div class="fp-busy" id="fBusy" hidden role="status"><span></span><i><b></b></i></div></div></div>
    <div class="fp-bar"><div class="chips" id="fLay"></div>
      <label>Size<input type="range" id="fS" min="20" max="250"></label><label id="fRw">Turn<input type="range" id="fR" min="-180" max="180"></label><span class="fp-st" id="fSt" hidden><button class="btn sm" data-a="front"></button><button class="btn icon sm" data-a="copy" title="Make a copy" aria-label="Make a copy"><i class="fa-solid fa-clone"></i></button><button class="btn icon sm" data-a="del" title="Remove this sticker" aria-label="Remove this sticker"><i class="fa-solid fa-trash"></i></button></span><button class="btn icon" id="fUn" title="Undo" aria-label="Undo"><i class="fa-solid fa-arrow-rotate-left"></i></button></div>
    <p class="small muted fp-tip">Drag anything to move it. Scroll over it or pull its corner to resize. Double-click words to change them, and press Delete to remove a sticker.</p></div>
  <div class="fp-r">
    <section class="card pad sec"><h3><span class="n">1</span>Pick a template</h3><div class="fp-tp">${TEMPLATES.map(t => `<button data-t="${t.id}"><canvas width="270" height="360"></canvas><span>${t.label}</span></button>`).join('')}</div></section>
    <section class="card pad sec"><h3><span class="n">2</span>Add your photos</h3><div class="fp-ph"><button class="fp-drop" data-p="bg"></button><button class="fp-drop" data-p="food"></button></div>
      <div class="row fp-cut" id="fCut"><button class="btn sm" id="fTouch"><i class="fa-solid fa-eraser"></i>Touch up the cut-out</button><label class="fp-ck"><input type="checkbox" id="fEdge">White sticker edge</label></div>
      <div class="field" id="fPl"><label>No place photo? Use a plain colour</label><div class="sw"><button class="none" data-c="" title="No plain colour" aria-label="No plain colour"><i class="fa-solid fa-ban"></i></button>${PLAIN.map(c => `<button style="background:${c}" data-c="${c}" aria-label="Plain colour ${c}"></button>`).join('')}<input type="color" id="fPx" value="#5B1720" aria-label="Any plain colour"></div></div></section>
    <section class="card pad sec"><h3><span class="n">3</span>Add stickers</h3><div class="fp-sk" id="fSk">${STICKERS.map(([k, l]) => `<button data-s="${k}" title="Add ${l}"><canvas width="112" height="112"></canvas><span>${l}</span></button>`).join('')}</div>
      <div class="field"><label id="fCl">Sticker colour</label><div class="sw" id="fC">${COLORS.map(c => `<button style="background:${c}" data-c="${c}" aria-label="Sticker colour ${c}"></button>`).join('')}<input type="color" id="fCx" aria-label="Any sticker colour"></div></div></section>
    <section class="card pad sec"><h3><span class="n">4</span>Add your words</h3>
      <div class="field"><label for="fT">Title</label><textarea id="fT" data-k="title" rows="2" placeholder="${SAMPLE.title}"></textarea>${fontSel('title', 'Title')}</div>
      <div class="field"><label for="fN">Food name</label><input id="fN" data-k="name" placeholder="${SAMPLE.name}">${fontSel('name', 'Food name')}</div>
      <div class="field"><label for="fH">Small line</label><input id="fH" data-k="line" placeholder="${SAMPLE.line}">${fontSel('line', 'Small line')}</div>
      <p class="small muted" style="margin:0">Leave a line empty and it stays off the post.</p>
      <div class="fp-fo"><button class="btn sm" id="fAdd"><i class="fa-solid fa-plus"></i>Add a font file</button><span id="fMy"></span></div>
      <p class="small muted" style="margin:0"><a href="https://www.fontspace.com/lemon-milk-font-f44669" target="_blank" rel="noopener">Lemon Milk</a>, <a href="https://www.youworkforthem.com/font/T23679/bootzy-tm" target="_blank" rel="noopener">Bootzy TM</a> and <a href="https://www.fontspace.com/exmouth-font-f45235" target="_blank" rel="noopener">Exmouth</a> join the lists by themselves once they are installed on this computer.</p>
      <div class="field"><label>Colour of the words</label><div class="sw" id="fW">${WORDS.map(c => `<button style="background:${c}" data-c="${c}" aria-label="Words colour ${c}"></button>`).join('')}</div></div>
      <div class="field"><label for="fD">Darken the place</label><input type="range" id="fD" min="0" max="70"></div></section>
  </div></div>`;
  const cv = $('#fc'), cx = cv.getContext('2d'), box = $('#fBox'), real = () => !!(food || bg);

  /* ---- drawing ---- */
  const shown = () => real() ? st : { ...st, ...Object.fromEntries(Object.entries(SAMPLE).map(([k, v]) => [k, st[k] || v])) };
  const pics = () => real() ? pic : samplePics();
  function remake() { pic.cut = food && mask ? makeCut(food, mask, st.edge) : null; pic.bg = bg || (food ? blurred(food) : null); pic.soft = !bg; }
  let raf = 0; const draw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (alive) paint(); }); };
  function paint() {
    drawPost(cx, shown(), pics()); const b = boxOf(sel, shown(), pics()), k = cv.clientWidth / W; box.hidden = !b || sel === 'bg' || !held;
    if (b) box.style.cssText = `width:${b.w * k}px;height:${b.h * k}px;transform:translate(${b.x * k - b.w * k / 2}px,${b.y * k - b.h * k / 2}px) rotate(${b.r}deg)`;
    const o = it(sel); $('#fS').min = sel === 'bg' ? 100 : 20; $('#fS').value = Math.round(o.s / base(sel) * 100); $('#fR').value = o.r || 0; $('#fRw').classList.toggle('off', sel === 'bg'); $('#fR').disabled = sel === 'bg';
  }
  const thumbs = () => $$('.fp-tp button', main).forEach(b => { const t = tplOf(b.dataset.t), x = $('canvas', b).getContext('2d'); x.setTransform(.25, 0, 0, .25, 0, 0); drawPost(x, { ...shown(), tpl: t.id, L: place(t), S: stickersOf(t), words: t.words, dim: t.dim }, pics()); });
  const thumbsSoon = debounce(() => alive && thumbs(), 250);
  function sync() {
    $$('.fp-tp button', main).forEach(b => { b.classList.toggle('on', b.dataset.t === st.tpl); b.setAttribute('aria-pressed', b.dataset.t === st.tpl); });
    const k = held && stk(sel), col = k ? k.color : st.S.length && st.S.every(q => q.color === st.S[0].color) ? st.S[0].color : '';
    $('#fLay').innerHTML = [...LAYERS, ...st.S.map(q => [q.id, stickerName(q.shape)])].map(([l, n]) => `<button class="chip${l === sel ? ' on' : ''}" data-l="${l}">${n}</button>`).join('');
    $('#fSt').hidden = !k; $('#fSt [data-a=front]').textContent = k?.front ? 'Put behind' : 'Bring to front'; $('#fCl').textContent = k ? `Colour of this ${stickerName(k.shape).toLowerCase()}` : 'Colour of all stickers';
    $$('#fPl button').forEach(b => b.classList.toggle('on', b.dataset.c === st.plain)); $('#fPl').hidden = !!bg;
    $$('#fC button').forEach(b => b.classList.toggle('on', b.dataset.c === col)); $$('#fW button').forEach(b => b.classList.toggle('on', b.dataset.c === st.words));
    if (col) $('#fCx').value = col; $('#fD').value = st.dim; $$('[data-f]', main).forEach(i => { i.value = st.fonts[i.dataset.f] || ''; i.show(); }); $('#fEdge').checked = st.edge;
    $$('[data-k]', main).forEach(i => { if (i !== document.activeElement) i.value = st[i.dataset.k]; });
    $('#fUn').disabled = !undo.length; $('#fDl').disabled = !real() || !!cutting; $('#fCut').hidden = !mask;
    for (const [k, c, l, h] of [['bg', bg, 'The place', 'Cafe, street, table'], ['food', food, 'The food', 'All of the plate in frame']]) { const b = $(`[data-p=${k}]`, main); b.classList.toggle('has', !!c);
      b.innerHTML = c ? `<span class="pv"></span><span><b>${l}</b><small>Tap to change</small></span>` : `<i class="fa-solid fa-${k === 'bg' ? 'store' : 'bowl-food'}"></i><span><b>${l}</b><small>${h}</small></span>`; if (c) { const s = Math.min(1, 160 / Math.min(c.width, c.height)), m = canvas(c.width * s, c.height * s); m.getContext('2d').drawImage(c, 0, 0, m.width, m.height); $('.pv', b).append(m); } }
    draw();
  }
  const keepSt = debounce(async () => { if (!alive) return; const o = await db.get('kv', KEY).catch(() => null); await db.put('kv', { ...o, st }, KEY).catch(() => {}); }, 400);
  async function keepPics() { await db.put('kv', { st, food: food && await blobOf(food, 'image/jpeg', .93), mask: mask && await blobOf(mask), bg: bg && await blobOf(bg, 'image/jpeg', .93) }, KEY).catch(() => toast('This post could not be kept for later, but you can still download it', 4000)); }
  const mark = () => { undo.push(JSON.stringify(st)); if (undo.length > 60) undo.shift(); $('#fUn').disabled = false; };
  let burst = 0; const markOnce = () => { const n = Date.now(); if (n - burst > 700) mark(); burst = n; };
  const pickLayer = k => { sel = k; held = true; sync(); };

  /* ---- photos ---- */
  const busy = (t, p) => { const b = $('#fBusy'); if (!b) return; b.hidden = !t; if (t) { $('span', b).textContent = t; const i = $('i', b); i.classList.toggle('run', p == null); $('b', i).style.width = p == null ? '' : Math.round(p * 100) + '%'; } };
  async function setPhoto(kind, file) {
    const c = await openPhoto(file, kind === 'bg' ? 2000 : 1600); if (!alive) return;
    if (kind === 'bg') { bg = c; st.L.bg = { x: W / 2, y: H / 2, s: 1 }; remake(); sync(); thumbsSoon(); return keepPics(); }
    const my = ++cutting; busy('Cutting out the food'); sync();
    try {
      const m = await cutFood(c, (s, p) => my === cutting && alive && (s === 'download' ? busy('Getting the cut-out tool, first time only', p) : busy('Cutting out the food')));
      if (my !== cutting || !alive) return;
      food = c; mask = m; if (!mask) { mask = canvas(c.width, c.height); const x = mask.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); toast('I could not find the food, so the whole photo is on the post. Touch up can erase the rest', 6000); }
      sel = 'food';
    } catch (e) { if (my === cutting && alive) toast(e.message + '. Check your connection and try again', 5000); }
    if (my !== cutting || !alive) return;
    cutting = 0; busy(''); remake(); sync(); thumbsSoon(); if (food) keepPics();
  }
  const ask = async kind => { const [f] = await pickFiles('image/*', false); if (f) setPhoto(kind, f).catch(e => toast(e.message, 4500)); };
  $$('.fp-drop', main).forEach(b => { b.onclick = () => ask(b.dataset.p); b.ondragover = e => { e.preventDefault(); b.classList.add('over'); }; b.ondragleave = () => b.classList.remove('over');
    b.ondrop = e => { e.preventDefault(); b.classList.remove('over'); const f = [...e.dataTransfer.files].find(f => /^image/.test(f.type) || /hei[cf]$/i.test(f.name)); if (f) setPhoto(b.dataset.p, f).catch(er => toast(er.message, 4500)); }; });

  /* ---- moving things on the post ---- */
  const pts = new Map(); let grab = null;
  const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
  const size = (k, v) => { it(k).s = k === 'bg' ? clamp(v, 1, 4) : clamp(v, base(k) * .2, base(k) * 2.5); };
  // On a phone the page still scrolls when you swipe on the photo, unless Place is selected
  cv.addEventListener('touchstart', e => { const p = at(e.touches[0]); if (e.touches.length > 1 || sel === 'bg' || hit(p.x, p.y, shown(), pics(), true) !== 'bg') e.preventDefault(); }, { passive: false });
  cv.onpointerdown = e => {
    const p = at(e), touch = e.pointerType !== 'mouse'; pts.set(e.pointerId, p); try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    if (pts.size === 1) { const k = hit(p.x, p.y, shown(), pics(), touch); if (k === 'bg' && touch && sel !== 'bg') { grab = null; return; } if (k !== sel || !held) pickLayer(k); mark(); grab = { p, L: { ...it(sel) } }; }
    else if (pts.size === 2 && grab) { const [a, b] = [...pts.values()]; grab = { two: [a, b].map(q => ({ ...q })), L: { ...it(sel) } }; }
  };
  cv.onpointermove = e => {
    if (!pts.has(e.pointerId)) { cv.style.cursor = e.pointerType === 'mouse' ? 'move' : ''; return; } pts.set(e.pointerId, at(e)); if (!grab) return; const L = it(sel);
    if (grab.two) { if (pts.size < 2) return; const [a, b] = [...pts.values()], [c, d] = grab.two, v = (p, q) => [Math.hypot(q.x - p.x, q.y - p.y), Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI], [l1, r1] = v(c, d), [l2, r2] = v(a, b); size(sel, grab.L.s * l2 / l1); if (sel !== 'bg') L.r = ((grab.L.r + r2 - r1 + 540) % 360) - 180; L.x = grab.L.x + (a.x + b.x - c.x - d.x) / 2; L.y = grab.L.y + (a.y + b.y - c.y - d.y) / 2; }
    else { const p = pts.get(e.pointerId); L.x = clamp(grab.L.x + p.x - grab.p.x, sel === 'bg' ? -1e4 : 0, sel === 'bg' ? 1e4 : W); L.y = clamp(grab.L.y + p.y - grab.p.y, sel === 'bg' ? -1e4 : 0, sel === 'bg' ? 1e4 : H); if (sel !== 'bg' && Math.abs(L.x - W / 2) < 10) L.x = W / 2; }
    draw();
  };
  cv.onpointerup = cv.onpointercancel = e => { if (!pts.delete(e.pointerId)) return; if (grab) { if (JSON.stringify(st) === undo[undo.length - 1]) undo.pop(); keepSt(); $('#fUn').disabled = !undo.length; } grab = null; };
  cv.addEventListener('wheel', e => { const p = at(e), k = hit(p.x, p.y, shown(), pics()); if (k === 'bg' && sel !== 'bg') return; e.preventDefault(); if ((k !== sel || !held) && k !== 'bg') pickLayer(k); markOnce(); size(sel, it(sel).s * Math.exp(-e.deltaY / 900)); draw(); keepSt(); }, { passive: false });
  cv.ondblclick = e => { const p = at(e), k = hit(p.x, p.y, shown(), pics()), i = $(`[data-k=${k}]`, main); if (i) { i.focus(); i.select(); i.scrollIntoView({ block: 'nearest' }); } };
  cv.onkeydown = e => { if ((e.key === 'Delete' || e.key === 'Backspace') && held && stk(sel)) { e.preventDefault(); return doSt('del'); } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); markOnce(); const n = e.shiftKey ? 20 : 4; it(sel).x += d[0] * n; it(sel).y += d[1] * n; draw(); keepSt(); };
  const grip = $('[data-grip]', box);
  grip.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); mark(); grip.setPointerCapture(e.pointerId); const L = it(sel), v = q => { const p = at(q); return [Math.hypot(p.x - L.x, p.y - L.y), Math.atan2(p.y - L.y, p.x - L.x) * 180 / Math.PI]; }, [l, a] = v(e), s = L.s, r = L.r;
    grip.onpointermove = q => { const [l2, a2] = v(q); size(sel, s * l2 / Math.max(20, l)); let t = ((r + a2 - a + 540) % 360) - 180; if (Math.abs(t) < 4) t = 0; L.r = t; draw(); };
    grip.onpointerup = grip.onpointercancel = () => { grip.onpointermove = grip.onpointerup = grip.onpointercancel = null; keepSt(); }; };

  /* ---- controls ---- */
  $('#fLay').onclick = e => { const b = e.target.closest('[data-l]'); if (b) pickLayer(b.dataset.l); };
  $('#fS').oninput = e => { markOnce(); size(sel, base(sel) * e.target.value / 100); draw(); keepSt(); };
  $('#fR').oninput = e => { markOnce(); it(sel).r = Math.abs(e.target.value) < 4 ? 0 : +e.target.value; draw(); keepSt(); };
  const back = () => { const s = undo.pop(); if (!s) return; const edge = st.edge; st = JSON.parse(s); if (!it(sel)) sel = 'food'; if (st.edge !== edge) remake(); sync(); thumbsSoon(); keepSt(); };
  $('#fUn').onclick = back;
  const keys = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !e.target.closest('input:not([type=range]),textarea,.modal')) { e.preventDefault(); back(); } };
  document.addEventListener('keydown', keys);
  $('.fp-stage', main).addEventListener('pointerdown', e => { if (e.target === e.currentTarget) { held = false; sync(); } });
  $('.fp-tp', main).onclick = e => { const b = e.target.closest('[data-t]'); if (!b || b.dataset.t === st.tpl) return; mark(); const t = tplOf(b.dataset.t), keep = st.L.bg; Object.assign(st, { tpl: t.id, L: { ...place(t), bg: keep }, S: [...stickersOf(t), ...st.S.filter(k => k.mine)], words: t.words, dim: t.dim }); if (!it(sel)) { sel = 'food'; held = false; } sync(); keepSt(); };
  $$('[data-k]', main).forEach(i => { i.oninput = () => { markOnce(); st[i.dataset.k] = i.value; draw(); thumbsSoon(); keepSt(); }; i.onfocus = () => { if (boxOf(i.dataset.k, shown(), pics())) pickLayer(i.dataset.k); }; });
  $$('[data-f]', main).forEach(i => { const k = i.dataset.f; fontPick(i, { words: () => st[k] || SAMPLE[k], base: () => ownFont(k, tplOf(st.tpl)) }); i.onchange = () => { mark(); if (i.value) st.fonts[i.dataset.f] = i.value; else delete st.fonts[i.dataset.f]; draw(); thumbsSoon(); keepSt(); }; });
  /* stickers */
  const paintSt = col => { const k = held && stk(sel); (k ? [k] : st.S).forEach(q => { q.color = col; }); };
  $('#fC').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { mark(); paintSt(b.dataset.c); sync(); keepSt(); } };
  $('#fCx').oninput = e => { markOnce(); paintSt(e.target.value); $$('#fC button').forEach(b => b.classList.remove('on')); draw(); keepSt(); };
  const addSt = k => { mark(); k.mine = 1; st.S.push(k); pickLayer(k.id); keepSt(); };
  $$('#fSk button').forEach(b => { const x = $('canvas', b).getContext('2d'); drawSticker(x, { shape: b.dataset.s, x: 56, y: 56, s: 96, r: 0, color: b.dataset.s === 'picnic' ? '#FFBDBD' : '#2E3440' }); });
  // New stickers land on a free place around the plate, in the colour of the stickers already there
  const SPOTS = [[880, 480], [200, 1040], [900, 1080], [190, 470], [540, 1240]];
  $('#fSk').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; const [x, y] = SPOTS.find(a => !st.S.some(q => Math.hypot(q.x - a[0], q.y - a[1]) < 240)) || SPOTS[st.S.length % SPOTS.length], big = STICKERS.findIndex(q => q[0] === b.dataset.s) > 11; addSt(sticker(b.dataset.s, big ? 540 : x, big ? 800 : y, big ? 900 : 280, 0, st.S.length ? st.S[st.S.length - 1].color : '#FFDDC2')); };
  const doSt = a => { const k = stk(sel); if (!k) return; if (a === 'copy') return addSt({ ...sticker(k.shape, clamp(k.x + 70, 0, W), clamp(k.y + 70, 0, H), k.s, k.r, k.color), b: k.b, front: k.front }); mark(); if (a === 'front') k.front = !k.front; else { st.S = st.S.filter(q => q !== k); sel = 'food'; held = false; } sync(); keepSt(); };
  $('#fSt').onclick = e => { const b = e.target.closest('[data-a]'); if (b) doSt(b.dataset.a); };
  const plain = v => { st.plain = v; draw(); thumbsSoon(); keepSt(); };
  $('#fPl').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { mark(); st.plain = b.dataset.c; sync(); plain(st.plain); } };
  $('#fPx').oninput = e => { markOnce(); $$('#fPl button').forEach(b => b.classList.remove('on')); plain(e.target.value); };
  /* fonts of your own */
  const fontsNew = async () => { house(); $$('[data-f]', main).forEach(i => { i.innerHTML = fontOpts(); }); const have = [...FONTS, ...FONT_MORE, ...own()]; st.fonts = Object.fromEntries(Object.entries(st.fonts).filter(q => have.includes(q[1])));
    const mine = [...new Set((await myFonts()).map(f => fontInfo(f.name).family))]; if (!alive) return; $('#fMy').innerHTML = mine.map(f => `<span class="chip">${esc(f)}<button data-x="${esc(f)}" title="Remove ${esc(f)}" aria-label="Remove ${esc(f)}"><i class="fa-solid fa-xmark"></i></button></span>`).join(''); sync(); thumbsSoon(); };
  $('#fAdd').onclick = async () => { try { const n = await addFontFiles(await pickFiles('.ttf,.otf,.woff,.woff2')); await fontsNew(); if (n.length) toast(`${n.join(', ')} added. It's in your font lists now`, 4000); } catch (e) { toast(e.message, 5000); } };
  $('#fMy').onclick = async e => { const b = e.target.closest('[data-x]'); if (b) { await dropFont(b.dataset.x); await fontsNew(); keepSt(); } };
  $('#fW').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { mark(); st.words = b.dataset.c; sync(); keepSt(); } };
  $('#fD').oninput = e => { markOnce(); st.dim = +e.target.value; draw(); keepSt(); };
  $('#fEdge').onchange = e => { mark(); st.edge = e.target.checked; remake(); draw(); thumbsSoon(); keepSt(); };
  $('#fNew').onclick = async () => { if (real() || st.title || st.name || st.line) { if (!await confirmBox('Clear this post and its photos?', 'Clear it')) return; } cutting = 0; busy(''); st = fresh(); food = mask = bg = null; undo = []; sel = 'food'; held = false; remake(); await db.del('kv', KEY).catch(() => {}); sync(); thumbs(); };
  $('#fDl').onclick = async () => {
    const out = canvas(W, H); drawPost(out.getContext('2d'), st, pic); const b = await blobOf(out, 'image/jpeg', .94), name = `${slug([st.title, st.name].filter(Boolean).join(' ') || 'i ate')}.jpg`, f = new File([b], name, { type: 'image/jpeg' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    download(b, name); toast('Post saved to your downloads');
  };
  $('#fTouch').onclick = () => touchUp(food, mask, m => { mask = m; remake(); sync(); thumbsSoon(); keepPics(); });

  remake(); sync(); thumbs(); fontsNew();
  const ro = new ResizeObserver(draw); ro.observe(cv);
  return () => { alive = false; ro.disconnect(); document.removeEventListener('keydown', keys); };
}

/* ---------------- touch up: paint parts of the photo back in, or erase them ---------------- */
function touchUp(photo, mask, done) {
  const m = canvas(mask.width, mask.height), mx = m.getContext('2d'); mx.drawImage(mask, 0, 0); const old = []; let mode = 'erase', cut = false;
  const s = modal({ title: 'Touch up the cut-out', wide: true, body: `<div class="row fp-tb"><div class="seg" id="uM"><button data-m="erase" class="on"><i class="fa-solid fa-eraser"></i>Erase</button><button data-m="add"><i class="fa-solid fa-paintbrush"></i>Add back</button></div>
      <label>Brush<input type="range" id="uB" min="8" max="160" value="50"></label><label>Zoom<input type="range" id="uZ" min="100" max="500" value="100"></label><button class="btn icon" id="uU" disabled title="Undo" aria-label="Undo"><i class="fa-solid fa-arrow-rotate-left"></i></button></div>
      <div class="fp-tw" id="uW"><canvas id="uC" width="${photo.width}" height="${photo.height}"></canvas><i id="uR"></i></div><p class="small muted" style="margin:0">Faded parts are off your post. Paint over them with Add back, or erase what shouldn't be there. On a phone, two fingers move the photo.</p>`,
    foot: '<button class="btn" data-x>Cancel</button><button class="btn p" id="uS">Save</button>' });
  const c = $('#uC', s), x = c.getContext('2d'), wrap = $('#uW', s), ring = $('#uR', s), tmp = canvas(photo.width, photo.height), tx = tmp.getContext('2d'), fit = Math.min(1, (Math.min(innerHeight * .56, 620)) / photo.height * photo.width / wrap.clientWidth);
  const zoom = () => { const cxp = (wrap.scrollLeft + wrap.clientWidth / 2) / wrap.scrollWidth, cyp = (wrap.scrollTop + wrap.clientHeight / 2) / wrap.scrollHeight; c.style.width = fit * $('#uZ', s).value + '%'; wrap.scrollLeft = cxp * wrap.scrollWidth - wrap.clientWidth / 2; wrap.scrollTop = cyp * wrap.scrollHeight - wrap.clientHeight / 2; };
  let raf = 0; const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tx.globalCompositeOperation = 'copy'; tx.drawImage(m, 0, 0); tx.globalCompositeOperation = 'source-in'; tx.drawImage(photo, 0, 0); x.globalAlpha = 1; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = .22; x.drawImage(photo, 0, 0); x.globalAlpha = 1; x.drawImage(tmp, 0, 0); }); };
  zoom(); paint();
  const at = e => { const r = c.getBoundingClientRect(), k = c.width / r.width; return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, k }; };
  const pts = new Map(); let last = null;
  const dab = (a, b) => { mx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over'; mx.strokeStyle = '#fff'; mx.lineCap = 'round'; mx.lineWidth = $('#uB', s).value * b.k; mx.beginPath(); mx.moveTo(a.x, a.y); mx.lineTo(b.x + .01, b.y); mx.stroke(); mx.globalCompositeOperation = 'source-over'; cut = true; paint(); };
  const back = () => { const o = old.pop(); if (!o) return; mx.globalCompositeOperation = 'copy'; mx.drawImage(o, 0, 0); mx.globalCompositeOperation = 'source-over'; $('#uU', s).disabled = !old.length; paint(); };
  c.onpointerdown = e => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { c.setPointerCapture(e.pointerId); } catch (er) {} if (pts.size > 1) { if (last) { last = null; back(); } return; }
    const o = canvas(m.width, m.height); o.getContext('2d').drawImage(m, 0, 0); old.push(o); if (old.length > 12) old.shift(); $('#uU', s).disabled = false; last = at(e); dab(last, last); };
  c.onpointermove = e => { const d = $('#uB', s).value, r = wrap.getBoundingClientRect(); if (e.pointerType === 'mouse') ring.style.cssText = `display:block;width:${d}px;height:${d}px;left:${e.clientX - r.left + wrap.scrollLeft - d / 2}px;top:${e.clientY - r.top + wrap.scrollTop - d / 2}px`;
    const p = pts.get(e.pointerId); if (!p) return; if (pts.size > 1) { wrap.scrollLeft -= (e.clientX - p.x) / pts.size; wrap.scrollTop -= (e.clientY - p.y) / pts.size; } else if (last) { const n = at(e); dab(last, n); last = n; } p.x = e.clientX; p.y = e.clientY; };
  c.onpointerup = c.onpointercancel = e => { pts.delete(e.pointerId); last = null; }; c.onpointerleave = () => { ring.style.display = 'none'; };
  $('#uZ', s).oninput = zoom; $('#uU', s).onclick = back;
  $('#uM', s).onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m; $$('#uM button', s).forEach(q => q.classList.toggle('on', q === b)); };
  $('#uS', s).onclick = () => { s.close(); if (cut) done(m); };
}
