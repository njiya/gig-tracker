// Drawing one frame of an edit (shared by the live preview and the export), and the MP4 export.
// Export runs on WebCodecs through Mediabunny, the same engine Remotion's in-browser renderer uses.
import { mediaBlob } from './db.js';

export const MB_URL = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/+esm';
/** The fonts of the brand guide, by what they are for. own: licensed, so only there when it is installed on this device or added as a file.
 *  pick: the suggested set. fit: goes well with the brand colours */
export const BRAND_FONTS = [
  { f: 'Instrument Serif', use: 'Title', note: 'Elegant thin serif, closest to the "Awesome Serif" in your bootzy reference.', fit: 1, pick: 1 },
  { f: 'Bootzy TM', use: 'Title', note: 'Bold, tight and punchy. The "bootzy TM" title from your reference.', fit: 1, own: 1 },
  { f: 'Bricolage Grotesque', use: 'Title', note: 'Chunky modern sans with character. Works big and small.' },
  { f: 'Blurry', use: 'Title', note: 'Rounded, bubbly bold. Friendly and playful.', own: 1 },
  { f: 'Homemade Apple', use: 'Accent', note: 'Messy handwriting, like a note to yourself.', fit: 1, pick: 1 },
  { f: 'Pinyon Script', use: 'Accent', note: 'Formal calligraphy. Pretty, but hard to read when small.' },
  { f: 'Instrument Serif Italic', use: 'Accent', note: 'Soft italic. A calmer accent than handwriting.' },
  { f: 'Instrument Sans', use: 'Caption', note: 'Clean and very readable. Best for small captions.', fit: 1, pick: 1 },
  { f: 'DM Mono', use: 'Caption', note: 'Typewriter feel. Great for timestamps only.' },
  { f: 'Pixelify Sans', use: 'Fun', note: 'Pixel game style. For a nostalgic or techy series.' },
  { f: 'VT323', use: 'Fun', note: 'Old computer terminal. Fun for one-off jokes.' },
];
export const FONTS = BRAND_FONTS.filter(x => !x.own).map(x => x.f);
/** Your own fonts from the Assets folder (filled by assets.js) */
export const FONT_EXTRA = [];
/** More free fonts, for posts, thumbnails and videos (loaded from Google Fonts in index.html) */
export const FONT_MORE = ['Inter', 'Inter Tight', 'League Spartan'];
export const COLORS = ['#FFFFFF', '#F6FFAD', '#FFF3C4', '#C4DAFF', '#FFDDDD', '#2E3440'];
export const FORMATS = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '16:9': [1920, 1080] };

export const clipLen = c => Math.max(0.05, c.out - c.in);
/** Main track clips laid end to end: [{...clip, start, end}] */
export function layout(doc) {
  let t = 0;
  return doc.clips.map(c => { const s = t; t += clipLen(c); return { ...c, start: s, end: t }; });
}
export function duration(doc) {
  const lay = layout(doc);
  let d = lay.length ? lay[lay.length - 1].end : 0;
  for (const x of doc.texts) d = Math.max(d, x.start + x.dur);
  for (const x of doc.caps) d = Math.max(d, x.start + x.dur);
  for (const x of doc.audio) d = Math.max(d, x.start + clipLen(x));
  for (const x of doc.overlays || []) d = Math.max(d, x.start + clipLen(x));
  return Math.max(d, 0.1);
}
export function fontsReady() {
  return Promise.all([...FONTS, ...FONT_MORE, ...FONT_EXTRA].flatMap(f => [400, 600, 700].map(w => document.fonts.load(`${w} 64px "${f}"`).catch(() => {}))));
}

