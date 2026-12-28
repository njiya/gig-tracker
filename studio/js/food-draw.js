// Draws a food post: place photo, sticker shape, cut-out food and words, on a 1080 x 1440 canvas.
export const W = 1080, H = 1440;
export const INK = '#2E3440';
const SERIF = 'Instrument Serif', SANS = 'Instrument Sans', HAND = 'Homemade Apple';
export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

/** x, y = centre on the post; s = size in pixels (width for words); r = turn in degrees; under = the title goes behind the food */
export const TEMPLATES = [
  { id: 'burst', label: 'Burst', color: '#FFF3C4', words: '#FFFFFF', dim: 25,
    stk: { x: 540, y: 850, s: 980, r: 0 }, food: { x: 540, y: 850, s: 720, r: 0 },
    title: { x: 540, y: 245, s: 940, r: 0, max: 290 }, name: { x: 300, y: 1370, s: 400, r: 0 }, line: { x: 800, y: 1362, s: 400, r: -3 } },
  { id: 'cloud', label: 'Cloud', color: '#C4DAFF', words: '#FFFFFF', dim: 30,
    stk: { x: 540, y: 560, s: 1040, r: 0 }, food: { x: 540, y: 550, s: 700, r: 0 },
    title: { x: 540, y: 1130, s: 960, r: 0, max: 270 }, name: { x: 540, y: 1378, s: 600, r: 0 }, line: { x: 760, y: 130, s: 420, r: -4 } },
  { id: 'picnic', label: 'Picnic', color: '#FFDDDD', words: '#FFFFFF', dim: 25,
    stk: { x: 560, y: 845, s: 920, r: 8 }, food: { x: 560, y: 845, s: 680, r: -4 },
    title: { x: 540, y: 230, s: 940, r: 0, max: 230, bold: 1 }, name: { x: 255, y: 1366, s: 400, r: 0 }, line: { x: 800, y: 1366, s: 400, r: -3 } },
  { id: 'flower', label: 'Flower', color: '#8DB580', words: '#FFF3C4', dim: 30,
    stk: { x: 540, y: 885, s: 960, r: 0 }, food: { x: 540, y: 885, s: 650, r: 0 }, under: 1,
    title: { x: 540, y: 395, s: 1000, r: 0, max: 380 }, name: { x: 540, y: 1392, s: 600, r: 0 }, line: { x: 540, y: 84, s: 500, r: -2 } },
  { id: 'night', label: 'After 5', color: '#2E3440', words: '#FFF3C4', dim: 35,
    stk: { x: 540, y: 600, s: 980, r: 0 }, food: { x: 540, y: 640, s: 640, r: 0 },
    title: { x: 540, y: 1180, s: 960, r: 0, max: 260 }, name: { x: 540, y: 1400, s: 600, r: 0 }, line: { x: 540, y: 90, s: 500, r: -2 } },
  { id: 'side', label: 'Side', color: '#C4DAFF', words: '#FFFFFF', dim: 30,
    stk: { x: 640, y: 740, s: 860, r: 0 }, food: { x: 640, y: 740, s: 640, r: 6 },
    title: { x: 130, y: 720, s: 1240, r: -90, max: 230, one: 1 }, name: { x: 700, y: 1330, s: 600, r: 0 }, line: { x: 740, y: 150, s: 480, r: -3 } },
];
export const tplOf = id => TEMPLATES.find(t => t.id === id) || TEMPLATES[0];

