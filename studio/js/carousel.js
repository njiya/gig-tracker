// Studio: Carousel maker. Follows the "10 minute carousels with Claude" flow:
// a Claude project writes the slides (from your reference carousels), Studio lays them out
// in the @enjiafterfive brand at 1080x1350 and downloads every slide as a PNG.
import { $, $$, esc, toast, modal, confirmBox, download, slug, uid } from './ui.js';
import { S, save, newProject } from './store.js';
import { db } from './db.js';
import { fontsReady } from './render.js';

const W = 1080, H = 1350;
const INK = '#2E3440', PERI = '#C4DAFF', BUTTER = '#FFF3C4', PINK = '#FFDDDD', HAND = '#3B4A78';
export const LOOKS = {
  paper: { label: 'Paper', bg: '#FFFFFF', fg: INK, sub: '#525252', meta: '#8A8F98' },
  peri: { label: 'Periwinkle', bg: PERI, fg: INK, sub: '#3E4657', meta: '#56617A' },
  ink: { label: 'Ink', bg: INK, fg: '#FFFFFF', sub: '#D5D9E2', meta: '#A3A9B8' },
  notebook: { label: 'Notebook', bg: '#FFFFFF', fg: INK, sub: '#525252', meta: '#8A8F98', ruled: true },
};
const ACCENTS = [BUTTER, PINK, PERI];
const BANNED = ['unlock', 'game-changer', 'game changer', 'dive in', 'delve', 'supercharge', 'seamless', 'revolutionize', 'elevate', 'next level'];
const HANDLE = '@enjiafterfive';

const list = () => (S.studio.carousels || (S.studio.carousels = []));
const words = s => (String(s || '').trim().match(/\S+/g) || []).length;
const clean = s => String(s || '').replace(/\*\*/g, '').trim();

/* ------------------------------------------------------------------ prompts */
export function projectPrompt(handle = HANDLE, design = false) {
  const out = design ? `DESIGN
- Every slide is 1080x1350 (4:5). My handle ${handle} at the bottom of every slide.
- Follow my brand: titles in Instrument Serif, body text in Instrument Sans, small notes in Homemade Apple (handwriting). Colours: periwinkle #C4DAFF, butter yellow #FFF3C4, pastel pink #FFDDDD, white #FFFFFF, ink #2E3440 for text. One highlighted word per hook, marked with a butter yellow highlighter stroke behind it.
- Lots of white space, text aligned left, slide number like 02/07 in the top corner.
- If I write "in the style of the references", apply these rules to the layout of the reference closest to my topic.

OUTPUT
- Output only the HTML artifact. No text before or after it, no explanations.
- Show the slides one under another, scaled to fit the screen.
- Add a "Download slides" button that saves every slide as a separate 1080x1350 PNG (use html2canvas from cdnjs.cloudflare.com).
- Load fonts from Google Fonts.` : `OUTPUT
Reply with only the slides, in exactly this format, so I can paste it into my Studio. No text before or after.

SLIDE 1
Title: the hook
Highlight: the one key word from the title

SLIDE 2
Title: short title
Body: the body text

(and so on, one block per slide)

SLIDE 7
Title: Comment KEYWORD and I'll send you the resource
Body: one short line, optional`;
  return `You are my Instagram carousel designer and copywriter (${handle}). Every time I send a topic, you create one ready-to-post carousel.

INPUT
I'll send: topic, audience, number of slides (default 7), style and a keyword. If something is missing, use the defaults and don't ask questions.

BEFORE YOU WRITE
Study the reference carousels in Project Knowledge. For each one, note the hook formula on slide 1, how the idea is split across slides, how much text sits on one slide and the visual style (fonts, colors, layout). Reuse the structure that fits my topic best. Never copy their text.

TEXT RULES
- Slide 1: a hook of max 8 words that makes people swipe. Highlight one key word.
- Middle slides: one idea per slide. A short title (max 6 words) + max 25 words of body text.
- Last slide: a CTA "Comment [KEYWORD] and I'll send you [resource]".
- Simple words and short sentences, like a person talking. No em dashes. No words like "unlock", "game-changer", "dive in". No hashtags on slides.
- Write in the language I use in my message.

${out}

EDITS
When I ask for a change ("change the title", "make slide 3 shorter", "remove slide 5"), change only that and send the full updated carousel again in the same format.`;
}
export function topicMessage(c) {
  return [`Topic: ${c.topic || ''}`, `Audience: ${c.audience || ''}`, `Slides: ${c.count || 7}`, `Style: ${c.style === 'brand' ? 'my brand style' : 'in the style of the references'}`, `Keyword: ${c.keyword || ''}`, c.resource ? `Resource: ${c.resource}` : ''].filter(l => !/:\s*$/.test(l)).join('\n');
}