function cover(ctx, src, sw, sh, W, H, scale = 1, cx = .5, cy = .5) {
  if (!sw || !sh) return;
  const s = Math.max(W / sw, H / sh) * scale;
  const w = sw * s, h = sh * s;
  ctx.drawImage(src, W * cx - w / 2, H * cy - h / 2, w, h);
}
function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = word; } else line = test;
    }
    out.push(line);
  }
  return out;
}
/** style: {font,size,color,y(0-1),bg,weight,align} sizes are for a 1080-wide frame */
export function drawText(ctx, W, H, text, st) {
  if (!text) return;
  const k = W / 1080, size = (st.size || 72) * k, font = st.font || 'Instrument Sans';
  const weight = st.weight || (font === 'Instrument Sans' || font === 'Inter' ? 600 : 400);
  ctx.font = `${weight} ${size}px "${font}"`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = wrap(ctx, text, W * .84);
  const lh = size * (font === 'Homemade Apple' ? 1.5 : font === 'Pinyon Script' ? 1.3 : 1.12);
  let y = H * (st.y ?? .5) - (lines.length - 1) * lh / 2;
  for (const ln of lines) {
    if (st.bg) {
      const w = ctx.measureText(ln).width + size * .6, h = lh + size * .1;
      ctx.fillStyle = st.bg; roundRect(ctx, W / 2 - w / 2, y - h / 2, w, h, size * .22); ctx.fill();
    } else { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = size * .18; ctx.shadowOffsetY = size * .04; }
    ctx.fillStyle = st.color || '#fff'; ctx.fillText(ln, W / 2, y);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    y += lh;
  }
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

/** Brand caption: "09.00 lock in" draws 09.00 big in serif, the words under it. */
export function drawCaption(ctx, W, H, text, cs) {
  let t = String(text || ''); if (!t) return;
  if (cs.case === 'lower') t = t.toLowerCase();
  const m = cs.preset === 'time' && t.match(/^(\d{1,2}[.:]\d{2})\s*(.*)$/s);
  if (m) {
    const dy = (cs.size || 60) * (W / 1080) / H;
    drawText(ctx, W, H, m[1].replace(':', '.'), { font: 'Instrument Serif', size: (cs.size || 60) * 1.7, color: cs.accent || '#F6FFAD', y: cs.y - dy * (m[2] ? .95 : 0) });
    if (m[2]) drawText(ctx, W, H, m[2], { font: cs.font, size: cs.size, color: cs.color, y: cs.y + dy * .85 });
  } else drawText(ctx, W, H, t, { font: cs.font, size: cs.size, color: cs.color, y: cs.y, bg: cs.bg });
}

/**
 * Draw the frame at time t. src(layer, localTime) returns {img, w, h} or null.
 */
export function drawFrame(ctx, doc, t, src, lay = layout(doc)) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const c = lay.find(x => t >= x.start && t < x.end);
  if (c) { const s = src(c, c.in + (t - c.start)); if (s) cover(ctx, s.img, s.w, s.h, W, H, c.scale || 1); }
  for (const o of doc.overlays || []) {
    if (t < o.start || t >= o.start + clipLen(o)) continue;
    const s = src(o, o.in + (t - o.start)); if (!s) continue;
    if (o.full !== false) cover(ctx, s.img, s.w, s.h, W, H, o.scale || 1);
    else { const sc = (o.scale || .5) * W / s.w; const w = s.w * sc, h = s.h * sc; ctx.drawImage(s.img, W * (o.x ?? .5) - w / 2, H * (o.y ?? .3) - h / 2, w, h); }
  }
  for (const x of doc.texts) if (t >= x.start && t < x.start + x.dur) drawText(ctx, W, H, x.text, x.style || {});
  for (const x of doc.caps) if (t >= x.start && t < x.start + x.dur) drawCaption(ctx, W, H, x.text, doc.capStyle);
}

/* ------------------------------- audio mix ------------------------------- */
const audioCache = new Map();
export async function decodeAudio(mid, ac) {
  if (audioCache.has(mid)) return audioCache.get(mid);
  const p = (async () => {
    const b = await mediaBlob(mid); if (!b) return null;
    try { return await ac.decodeAudioData(await b.arrayBuffer()); } catch (e) { return null; } // e.g. a clip with no sound
  })();
  audioCache.set(mid, p); return p;
}
/** Mix the main track sound and the audio track into one AudioBuffer. */
export async function mixAudio(doc, sampleRate = 48000, channels = 2, onlyMain = false) {
  const dur = duration(doc);
  const ac = new OfflineAudioContext(channels, Math.ceil(dur * sampleRate), sampleRate);
  const items = [...layout(doc).filter(c => c.kind !== 'image' && (c.vol ?? 1) > 0).map(c => ({ ...c, at: c.start })),
    ...(onlyMain ? [] : doc.audio.filter(a => (a.vol ?? 1) > 0).map(a => ({ ...a, at: a.start })))];
  for (const it of items) {
    const buf = await decodeAudio(it.mid, ac); if (!buf) continue;
    const s = ac.createBufferSource(); s.buffer = buf;
    const g = ac.createGain(); g.gain.value = it.vol ?? 1;
    s.connect(g).connect(ac.destination);
    const len = Math.min(clipLen(it), buf.duration - it.in); if (len <= 0) continue;
    s.start(it.at, it.in, len);
  }
  return ac.startRendering();
}

