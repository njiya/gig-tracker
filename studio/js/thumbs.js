// Cover and thumbnail maker in the brand style.
import { $, $$, esc, toast, download, slug } from './ui.js';
import { mediaList, mediaURL } from './db.js';
import { S, save, touch } from './store.js';
import { fontsReady, FONTS, FONT_MORE, FONT_EXTRA } from './render.js';
import { loadFonts, assetIndex, assetBlob } from './assets.js';
import { fontPick } from './fontpick.js';
import { importFiles, pickFiles } from './media.js';

const SIZES = { reel: ['Reel cover 9:16', 1080, 1920], post: ['Feed 4:5', 1080, 1350], yt: ['YouTube 16:9', 1280, 720] };
const TEMPLATES = { episode: 'Episode', hook: 'Hook', clean: 'Clean', split: 'Split' };
const BG = ['#C4DAFF', '#FFF3C4', '#FFDDDD', '#2E3440', '#FFFFFF'];

export async function thumbsPage(main, pid) {
  const p = pid && S.projects.find(x => x.id === pid);
  const st = Object.assign({ size: 'reel', tpl: 'episode', title: p ? p.title.replace(/^EP\s*\d+\s*·\s*/i, '') : 'day in my life', sub: 'jakarta 9–5, and everything after 5',
    ep: (p && (p.title.match(/EP\s*(\d+)/i) || [])[1]) ? 'ep. ' + p.title.match(/EP\s*(\d+)/i)[1].padStart(2, '0') : 'ep. 01', bg: '#C4DAFF', mid: '', at: .3, dim: 25, font: '', el: '', elPos: 'tr', elSize: 30 }, JSON.parse(localStorage.getItem('studio_thumb') || '{}'));
  if (p) { st.title = p.title.replace(/^EP\s*\d+\s*·\s*/i, '') || st.title; }
  let media = (await mediaList()).filter(m => m.kind !== 'audio' && !m.asset);
  await loadFonts().catch(() => {});
  const els = (await assetIndex()).items.filter(i => i.kind === 'element' && !i.video);
  const fontList = [...new Set([...FONTS, ...FONT_MORE, ...FONT_EXTRA])];
  if (st.font && !fontList.includes(st.font)) st.font = '';
  if (st.el && !els.find(i => i.id === st.el)) st.el = '';
  main.innerHTML = `<div class="head"><div>${p ? `<a class="quiet" href="#/v/${p.id}/publish"><i class="fa-solid fa-arrow-left"></i> ${esc(p.title)}</a>` : ''}<h1>Thumbnails</h1><div class="sub">Covers for Reels, TikTok and YouTube in your brand style</div></div>
    <div class="acts"><button class="btn" id="tDl"><i class="fa-solid fa-download"></i>Download PNG</button>${p ? '<button class="btn p" id="tSave"><i class="fa-solid fa-check"></i>Use as cover</button>' : ''}</div></div>
    <div class="th-wrap"><div class="th-stage"><canvas id="tc"></canvas></div>
    <div class="card pad sec" id="tp">
      <div class="field"><label>Size</label><div class="seg">${Object.entries(SIZES).map(([k, v]) => `<button data-size="${k}" class="${st.size === k ? 'on' : ''}">${v[0].split(' ').pop()}</button>`).join('')}</div></div>
      <div class="field"><label>Layout</label><div class="chips">${Object.entries(TEMPLATES).map(([k, v]) => `<button class="chip${st.tpl === k ? ' on' : ''}" data-tpl="${k}">${v}</button>`).join('')}</div></div>
      <div class="field"><label>Title</label><input data-k="title" value="${esc(st.title)}"></div>
      <div class="field"><label>Small line</label><input data-k="sub" value="${esc(st.sub)}"></div>
      <div class="field"><label>Episode</label><input data-k="ep" value="${esc(st.ep)}" placeholder="ep. 02"></div>
      <div class="field"><label>Title font</label><select class="in" data-k="font"><option value="">Layout default</option>${fontList.map(f => `<option${f === st.font ? ' selected' : ''}>${esc(f)}</option>`).join('')}</select></div>
      <div class="field"><label>Background picture</label><div class="row" style="gap:6px"><select class="in" data-k="mid"><option value="">Brand colour</option>${media.map(m => `<option value="${m.id}"${m.id === st.mid ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select><button class="btn icon" id="tImp" title="Add a picture or clip"><i class="fa-solid fa-plus"></i></button></div></div>
      <div class="field" id="atF"><label>Frame from the clip</label><input type="range" min="0" max="100" value="${Math.round(st.at * 100)}" data-k="at"></div>
      <div class="field"><label>Darken the picture</label><input type="range" min="0" max="70" value="${st.dim}" data-k="dim"></div>
      <div class="field"><label>Element</label>${els.length ? `<select class="in" data-k="el"><option value="">None</option>${els.map(i => `<option value="${esc(i.id)}"${i.id === st.el ? ' selected' : ''}>${esc(i.name.replace(/\.[^.]+$/, ''))}</option>`).join('')}</select>
        <div id="elOpt"${st.el ? '' : ' hidden'} class="sec" style="gap:8px;margin-top:4px"><div class="chips" id="elPos">${[['tl', 'Top left'], ['tr', 'Top right'], ['c', 'Middle'], ['bl', 'Bottom left'], ['br', 'Bottom right']].map(([k, l]) => `<button class="chip${st.elPos === k ? ' on' : ''}" data-pos="${k}">${l}</button>`).join('')}</div>
        <input type="range" min="8" max="80" value="${st.elSize}" data-k="elSize" aria-label="Element size"></div>` : `<span class="small muted">Stickers from your <a href="#/assets">assets folder</a> can go here.</span>`}</div>
      <div class="field"><label>Colour</label><div class="sw">${BG.map(c => `<button style="background:${c}" data-bg="${c}" class="${st.bg === c ? 'on' : ''}"></button>`).join('')}</div></div>
    </div></div>`;
  const cv = $('#tc'), ctx = cv.getContext('2d');
  await fontsReady();
  let pic = null, picKey = '', elImg = null, elKey = '';
  async function loadEl() {
    if (st.el === elKey) return; elKey = st.el; elImg = null;
    const it = els.find(i => i.id === st.el); const o = $('#elOpt'); if (o) o.hidden = !it; if (!it) return;
    try { const b = await assetBlob(it); elImg = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = URL.createObjectURL(b); }); } catch (e) { toast(e.message, 4000); }
  }
  async function loadPic() {
    const key = st.mid + ':' + (st.mid ? st.at : '');
    if (key === picKey) return; picKey = key; pic = null;
    const m = media.find(x => x.id === st.mid); $('#atF').hidden = !(m && m.kind === 'video');
    if (!m) return;
    const url = await mediaURL(m.id);
    if (m.kind === 'image') { pic = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; }); }
    else pic = await new Promise(r => { const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = url; v.onloadedmetadata = () => { v.currentTime = Math.max(0, Math.min(v.duration - .05, v.duration * st.at)); }; v.onseeked = () => r(v); v.onerror = () => r(null); });
  }
  async function draw() {
    await loadPic(); await loadEl();
    const TF = d => st.font || d;
    localStorage.setItem('studio_thumb', JSON.stringify({ ...st, title: undefined, ep: undefined }));
    const [, W, H] = SIZES[st.size]; cv.width = W; cv.height = H;
    const k = Math.min(W, H) / 1080;
    const ink = '#2E3440', light = st.bg === '#2E3440';
    ctx.fillStyle = st.bg; ctx.fillRect(0, 0, W, H);
    const split = st.tpl === 'split';
    if (pic) {
      const pw = pic.videoWidth || pic.naturalWidth, ph = pic.videoHeight || pic.naturalHeight;
      const area = split ? { x: 0, y: H * .42, w: W, h: H * .58 } : { x: 0, y: 0, w: W, h: H };
      const s = Math.max(area.w / pw, area.h / ph); ctx.save(); ctx.beginPath(); ctx.rect(area.x, area.y, area.w, area.h); ctx.clip();
      ctx.drawImage(pic, area.x + area.w / 2 - pw * s / 2, area.y + area.h / 2 - ph * s / 2, pw * s, ph * s); ctx.restore();
      if (st.dim && !split) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(0,0,0,${st.dim / 100})`); g.addColorStop(.55, `rgba(0,0,0,${st.dim / 250})`); g.addColorStop(1, `rgba(0,0,0,${st.dim / 100})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    }
    const onPic = pic && !split;
    const main = onPic || light ? '#FFFFFF' : ink;
    const T = (text, font, size, color, x, y, align = 'center', maxW = W * .84, lh = 1) => {
      ctx.font = `${font.includes('Sans') ? 600 : 400} ${size}px "${font}"`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
      if (onPic) { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = size * .15; }
      const words = String(text).split(/\s+/); const lines = []; let line = '';
      for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
      lines.push(line); lines.forEach((l, i) => ctx.fillText(l, x, y + i * size * lh)); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
      return lines.length * size * lh;
    };
    const pill = (text, x, y, size, bg, fg) => { ctx.font = `600 ${size}px "Instrument Sans"`; const w = ctx.measureText(text).width + size * 1.1, h = size * 1.7; ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + size * .04); ctx.textBaseline = 'alphabetic'; };
    const portrait = H > W;
    if (st.tpl === 'episode') {
      const y0 = portrait ? H * .3 : H * .36;
      if (st.ep) pill(st.ep, W / 2, y0 - 150 * k, 34 * k, '#FFF3C4', ink);
      const h = T(st.title, TF('Instrument Serif'), (portrait ? 150 : 120) * k, main, W / 2, y0 + 40 * k, 'center', W * .82, .92);
      if (st.sub) T(st.sub, 'Homemade Apple', 38 * k, onPic ? '#F6FFAD' : main, W / 2, y0 + h + 50 * k, 'center', W * .8, 1.6);
    } else if (st.tpl === 'hook') {
      ctx.font = `${st.font ? 400 : 700} ${(portrait ? 112 : 96) * k}px "${TF('Instrument Sans')}"`;
      const size = (portrait ? 112 : 96) * k, words = st.title.split(/\s+/), lines = []; let line = '';
      for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > W * .8 && line) { lines.push(line); line = w; } else line = t; } lines.push(line);
      let y = (portrait ? H * .34 : H * .32) - (lines.length - 1) * size * .55;
      for (const l of lines) { const w = ctx.measureText(l).width + size * .5; ctx.fillStyle = '#FFF3C4'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, y - size * .82, w, size * 1.1, size * .16); ctx.fill(); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.fillText(l, W / 2, y); y += size * 1.2; }
      if (st.sub) T(st.sub, 'Instrument Sans', 42 * k, main, W / 2, y + 40 * k);
      if (st.ep) T(st.ep, 'Homemade Apple', 34 * k, onPic ? '#FFDDDD' : main, W / 2, H - (portrait ? 220 : 70) * k);
    } else if (st.tpl === 'clean') {
      const x = 80 * k, yb = H - (portrait ? 300 : 90) * k;
      if (st.ep) T(st.ep, 'Homemade Apple', 36 * k, onPic ? '#F6FFAD' : main, x, yb - (portrait ? 260 : 190) * k, 'left');
      T(st.title, TF('Instrument Serif'), (portrait ? 120 : 96) * k, main, x, yb - (portrait ? 150 : 90) * k, 'left', W * .8, .95);
      if (st.sub) T(st.sub, 'Instrument Sans', 36 * k, main, x, yb + 40 * k, 'left');
    } else { // split
      const top = H * .42;
      if (st.ep) pill(st.ep, W / 2, top * .24, 30 * k, light ? '#FFF3C4' : '#FFFFFF', ink);
      T(st.title, TF('Instrument Serif'), (portrait ? 120 : 80) * k, light ? '#fff' : ink, W / 2, top * .55, 'center', W * .84, .95);
      if (st.sub) T(st.sub, 'Homemade Apple', 30 * k, light ? '#F6FFAD' : ink, W / 2, top * .86, 'center', W * .8);
    }
    if (elImg) {
      const iw = elImg.naturalWidth || 512, ih = elImg.naturalHeight || 512, w = Math.min(W, H) * st.elSize / 100, h = w * ih / iw, m = 48 * k;
      const x = { tl: m, bl: m, tr: W - w - m, br: W - w - m, c: (W - w) / 2 }[st.elPos], y = { tl: m, tr: m, bl: H - h - m, br: H - h - m, c: (H - h) / 2 }[st.elPos];
      ctx.drawImage(elImg, x, y, w, h);
    }
  }
  await draw();
  const tp = $('#tp'), tf = fontPick($('[data-k=font]', tp), { words: () => st.title, base: () => st.tpl === 'hook' ? 'Instrument Sans' : 'Instrument Serif' });
  tp.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; st[k] = k === 'at' ? +e.target.value / 100 : k === 'dim' || k === 'elSize' ? +e.target.value : e.target.value; draw(); });
  tp.addEventListener('change', e => { const k = e.target.dataset.k; if (k === 'mid' || k === 'font' || k === 'el') { st[k] = e.target.value; draw(); } });
  tp.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.size) { st.size = b.dataset.size; $$('[data-size]', tp).forEach(x => x.classList.toggle('on', x === b)); }
    else if (b.dataset.tpl) { st.tpl = b.dataset.tpl; $$('[data-tpl]', tp).forEach(x => x.classList.toggle('on', x === b)); tf.show(); }
    else if (b.dataset.pos) { st.elPos = b.dataset.pos; $$('[data-pos]', tp).forEach(x => x.classList.toggle('on', x === b)); }
    else if (b.dataset.bg) { st.bg = b.dataset.bg; $$('[data-bg]', tp).forEach(x => x.classList.toggle('on', x === b)); }
    else return; draw();
  });
  $('#tImp').onclick = async () => { const added = await importFiles(await pickFiles('image/*,video/*')); if (!added.length) return; media = (await mediaList()).filter(m => m.kind !== 'audio'); st.mid = added[0].id; const sel = $('[data-k=mid]', tp); sel.innerHTML = `<option value="">Brand colour</option>` + media.map(m => `<option value="${m.id}"${m.id === st.mid ? ' selected' : ''}>${esc(m.name)}</option>`).join(''); draw(); };
  $('#tDl').onclick = () => cv.toBlob(b => download(b, `${slug(st.title)}-${st.size}.png`), 'image/png');
  const sv = $('#tSave'); if (sv) sv.onclick = () => {
    const c = document.createElement('canvas'); const s = 240 / cv.width; c.width = 240; c.height = Math.round(cv.height * s);
    c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
    p.cover = c.toDataURL('image/jpeg', .7); touch(p); save(); toast('Cover saved to the video');
  };
}