/** Read Claude's reply ("SLIDE 1 / Title: / Body: / Highlight:", or JSON) into slides. */
export function parseSlides(text) {
  const t = String(text || '').replace(/\r/g, '').trim(); if (!t) return [];
  try {
    const j = JSON.parse(t.replace(/^```(?:json)?|```$/g, '').trim()); const arr = Array.isArray(j) ? j : j.slides;
    if (Array.isArray(arr)) return arr.map(s => ({ title: clean(s.title || s.headline), body: clean(s.body || s.text), hl: clean(s.highlight || s.hl) }));
  } catch (e) {}
  const parts = t.split(/^\s*(?:#{1,4}\s*)?\**\s*slide\s*\d+\b[^\n]*$/gim).map(x => x.trim()).filter(Boolean);
  if (!/slide\s*\d/i.test(t)) return [];
  return parts.map(p => {
    const s = { title: '', body: '', hl: '' }; const rest = [];
    for (let line of p.split('\n')) {
      line = line.replace(/^\s*[-*]\s+/, '').trim(); if (!line || /^```/.test(line)) continue;
      const m = line.match(/^\**\s*(title|headline|hook|body|text|highlight|key ?word)\s*\**\s*:\s*\**\s*(.*)$/i);
      if (m) { const k = m[1].toLowerCase(); const v = clean(m[2]); if (/title|headline|hook/.test(k)) s.title = v; else if (/body|text/.test(k)) s.body = s.body ? s.body + ' ' + v : v; else s.hl = v; }
      else rest.push(clean(line));
    }
    if (!s.title && rest.length) s.title = rest.shift();
    if (rest.length) s.body = [s.body, ...rest].filter(Boolean).join(' ');
    const star = s.title.match(/\*([^*]+)\*/); if (star && !s.hl) s.hl = star[1];
    s.title = s.title.replace(/\*/g, '');
    return s;
  }).filter(s => s.title || s.body);
}

/** Text checks from the guide. */
export function checks(c, i) {
  const s = c.slides[i], n = c.slides.length, out = [];
  const kind = i === 0 ? 'hook' : i === n - 1 && n > 1 ? 'cta' : 'point';
  const all = `${s.title} ${s.body}`;
  if (kind === 'hook') { const w = words(s.title); out.push([w <= 8, `${w}/8 words`]); out.push([!!s.hl, s.hl ? 'Highlight set' : 'No highlight']); }
  if (kind === 'point') { const a = words(s.title), b = words(s.body); out.push([a <= 6, `Title ${a}/6`]); out.push([b <= 25, `Body ${b}/25`]); }
  if (kind === 'cta') out.push([/comment/i.test(all), /comment/i.test(all) ? 'Has "Comment"' : 'Add "Comment KEYWORD"']);
  if (/[—–]/.test(all)) out.push([false, 'Em dash']);
  if (/(^|\s)#\w/.test(all)) out.push([false, 'Hashtag']);
  const bad = BANNED.find(b => all.toLowerCase().includes(b)); if (bad) out.push([false, `"${bad}"`]);
  return { kind, out };
}

/* ------------------------------------------------------------------ drawing */
function layoutWords(ctx, text, maxW, hl) {
  const hs = new Set(String(hl || '').toLowerCase().split(/\s+/).filter(Boolean).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')));
  const toks = String(text || '').split(/\s+/).filter(Boolean), sp = ctx.measureText(' ').width;
  const lines = []; let line = [], w = 0;
  for (const t of toks) {
    const tw = ctx.measureText(t).width;
    if (line.length && w + sp + tw > maxW) { lines.push({ words: line, w }); line = []; w = 0; }
    line.push({ t, w: tw, x: line.length ? w + sp : 0, hl: hs.has(t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')) });
    w = line.length > 1 ? w + sp + tw : tw;
  }
  if (line.length) lines.push({ words: line, w });
  return lines;
}
function block(ctx, text, { font, weight = 400, size, lh = 1.1, maxW, hl, accent, color, hlColor }) {
  ctx.font = `${weight} ${size}px "${font}"`;
  const lines = layoutWords(ctx, text, maxW, hl);
  return { h: lines.length * size * lh, draw: (x, y) => {
    ctx.font = `${weight} ${size}px "${font}"`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    lines.forEach((l, i) => {
      const by = y + size * .82 + i * size * lh;
      for (const w of l.words) if (w.hl && accent) { ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(x + w.x - size * .06, by - size * .5, w.w + size * .12, size * .5, size * .08); ctx.fill(); }
      for (const w of l.words) { ctx.fillStyle = w.hl && hlColor ? hlColor : color; ctx.fillText(w.t, x + w.x, by); }
    });
  } };
}
function tape(ctx, x, y, w, h, color, rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = .92; ctx.fillStyle = color; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore(); }

/** Draw slide i of carousel c on a 1080x1350 context. */
export function drawSlide(ctx, c, i) {
  const L = LOOKS[c.look] || LOOKS.paper, acc = c.accent || BUTTER, n = c.slides.length, s = c.slides[i] || { title: '', body: '' };
  const kind = i === 0 ? 'hook' : i === n - 1 && n > 1 ? 'cta' : 'point';
  const M = 96, maxW = W - M * 2;
  ctx.save(); ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = L.bg; ctx.fillRect(0, 0, W, H);
  if (L.ruled) {
    ctx.fillStyle = '#EAF0FA'; for (let y = 236; y < H - 140; y += 72) ctx.fillRect(0, y, W, 2);
    ctx.fillStyle = '#F3B4B4'; ctx.fillRect(72, 0, 2, H);
  }
  const dark = c.look === 'ink', hlFill = dark ? null : acc, hlColor = dark ? acc : null;
  // top: slide number and a strip of tape
  ctx.font = `500 30px "JetBrains Mono", ui-monospace, monospace`; ctx.fillStyle = L.meta; ctx.textAlign = 'right';
  ctx.fillText(`${String(i + 1).padStart(2, '0')}/${String(n).padStart(2, '0')}`, W - M, 120);
  tape(ctx, M + 60, 104, 150, 40, c.look === 'peri' ? '#FFFFFF' : acc, -0.04);
  // bottom: handle
  ctx.textAlign = 'left'; ctx.font = `500 32px "Instrument Sans"`; ctx.fillStyle = L.fg; ctx.fillText(c.handle || HANDLE, M, H - 88);
  if (kind === 'hook') {
    ctx.textAlign = 'right'; ctx.font = `400 34px "Homemade Apple"`; ctx.fillStyle = dark ? BUTTER : HAND; ctx.fillText('swipe →', W - M, H - 84);
    const size = words(s.title) <= 4 ? 180 : words(s.title) <= 6 ? 156 : 136;
    const t = block(ctx, s.title, { font: 'Instrument Serif', size, lh: 1.02, maxW, hl: s.hl, accent: hlFill, hlColor, color: L.fg });
    const b = s.body ? block(ctx, s.body, { font: 'Instrument Sans', size: 50, lh: 1.4, maxW: maxW * .86, color: L.sub }) : null;
    const total = t.h + (b ? 56 + b.h : 0); let y = Math.max(260, (H - total) / 2 - 40);
    t.draw(M, y); if (b) b.draw(M, y + t.h + 56);
  } else if (kind === 'cta') {
    const kw = (c.keyword || (s.title.match(/comment\s+["“]?([A-Z0-9]{2,})/i) || [])[1] || '').toUpperCase();
    const t = block(ctx, s.title, { font: 'Instrument Serif', size: 116, lh: 1.04, maxW, hl: kw || s.hl, accent: hlFill, hlColor, color: L.fg });
    const b = s.body ? block(ctx, s.body, { font: 'Instrument Sans', size: 50, lh: 1.4, maxW: maxW * .9, color: L.sub }) : null;
    const total = 96 + t.h + (b ? 48 + b.h : 0) + (kw ? 180 : 0); let y = Math.max(220, (H - total) / 2 - 30);
    ctx.font = `400 44px "Homemade Apple"`; ctx.fillStyle = dark ? BUTTER : HAND; ctx.textAlign = 'left'; ctx.fillText('before you go', M, y + 30); y += 96;
    t.draw(M, y); y += t.h + 48;
    if (b) { b.draw(M, y); y += b.h + 56; }
    if (kw) { // a comment bubble with the keyword
      ctx.font = `600 56px "Instrument Sans"`; const w = ctx.measureText(kw).width + 150, h = 120, bx = M, by = Math.min(y, H - 330);
      ctx.fillStyle = dark ? '#FFFFFF' : INK; ctx.beginPath(); ctx.roundRect(bx, by, w, h, 60); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx + 56, by + h - 4); ctx.lineTo(bx + 40, by + h + 32); ctx.lineTo(bx + 96, by + h - 4); ctx.fill();
      ctx.fillStyle = dark ? INK : '#FFFFFF'; ctx.textAlign = 'left'; ctx.fillText(kw, bx + 75, by + 80);
    }
  } else {
    const t = block(ctx, s.title, { font: 'Instrument Serif', size: words(s.title) <= 3 ? 120 : 104, lh: 1.04, maxW, hl: s.hl, accent: hlFill, hlColor, color: L.fg });
    const b = s.body ? block(ctx, s.body, { font: 'Instrument Sans', size: 54, lh: 1.42, maxW: maxW * .94, color: L.sub }) : null;
    const numH = 150, total = numH + 36 + t.h + (b ? 56 + b.h : 0); let y = Math.max(200, (H - total) / 2 - 30);
    ctx.font = `400 ${numH}px "Instrument Serif"`; ctx.fillStyle = dark ? acc : HAND; ctx.textAlign = 'left';
    ctx.fillText(String(i).padStart(2, '0'), M - 6, y + numH * .78); y += numH + 36;
    t.draw(M, y); if (b) b.draw(M, y + t.h + 56);
  }
  ctx.restore();
}
function renderTo(canvas, c, i, scale = 1) {
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d'); ctx.setTransform(scale, 0, 0, scale, 0, 0); drawSlide(ctx, c, i);
}

/* ------------------------------------------------------------------ references (on this device) */
const refsGet = async () => (await db.get('kv', 'car_refs').catch(() => null)) || [];
const refsSet = v => db.put('kv', v, 'car_refs');
const refURLs = new Map();
const refURL = r => { if (!refURLs.has(r.id)) refURLs.set(r.id, URL.createObjectURL(r.blob)); return refURLs.get(r.id); };

/* ------------------------------------------------------------------ pages */
export async function carouselPage(main, id) {
  await fontsReady(); await document.fonts.load('500 30px "JetBrains Mono"').catch(() => {});
  if (id) { const c = list().find(x => x.id === id); if (c) return editor(main, c); }
  return overview(main);
}

function newCarousel(fields = {}) {
  const c = { id: uid('car'), topic: '', audience: '', count: 7, style: 'refs', keyword: '', resource: '', look: 'paper', accent: BUTTER, handle: HANDLE, slides: [], created: Date.now(), updated: Date.now(), ...fields };
  list().unshift(c); save(); return c;
}

async function overview(main) {
  const all = list(), refs = await refsGet();
  const ideas = (S.ideas || []).filter(i => /carousel/i.test(i.form || '') && !all.some(c => c.ideaId === i.id));
  const setup = localStorage.getItem('studio_car_setup') === '1';
  main.innerHTML = `<div class="head"><div><h1>Carousels<span class="hand">ten minutes each</span></h1><div class="sub">Claude writes the slides, Studio lays them out in your brand and saves every slide as a PNG</div></div>
    <div class="acts"><button class="btn p" id="cNew"><i class="fa-solid fa-plus"></i>New carousel</button></div></div>
    <div class="car-w">
      <div class="car-main">
        ${all.length ? `<div class="car-grid">${all.map(c => `<a class="car-c" href="#/carousel/${c.id}"><canvas data-th="${c.id}"></canvas><b>${esc(c.topic || 'Untitled carousel')}</b><small>${c.slides.length ? `${c.slides.length} slides` : 'No slides yet'}${c.keyword ? ' · ' + esc(c.keyword.toUpperCase()) : ''}</small></a>`).join('')}</div>`
          : `<div class="card car-empty"><b>Your first carousel</b><p class="t2">Write a topic, copy the message into your Carousel Generator project in Claude, then paste the reply back here. You get every slide in your brand, ready to download.</p><button class="btn p" id="cNew2"><i class="fa-solid fa-plus"></i>New carousel</button></div>`}
        ${ideas.length ? `<h3 class="car-h">From your ideas</h3><div class="er-list card">${ideas.map(i => `<button class="er" data-fi="${i.id}"><span class="sw" style="background:${BUTTER}"></span><span class="grow"><b>${esc(i.idea)}</b><small>Carousel idea</small></span><span class="btn sm">Start carousel</span></button>`).join('')}</div>` : ''}
      </div>
      <aside class="car-side">
        <div class="card car-setup${setup ? ' done' : ''}">
          <h3>Set up Claude once ${setup ? '<span class="chip sm">Done</span>' : ''}</h3>
          <ol class="car-steps">
            <li>In Claude, open <a href="https://claude.ai/projects" target="_blank" rel="noopener">Projects</a> and make one called <b>Carousel Generator</b>.</li>
            <li>Paste these instructions into <b>Set project instructions</b>.<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn sm p" data-cp="text"><i class="fa-regular fa-copy"></i>Copy instructions</button><button class="btn sm" data-cp="design" title="Claude also builds the slides as an artifact with a Download slides button">Copy, with Claude designing too</button></div></li>
            <li>Upload 5 to 10 reference carousels to <b>Project knowledge</b>: screenshots of the first 2 or 3 slides of posts with lots of likes and saves, from any niche. Add your brand guide too.</li>
          </ol>
          <label class="car-done"><input type="checkbox" id="cSetup"${setup ? ' checked' : ''}> I've set it up</label>
        </div>
        <div class="card car-refs">
          <div class="car-refs-h"><h3>Reference shelf</h3><label class="btn sm"><i class="fa-solid fa-plus"></i>Add<input type="file" id="cRef" accept="image/*" multiple hidden></label></div>
          <p class="small muted">Keep the screenshots you upload to Claude here too, so you can look back at what works. They stay on this computer.</p>
          ${refs.length ? `<div class="car-rg">${refs.map(r => `<figure><img src="${refURL(r)}" alt="${esc(r.name)}"><button class="btn ghost icon sm" data-rx="${r.id}" aria-label="Remove"><i class="fa-solid fa-xmark"></i></button></figure>`).join('')}</div>` : ''}
        </div>
      </aside>
    </div>`;
  $$('canvas[data-th]', main).forEach(cv => { const c = all.find(x => x.id === cv.dataset.th); if (c.slides.length) renderTo(cv, c, 0, .25); else { cv.width = 270; cv.height = 338; const x = cv.getContext('2d'); x.fillStyle = '#F4F4F5'; x.fillRect(0, 0, 270, 338); } });
  const start = (fields) => { const c = newCarousel(fields); location.hash = '#/carousel/' + c.id; };
  $('#cNew').onclick = () => start(); const n2 = $('#cNew2'); if (n2) n2.onclick = () => start();
  $('#cSetup').onchange = e => { localStorage.setItem('studio_car_setup', e.target.checked ? '1' : '0'); overview(main); };
  $('#cRef').onchange = async e => {
    const files = [...e.target.files].filter(f => f.type.startsWith('image/')); if (!files.length) return;
    const cur = await refsGet(); await refsSet([...files.map(f => ({ id: uid('r'), name: f.name, blob: f, added: Date.now() })), ...cur]); toast(`Added ${files.length}`); overview(main);
  };
  main.onclick = async e => {
    let b;
    if ((b = e.target.closest('[data-cp]'))) { try { await navigator.clipboard.writeText(projectPrompt(HANDLE, b.dataset.cp === 'design')); toast('Instructions copied'); } catch (_) { toast("Couldn't copy"); } }
    else if ((b = e.target.closest('[data-rx]'))) { const cur = await refsGet(); await refsSet(cur.filter(r => r.id !== b.dataset.rx)); overview(main); }
    else if ((b = e.target.closest('[data-fi]'))) { const i = S.ideas.find(x => x.id === b.dataset.fi); start({ topic: i.idea, ideaId: i.id }); }
  };
  return () => { main.onclick = null; main.oninput = null; };
}

function editor(main, c) {
  let sel = 0;
  const L = () => LOOKS[c.look] || LOOKS.paper;
  const touchC = () => { c.updated = Date.now(); save(); };
  const p = c.projectId && S.projects.find(x => x.id === c.projectId);
  main.innerHTML = `<div class="head"><div><a class="quiet" href="#/carousel"><i class="fa-solid fa-arrow-left"></i> Carousels</a><h1 id="cT">${esc(c.topic || 'New carousel')}</h1><div class="sub" id="cSub"></div></div>
    <div class="acts">${p ? `<a class="btn" href="#/v/${p.id}"><i class="fa-solid fa-table-columns"></i>On the storyboard</a>` : `<button class="btn" id="cBoard"><i class="fa-solid fa-table-columns"></i>Add to storyboard</button>`}<button class="btn ghost icon" id="cDel" title="Delete carousel" aria-label="Delete carousel"><i class="fa-solid fa-trash"></i></button><button class="btn p" id="cDl"><i class="fa-solid fa-download"></i>Download slides</button></div></div>
    <div class="car-ed">
      <div class="car-l">
        <section class="card car-box"><h3><span class="n">1</span>Brief</h3>
          <div class="field"><label>Topic</label><input data-b="topic" value="${esc(c.topic)}" placeholder="5 things I stopped buying after my first job"></div>
          <div class="field"><label>Audience</label><input data-b="audience" value="${esc(c.audience)}" placeholder="first-jobbers in Jakarta"></div>
          <div class="car-2"><div class="field"><label>Slides</label><input data-b="count" type="number" min="3" max="10" value="${c.count || 7}"></div>
            <div class="field"><label>Keyword</label><input data-b="keyword" value="${esc(c.keyword)}" placeholder="LIST"></div></div>
          <div class="field"><label>What they get when they comment <span class="muted">(optional)</span></label><input data-b="resource" value="${esc(c.resource)}" placeholder="my budget sheet"></div>
          <div class="field"><label>Style</label><div class="seg" id="cSty"><button data-sty="refs" class="${c.style !== 'brand' ? 'on' : ''}">Like the references</button><button data-sty="brand" class="${c.style === 'brand' ? 'on' : ''}">My brand</button></div></div>
        </section>
        <section class="card car-box"><h3><span class="n">2</span>Ask Claude</h3>
          <pre class="car-msg" id="cMsg"></pre>
          <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn p sm" id="cCopy"><i class="fa-regular fa-copy"></i>Copy message</button><a class="btn sm" href="https://claude.ai/projects" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i>Open Claude</a></div>
          <p class="small muted" style="margin:0">Open a new chat in your Carousel Generator project for each carousel, and paste this message.</p>
        </section>
        <section class="card car-box"><h3><span class="n">3</span>Paste the reply</h3>
          <textarea class="in" id="cPaste" placeholder="SLIDE 1&#10;Title: …&#10;Highlight: …&#10;&#10;SLIDE 2&#10;Title: …&#10;Body: …"></textarea>
          <div class="row" style="gap:8px"><button class="btn sm p" id="cFill"><i class="fa-solid fa-paste"></i>Fill the slides</button><span class="small muted grow">Replaces the slides below</span></div>
        </section>
        <section class="card car-box"><h3><span class="n">4</span>Look</h3>
          <div class="car-looks">${Object.entries(LOOKS).map(([k, v]) => `<button class="car-lk${c.look === k ? ' on' : ''}" data-lk="${k}" style="--bg:${v.bg};--fg:${v.fg}"><span class="${v.ruled ? 'ruled' : ''}">Aa</span>${v.label}</button>`).join('')}</div>
          <div class="field"><label>Highlighter</label><div class="sw">${ACCENTS.map(a => `<button style="background:${a}" data-ac="${a}" class="${c.accent === a ? 'on' : ''}" aria-label="Highlighter ${a}"></button>`).join('')}</div></div>
          <div class="field"><label>Handle</label><input data-b="handle" value="${esc(c.handle || HANDLE)}"></div>
        </section>
      </div>
      <div class="car-r" id="cSlides"></div>
    </div>`;

  const msg = () => { $('#cMsg').textContent = topicMessage(c); };
  const sub = () => { const bad = c.slides.reduce((n, _, i) => n + checks(c, i).out.filter(x => !x[0]).length, 0); $('#cSub').textContent = c.slides.length ? `${c.slides.length} slides · 1080×1350${bad ? ` · ${bad} thing${bad > 1 ? 's' : ''} to fix` : ' · ready to post'}` : 'Fill in the brief, ask Claude, then paste the reply'; };
  const drawOne = i => { const cv = $(`canvas[data-sl="${i}"]`); if (cv) renderTo(cv, c, i, .5); const ck = $(`[data-ck="${i}"]`); if (ck) ck.innerHTML = chk(i); sub(); };
  const chk = i => checks(c, i).out.map(([ok, t]) => `<span class="car-k${ok ? '' : ' bad'}">${ok ? '<i class="fa-solid fa-check"></i>' : '<i class="fa-solid fa-circle-exclamation"></i>'}${esc(t)}</span>`).join('');
  const KL = { hook: 'Hook', point: 'Slide', cta: 'Comment slide' };
  function slides() {
    const host = $('#cSlides');
    if (!c.slides.length) { host.innerHTML = `<div class="car-none"><canvas id="cDemo"></canvas><div><b>No slides yet</b><p class="t2">Paste Claude's reply on the left, or write them yourself.</p><button class="btn" id="cBlank"><i class="fa-solid fa-plus"></i>Start ${c.count || 7} empty slides</button></div></div>`;
      const demo = { ...c, slides: [{ title: c.topic || 'Your hook goes here', hl: (c.topic || 'hook').split(/\s+/).slice(-1)[0], body: '' }, { title: '' }] }; renderTo($('#cDemo'), demo, 0, .3);
      $('#cBlank').onclick = () => { const n = Math.max(3, Math.min(10, +c.count || 7)); c.slides = Array.from({ length: n }, (_, i) => ({ title: i === 0 ? c.topic : i === n - 1 ? `Comment ${(c.keyword || 'WORD').toUpperCase()} and I'll send you ${c.resource || 'the list'}` : '', body: '', hl: '' })); touchC(); slides(); };
      sub(); return; }
    host.innerHTML = c.slides.map((s, i) => { const k = checks(c, i).kind; return `<article class="car-s${sel === i ? ' on' : ''}" data-i="${i}">
      <canvas data-sl="${i}" aria-label="Slide ${i + 1}"></canvas>
      <div class="car-f">
        <div class="car-fh"><b>${String(i + 1).padStart(2, '0')}</b><span>${KL[k]}</span><span class="grow"></span>
          <button class="btn ghost icon sm" data-mv="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up"><i class="fa-solid fa-arrow-up"></i></button><button class="btn ghost icon sm" data-mv="1" ${i === c.slides.length - 1 ? 'disabled' : ''} aria-label="Move down"><i class="fa-solid fa-arrow-down"></i></button>
          <button class="btn ghost icon sm" data-one="${i}" title="Download this slide" aria-label="Download this slide"><i class="fa-solid fa-download"></i></button><button class="btn ghost icon sm" data-rm aria-label="Remove slide"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="field"><label>Title</label><textarea class="in car-tt" data-f="title" rows="2">${esc(s.title)}</textarea></div>
        ${k !== 'hook' || s.body ? `<div class="field"><label>Body</label><textarea class="in" data-f="body" rows="3">${esc(s.body)}</textarea></div>` : `<button class="quiet car-addb" data-addb>+ Add a small line</button>`}
        ${k !== 'cta' ? `<div class="field"><label>Highlight</label><input data-f="hl" value="${esc(s.hl)}" placeholder="one word from the title"></div>` : ''}
        <div class="car-ks" data-ck="${i}">${chk(i)}</div>
      </div></article>`; }).join('') + `<button class="car-add" id="cAdd"><i class="fa-solid fa-plus"></i>Add a slide</button>`;
    c.slides.forEach((_, i) => renderTo($(`canvas[data-sl="${i}"]`), c, i, .5));
    $('#cAdd').onclick = () => { c.slides.splice(Math.max(1, c.slides.length - 1), 0, { title: '', body: '', hl: '' }); touchC(); slides(); };
    sub();
  }
  msg(); slides();

  main.oninput = e => {
    const t = e.target;
    if (t.dataset.b) { c[t.dataset.b] = t.dataset.b === 'count' ? +t.value : t.value; if (t.dataset.b === 'topic') $('#cT').textContent = t.value || 'New carousel'; touchC(); msg(); if (['keyword', 'handle'].includes(t.dataset.b)) c.slides.forEach((_, i) => drawOne(i)); return; }
    const art = t.closest('.car-s'); if (art && t.dataset.f) { const i = +art.dataset.i; c.slides[i][t.dataset.f] = t.value; touchC(); drawOne(i); }
  };
  main.onclick = async e => {
    let b;
    const art = e.target.closest('.car-s'); if (art && sel !== +art.dataset.i) { sel = +art.dataset.i; $$('.car-s', main).forEach(a => a.classList.toggle('on', +a.dataset.i === sel)); }
    if ((b = e.target.closest('[data-sty]'))) { c.style = b.dataset.sty; $$('[data-sty]').forEach(x => x.classList.toggle('on', x === b)); touchC(); msg(); }
    else if ((b = e.target.closest('[data-lk]'))) { c.look = b.dataset.lk; $$('[data-lk]').forEach(x => x.classList.toggle('on', x === b)); touchC(); c.slides.forEach((_, i) => drawOne(i)); }
    else if ((b = e.target.closest('[data-ac]'))) { c.accent = b.dataset.ac; $$('[data-ac]').forEach(x => x.classList.toggle('on', x === b)); touchC(); c.slides.forEach((_, i) => drawOne(i)); }
    else if ((b = e.target.closest('#cCopy'))) { try { await navigator.clipboard.writeText(topicMessage(c)); toast('Message copied'); } catch (_) { toast("Couldn't copy"); } }
    else if ((b = e.target.closest('#cFill'))) {
      const got = parseSlides($('#cPaste').value);
      if (!got.length) return toast('Couldn\'t find slides. Ask Claude to reply in the SLIDE 1 / Title: / Body: format', 4200);
      if (c.slides.some(s => s.title || s.body) && !(await confirmBox('Replace the current slides?', 'Replace'))) return;
      c.slides = got; if (!c.keyword) { const m = got[got.length - 1].title.match(/comment\s+["“]?([A-Za-z0-9]{2,})/i); if (m) { c.keyword = m[1].toUpperCase(); $('[data-b=keyword]').value = c.keyword; msg(); } }
      $('#cPaste').value = ''; touchC(); slides(); toast(`${got.length} slides filled`);
    }
    else if (art && (b = e.target.closest('[data-mv]'))) { const i = +art.dataset.i, j = i + +b.dataset.mv; [c.slides[i], c.slides[j]] = [c.slides[j], c.slides[i]]; sel = j; touchC(); slides(); }
    else if (art && e.target.closest('[data-rm]')) { c.slides.splice(+art.dataset.i, 1); touchC(); slides(); }
    else if (art && e.target.closest('[data-addb]')) { c.slides[+art.dataset.i].body = ' '; slides(); const ta = $(`.car-s[data-i="${art.dataset.i}"] [data-f=body]`); ta.value = ''; c.slides[+art.dataset.i].body = ''; ta.focus(); }
    else if ((b = e.target.closest('[data-one]'))) { const i = +b.dataset.one; const cv = document.createElement('canvas'); renderTo(cv, c, i, 1); cv.toBlob(bl => download(bl, `${slug(c.topic || 'carousel')}-${String(i + 1).padStart(2, '0')}.png`), 'image/png'); }
    else if (e.target.closest('#cDl')) {
      if (!c.slides.length) return toast('No slides yet');
      const name = slug(c.topic || 'carousel'); toast(`Saving ${c.slides.length} slides…`);
      for (let i = 0; i < c.slides.length; i++) { const cv = document.createElement('canvas'); renderTo(cv, c, i, 1); const bl = await new Promise(r => cv.toBlob(r, 'image/png')); download(bl, `${name}-${String(i + 1).padStart(2, '0')}.png`); await new Promise(r => setTimeout(r, 350)); }
    }
    else if (e.target.closest('#cBoard')) { const np = newProject({ title: c.topic || 'Carousel', platform: 'instagram', form: 'carousel', carouselId: c.id, hook: (c.slides[0] || {}).title || '' }); c.projectId = np.id; touchC(); toast('Added to the storyboard'); editor(main, c); }
    else if (e.target.closest('#cDel')) { if (await confirmBox(`Delete "${c.topic || 'this carousel'}"?`)) { S.studio.carousels = list().filter(x => x !== c); save(); location.hash = '#/carousel'; } }
  };
  return () => { main.onclick = null; main.oninput = null; };
}