/* ---------------- sticker shapes, drawn in a box from -1 to 1 ---------------- */
const mix = (hex, to, k) => { const a = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), b = [1, 3, 5].map(i => parseInt(to.slice(i, i + 2), 16)); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k))})`; };
const isDark = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return r * .3 + g * .59 + b * .11 < 120; };
/** A closed wavy circle: n bumps, depth d */
function wavy(c, n, d, R = 1) { c.beginPath(); for (let i = 0; i <= 360; i++) { const a = i * Math.PI / 180, r = R * (1 - d + d * Math.cos(a * n)); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }
const SHAPES = {
  burst(c, col) {
    const n = 20, star = (R, r, turn) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n + turn, q = i % 2 ? r : R; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
    star(1, .8, 0); c.fillStyle = col; c.fill(); star(.87, .7, 0); c.strokeStyle = mix(col, isDark(col) ? '#FFFFFF' : INK, .22); c.lineWidth = .008; c.stroke();
  },
  cloud(c, col) {
    const all = () => { c.beginPath(); for (const [x, y, r] of [[-.58, .12, .4], [-.3, -.22, .44], [.16, -.32, .48], [.56, -.04, .42], [.46, .3, .38], [0, .34, .44], [-.38, .34, .36], [0, 0, .5]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } };
    all(); c.fillStyle = col; c.fill();
  },
  picnic(c, col) {
    wavy(c, 24, .035); c.fillStyle = '#FFFFFF'; c.fill(); c.save(); wavy(c, 24, .035, .96); c.clip();
    c.fillStyle = col; c.globalAlpha = .75; const k = .125; for (let i = -8; i < 8; i += 2) { c.fillRect(i * k, -1, k, 2); c.fillRect(-1, i * k, 2, k); } c.restore();
  },
  flower(c, col) {
    const petal = r => { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 - Math.PI / 2; c.save(); c.rotate(a); c.beginPath(); c.ellipse(.6, 0, .4 * r, .25 * r, 0, 0, 7); c.fill(); c.restore(); } };
    c.fillStyle = col; petal(1); c.beginPath(); c.arc(0, 0, .62, 0, 7); c.fill(); c.fillStyle = mix(col, '#FFD873', .55); c.beginPath(); c.arc(0, 0, .5, 0, 7); c.fill();
  },
  night(c, col) {
    c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fillStyle = col; c.fill(); const lit = isDark(col) ? '#FFF3C4' : INK; c.fillStyle = lit;
    c.beginPath(); c.arc(.42, -.7, .13, -1.9, 1.9 + .55); c.arc(.36, -.72, .115, 1.75, -1.35, true); c.closePath(); c.fill();
    for (const [x, y, r] of [[-.5, -.68, .045], [-.12, -.84, .03], [-.78, -.36, .032], [.78, -.3, .04], [-.82, .3, .03], [.8, .36, .028], [-.5, .74, .036], [.48, .74, .03], [.12, -.72, .02]]) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .32 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
  },
  side(c, col) {
    [[1, col], [.86, '#FFFFFF'], [.78, col], [.64, '#FFFFFF'], [.56, col]].forEach(([R, f]) => { wavy(c, 14, .045, R); c.fillStyle = f; c.fill(); });
  },
};

/* ---------------- words ---------------- */
const bal = t => { // two even lines when the title is long
  if (/\n/.test(t)) return t.split('\n').map(x => x.trim()).filter(Boolean);
  const w = t.trim().split(/\s+/); if (t.length < 11 || w.length < 2) return [t.trim()];
  let best = 1, d = 1e9; for (let i = 1; i < w.length; i++) { const k = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (k < d) { d = k; best = i; } }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
};
const meas = canvas(1, 1).getContext('2d');
/** Works out the lines, the font size and the size of the box of a piece of words */
function setWords(kind, st) {
  const t = tplOf(st.tpl), L = st.L[kind], raw = st[kind] || ''; if (!raw.trim()) return null;
  const title = kind === 'title', lines = title ? (t.title.one ? [raw.replace(/\s+/g, ' ').trim().toUpperCase()] : bal(raw.toUpperCase())) : [raw.trim()];
  const font = title ? st.font || (t.title.bold ? SANS : SERIF) : kind === 'line' ? HAND : SANS, wt = title ? (font === SANS ? 700 : 400) : kind === 'line' ? 400 : 600;
  const at = px => `${wt} ${px}px "${font}"`; meas.font = at(100);
  const max = title ? t.title.max * L.s / t.title.s : (kind === 'line' ? 40 : 38) * L.s / t[kind].s, wide = Math.max(...lines.map(l => meas.measureText(l).width));
  const px = Math.min(title && lines.length > 1 ? max * .78 : max, L.s / wide * 100), lh = title ? .9 : 1.5;
  return { lines, font: at(px), px, lh, w: wide * px / 100, h: lines.length * px * lh };
}
function drawWords(c, kind, st) {
  const b = setWords(kind, st); if (!b) return; const L = st.L[kind];
  c.save(); c.translate(L.x, L.y); c.rotate(L.r * Math.PI / 180); c.font = b.font; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = st.words;
  if (!isDark(st.words)) { c.shadowColor = 'rgba(20,22,30,.38)'; c.shadowBlur = Math.max(10, b.px * .1); c.shadowOffsetY = 2; }
  b.lines.forEach((l, i) => c.fillText(l, 0, (i - (b.lines.length - 1) / 2) * b.px * b.lh + b.px * (kind === 'title' ? .34 : .3))); c.restore();
}

/* ---------------- the whole post ---------------- */
/** pic: { bg, cut } canvases; cut is already trimmed around the food */
export function drawPost(c, st, pic) {
  const t = tplOf(st.tpl), L = st.L; c.save(); c.fillStyle = mix(st.color, INK, .35); c.fillRect(0, 0, W, H);
  if (pic.bg) { const k = Math.max(W / pic.bg.width, H / pic.bg.height) * L.bg.s, w = pic.bg.width * k, h = pic.bg.height * k;
    L.bg.x = Math.max(W - w / 2, Math.min(w / 2, L.bg.x)); L.bg.y = Math.max(H - h / 2, Math.min(h / 2, L.bg.y));
    c.imageSmoothingQuality = 'high'; c.drawImage(pic.bg, L.bg.x - w / 2, L.bg.y - h / 2, w, h); }
  c.fillStyle = `rgba(20,22,30,${st.dim / 100})`; c.fillRect(0, 0, W, H);
  c.save(); c.translate(L.stk.x, L.stk.y); c.rotate(L.stk.r * Math.PI / 180); c.scale(L.stk.s / 2, L.stk.s / 2); SHAPES[t.id](c, st.color); c.restore();
  if (t.under) drawWords(c, 'title', st);
  if (pic.cut) { const { w, h } = foodSize(st, pic); c.save(); c.translate(L.food.x, L.food.y); c.rotate(L.food.r * Math.PI / 180);
    c.shadowColor = 'rgba(20,22,30,.32)'; c.shadowBlur = 36; c.shadowOffsetY = 18; c.imageSmoothingQuality = 'high'; c.drawImage(pic.cut, -w / 2, -h / 2, w, h); c.restore(); }
  if (!t.under) drawWords(c, 'title', st);
  drawWords(c, 'name', st); drawWords(c, 'line', st); c.restore();
}
/** The food's longest side is its size */
const foodSize = (st, pic) => { const k = st.L.food.s / Math.max(pic.cut.width, pic.cut.height); return { w: pic.cut.width * k, h: pic.cut.height * k }; };

/** The box of a layer: centre, width, height and turn; null when it isn't on the post */
export function boxOf(kind, st, pic) {
  const L = st.L[kind]; if (kind === 'bg') return { x: W / 2, y: H / 2, w: W, h: H, r: 0 };
  if (kind === 'stk') return { ...L, w: L.s, h: L.s };
  if (kind === 'food') return pic.cut ? { ...L, ...foodSize(st, pic) } : null;
  const b = setWords(kind, st); return b && { ...L, w: b.w + 24, h: b.h + 16 };
}
/** What is under a point, from the top down */
export function hit(x, y, st, pic, touch) {
  const under = tplOf(st.tpl).under;
  for (const k of ['line', 'name', ...(under ? ['food', 'title'] : ['title', 'food']), 'stk']) {
    const b = boxOf(k, st, pic); if (!b) continue;
    const a = -b.r * Math.PI / 180, dx = x - b.x, dy = y - b.y, px = dx * Math.cos(a) - dy * Math.sin(a), py = dx * Math.sin(a) + dy * Math.cos(a), pad = touch && k !== 'stk' && k !== 'food' ? 24 : 0;
    if (Math.abs(px) > b.w / 2 + pad || Math.abs(py) > b.h / 2 + pad) continue;
    if (k === 'stk' && Math.hypot(px, py) > b.w / 2) continue;
    if (k === 'food') { const u = Math.floor((px / b.w + .5) * pic.cut.width), v = Math.floor((py / b.h + .5) * pic.cut.height); if (pic.cut.getContext('2d', { willReadFrequently: true }).getImageData(u, v, 1, 1).data[3] < 20) continue; }
    return k;
  }
  return 'bg';
}

/* ---------------- pictures ---------------- */
/** The food photo with its mask applied, trimmed around the food, with an optional white sticker edge */
export function makeCut(photo, mask, edge) {
  const full = canvas(photo.width, photo.height), x = full.getContext('2d', { willReadFrequently: true });
  x.drawImage(photo, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0);
  const s = Math.min(1, 400 / Math.max(photo.width, photo.height)), sm = canvas(photo.width * s, photo.height * s), q = sm.getContext('2d', { willReadFrequently: true }); q.drawImage(full, 0, 0, sm.width, sm.height);
  const d = q.getImageData(0, 0, sm.width, sm.height).data; let l = sm.width, r = -1, t = sm.height, b = -1;
  for (let j = 0; j < sm.height; j++) for (let i = 0; i < sm.width; i++) if (d[(j * sm.width + i) * 4 + 3] > 24) { if (i < l) l = i; if (i > r) r = i; if (j < t) t = j; if (j > b) b = j; }
  if (r < 0) return null;
  l = Math.max(0, (l - 1) / s); t = Math.max(0, (t - 1) / s); r = Math.min(photo.width, (r + 2) / s); b = Math.min(photo.height, (b + 2) / s);
  const w = r - l, h = b - t, m = edge ? Math.max(w, h) * .022 : 0, out = canvas(w + m * 2, h + m * 2), o = out.getContext('2d', { willReadFrequently: true });
  if (edge) { const shape = canvas(w, h), z = shape.getContext('2d'); z.drawImage(mask, -l, -t); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#fff'; z.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16; o.drawImage(shape, m + Math.cos(a) * m * .92, m + Math.sin(a) * m * .92); } }
  o.drawImage(full, -l + m, -t + m); return out;
}
/** With no place photo, the food photo itself is used, softly blurred */
export function blurred(photo) {
  const a = canvas(54, 72), x = a.getContext('2d'), k = Math.max(54 / photo.width, 72 / photo.height) * 1.2; x.imageSmoothingQuality = 'high'; x.drawImage(photo, 27 - photo.width * k / 2, 36 - photo.height * k / 2, photo.width * k, photo.height * k);
  const b = canvas(540, 720), y = b.getContext('2d'); y.filter = 'blur(14px)'; y.imageSmoothingQuality = 'high'; y.drawImage(a, -30, -40, 600, 800); return b;
}

/* ---------------- the sample shown before there are photos ---------------- */
let sample = null;
export function samplePics() {
  if (sample) return sample;
  const bg = canvas(540, 720), x = bg.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, '#7d8fb3'); g.addColorStop(.55, '#a88f86'); g.addColorStop(1, '#6d5148'); x.fillStyle = g; x.fillRect(0, 0, 540, 720);
  x.filter = 'blur(10px)'; for (const [a, b, r, c] of [[90, 120, 46, '#ffe3a8'], [230, 70, 34, '#ffd28a'], [400, 150, 52, '#ffe9c2'], [480, 300, 30, '#ffc98a'], [60, 330, 28, '#ffdcae'], [330, 260, 24, '#fff0d0']]) { x.globalAlpha = .55; x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } x.globalAlpha = 1; x.fillStyle = '#5b4038'; x.fillRect(-20, 560, 600, 200);
  const cut = canvas(800, 800), c = cut.getContext('2d', { willReadFrequently: true }), disc = (a, b, r, f) => { c.beginPath(); c.arc(a, b, r, 0, 7); c.fillStyle = f; c.fill(); };
  disc(400, 400, 392, '#F4F1EA'); disc(400, 400, 340, '#E6E1D6'); disc(400, 400, 325, '#FBF9F4'); disc(400, 400, 285, '#C98B4E');
  c.save(); c.beginPath(); c.arc(400, 400, 280, 0, 7); c.clip(); c.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const a = i * 2.399, r = 40 + (i * 53) % 210, px = 400 + Math.cos(a) * r, py = 400 + Math.sin(a) * r; for (const [f, w] of [['#B77A33', 21], ['#F2CF83', 16]]) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.arc(px, py, 70 + i % 5 * 14, a, a + 2.2); c.stroke(); } } c.restore();
  disc(300, 330, 98, '#FFFDF6'); disc(296, 334, 48, '#F6A623'); disc(284, 322, 13, '#FFD27A');
  c.save(); c.translate(510, 330); c.rotate(.5); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#6FA35A' : '#83B86B'; c.beginPath(); c.ellipse(i * 22 - 30, i * 14 - 20, 78, 26, i * .5, 0, 7); c.fill(); } c.restore();
  for (const [a, b] of [[430, 520], [490, 480], [350, 500], [560, 440], [400, 590]]) { disc(a, b, 25, '#8E3B26'); disc(a - 5, b - 5, 19, '#B4553A'); }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 60 + (i * 37) % 200; c.fillStyle = '#7DB35E'; c.save(); c.translate(400 + Math.cos(a) * r, 400 + Math.sin(a) * r); c.rotate(a); c.fillRect(-9, -4, 18, 8); c.restore(); }
  return sample = { bg, cut };
}
