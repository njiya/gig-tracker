// Small DOM and formatting helpers shared by every Studio page.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';

/** 75.4 -> "01:15.4" ; short=true -> "1:15" */
export function tc(sec, short) {
  sec = Math.max(0, sec || 0);
  const m = Math.floor(sec / 60), s = sec - m * 60;
  if (short) return `${m}:${String(Math.floor(s)).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

let toastT;
export function toast(msg, ms = 2400) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}

/** Open the shared modal. body = html string. Returns the sheet element. */
export function modal({ title, body, foot = '', wide = false, onClose }) {
  const m = $('#modal'), s = m.querySelector('.sheet');
  s.className = 'sheet' + (wide ? ' wide' : '');
  s.innerHTML = `<div class="sh"><h3>${esc(title)}</h3><button class="btn ghost icon sm" data-x aria-label="Close"><i class="fa-solid fa-xmark"></i></button></div>
    <div class="sb">${body}</div>${foot ? `<div class="sf">${foot}</div>` : ''}`;
  m.classList.add('on'); m.setAttribute('aria-hidden', 'false');
  const close = () => { m.classList.remove('on'); m.setAttribute('aria-hidden', 'true'); s.innerHTML = ''; document.removeEventListener('keydown', key); onClose && onClose(); };
  const key = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  m.onclick = e => { if (e.target === m || e.target.closest('[data-x]')) close(); };
  s.close = close;
  const first = s.querySelector('input,textarea,select'); if (first) setTimeout(() => first.focus(), 30);
  return s;
}
export const closeModal = () => { const s = $('#modal .sheet'); if (s && s.close) s.close(); };

export function confirmBox(text, okLabel = 'Delete') {
  return new Promise(res => {
    let done = false;
    const s = modal({ title: text, body: '<p class="t2" style="margin:0">This can\'t be undone.</p>',
      foot: `<button class="btn" data-no>Cancel</button><button class="btn ink" data-ok>${esc(okLabel)}</button>`,
      onClose: () => { if (!done) res(false); } });
    s.querySelector('[data-no]').onclick = () => { done = true; s.close(); res(false); };
    s.querySelector('[data-ok]').onclick = () => { done = true; s.close(); res(true); };
  });
}

export const PLAT = {
  tiktok: { label: 'TikTok', icon: 'fa-brands fa-tiktok', max: 4000 },
  instagram: { label: 'Instagram', icon: 'fa-brands fa-instagram', max: 2200 },
  youtube: { label: 'YouTube', icon: 'fa-brands fa-youtube', max: 5000 },
};
export function platIcon(p) {
  p = (p || '').toLowerCase();
  if (p.includes('&') || p.includes(',')) return 'fa-solid fa-share-nodes';
  if (p.includes('tiktok')) return PLAT.tiktok.icon;
  if (p.includes('insta')) return PLAT.instagram.icon;
  if (p.includes('you')) return PLAT.youtube.icon;
  return 'fa-solid fa-video';
}
export function fmtDate(s, withTime) {
  if (!s) return '';
  const d = new Date(s); if (isNaN(d)) return '';
  const o = { weekday: 'short', day: 'numeric', month: 'short' };
  let out = d.toLocaleDateString('en-GB', o);
  if (withTime && /T\d/.test(s)) out += ', ' + String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
  return out;
}
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/** Read a File/Blob as a data URL */
export const toDataURL = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });

export function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export const slug = s => (s || 'video').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48).replace(/-+$/, '') || 'video';