/* ------------------------------- export ------------------------------- */
export async function exportVideo(doc, mediaMeta, { onProgress, signal } = {}) {
  const MB = await import(MB_URL);
  await fontsReady();
  const [W, H] = [doc.w, doc.h], fps = doc.fps || 30;
  const dur = duration(doc), N = Math.ceil(dur * fps);
  const vcodec = await MB.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { width: W, height: H });
  if (!vcodec) throw new Error("This browser can't encode video. Try Chrome or Edge on a computer.");
  const mp4 = vcodec === 'avc';
  const acodec = await MB.getFirstEncodableAudioCodec(mp4 ? ['aac', 'opus'] : ['opus', 'vorbis']);
  const output = new MB.Output({ format: mp4 ? new MB.Mp4OutputFormat({ fastStart: 'in-memory' }) : new MB.WebMOutputFormat(), target: new MB.BufferTarget() });
  const canvas = new OffscreenCanvas(W, H); const ctx = canvas.getContext('2d');
  const vsrc = new MB.CanvasSource(canvas, { codec: vcodec, bitrate: MB.QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(vsrc, { frameRate: fps });
  let asrc = null;
  if (acodec) { asrc = new MB.AudioBufferSource({ codec: acodec, bitrate: MB.QUALITY_HIGH }); output.addAudioTrack(asrc); }
  await output.start();

  // one decoder per layer (main clips and overlays), each walking its own timestamps in order
  const lay = layout(doc);
  const layers = [...lay.map(c => ({ c, a: c.start, b: c.end })), ...(doc.overlays || []).map(o => ({ c: o, a: o.start, b: o.start + clipLen(o), alpha: true }))];
  const inputs = new Map(), images = new Map();
  const live = new Map(); // layer clip id -> {it, last}
  const metaOf = id => mediaMeta.find(m => m.id === id) || {};
  async function sinkFor(mid, alpha) {
    const key = mid + (alpha ? ':a' : '');
    if (!inputs.has(key)) {
      const blob = await mediaBlob(mid);
      const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS });
      const vt = await input.getPrimaryVideoTrack();
      const scale = vt ? Math.max(W / vt.displayWidth, H / vt.displayHeight) : 1;
      inputs.set(key, vt ? new MB.CanvasSink(vt, { width: Math.min(vt.displayWidth, Math.ceil(vt.displayWidth * scale)), poolSize: 2, alpha: !!alpha }) : null);
    }
    return inputs.get(key);
  }
  async function imageFor(mid) {
    if (!images.has(mid)) { const b = await mediaBlob(mid); images.set(mid, await createImageBitmap(b)); }
    return images.get(mid);
  }
  const frames = new Map(); // clip id -> {img,w,h} for the current frame
  const src = (c) => frames.get(c.id) || null;

  for (let f = 0; f < N; f++) {
    if (signal && signal.aborted) { await output.cancel(); throw new DOMException('Stopped', 'AbortError'); }
    const t = f / fps;
    frames.clear();
    for (const L of layers) {
      if (t < L.a || t >= L.b) { if (live.has(L.c.id)) { live.get(L.c.id).it.return(); live.delete(L.c.id); } continue; }
      const m = metaOf(L.c.mid);
      if (m.kind === 'image') { const bmp = await imageFor(L.c.mid); frames.set(L.c.id, { img: bmp, w: bmp.width, h: bmp.height }); continue; }
      let st = live.get(L.c.id);
      if (!st) {
        const sink = await sinkFor(L.c.mid, L.alpha); if (!sink) continue;
        const f0 = f, cnt = Math.ceil((L.b - t) * fps) + 1, cin = L.c.in, a = L.a;
        const ts = (function* () { for (let i = 0; i < cnt; i++) yield Math.max(0, cin + ((f0 + i) / fps - a)); })();
        st = { it: sink.canvasesAtTimestamps(ts) }; live.set(L.c.id, st);
      }
      const r = await st.it.next();
      if (!r.done && r.value) { st.last = r.value.canvas; }
      if (st.last) frames.set(L.c.id, { img: st.last, w: st.last.width, h: st.last.height });
    }
    drawFrame(ctx, doc, t, src, lay);
    await vsrc.add(t, 1 / fps);
    if (onProgress && f % 5 === 0) onProgress(.9 * f / N, `Frame ${f} of ${N}`);
  }
  for (const st of live.values()) st.it.return();
  vsrc.close();
  if (asrc) {
    onProgress && onProgress(.92, 'Mixing sound');
    const buf = await mixAudio(doc, 48000, 2);
    await asrc.add(buf); asrc.close();
  }
  onProgress && onProgress(.97, 'Finishing');
  await output.finalize();
  return { blob: new Blob([output.target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' }), ext: mp4 ? 'mp4' : 'webm', vcodec, acodec };
}
