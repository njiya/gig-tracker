// A font list that shows every font in its own lettering. It sits on top of a normal <select>, which keeps the value and
// sends the change event, so a page only has to call fontPick on it and `select.show()` after changing it from code.
import { $, $$, esc, clamp } from './ui.js';
import { BRAND_FONTS, FONTS, FONT_MORE, FONT_EXTRA } from './render.js';

/** Every font that can be used on this device, in the groups of the brand guide */
const groups = () => { const brand = BRAND_FONTS.filter(x => !x.own || FONT_EXTRA.includes(x.f)), of = u => brand.filter(x => x.use === u).map(x => x.f);
  return [['For titles', of('Title')], ['For accents', of('Accent')], ['For captions', of('Caption')], ['For fun', of('Fun')], ['More fonts', FONT_MORE], ['Your fonts', FONT_EXTRA.filter(f => !FONT_MORE.includes(f) && !BRAND_FONTS.some(x => x.f === f))]]; };
export const canUse = f => FONTS.includes(f) || FONT_MORE.includes(f) || FONT_EXTRA.includes(f);
/** The options of a font list. first: the words for "no choice". cur: the font chosen now, kept in the list when this device doesn't have it */
export const fontOptions = (first, cur) => { const opt = f => `<option${f === cur ? ' selected' : ''}>${esc(f)}</option>`, g = groups(); if (cur && !canUse(cur)) g[5][1].push(cur);
  return (first ? `<option value="">${first}</option>` : '') + g.filter(x => x[1].length).map(([l, a]) => `<optgroup label="${l}">${a.map(opt).join('')}</optgroup>`).join(''); };

let shut = null; // closes the list that is open now
const face = f => f ? ` style="font-family:'${esc(f.replace(/['\\]/g, ''))}',var(--sans)"` : '';

/** words: the text to show in each font. base: the font behind the first choice ("Template font"), when it has one */
export function fontPick(sel, { words = () => '', base = () => '' } = {}) {
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'in fpk'; btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
  const what = sel.getAttribute('aria-label') || sel.closest('.field')?.querySelector('label')?.textContent || 'Font', real = o => o.value || base();
  sel.show = () => { const o = sel.selectedOptions[0], n = o ? o.textContent : ''; btn.innerHTML = `<span${o ? face(real(o)) : ''}>${esc(n)}</span><i class="fa-solid fa-chevron-down"></i>`; btn.setAttribute('aria-label', `${what}: ${n}`); };
  sel.hidden = true; sel.after(btn); sel.show();

  const open = () => {
    if (shut) shut();
    const all = $$('option', sel), text = words().replace(/\s+/g, ' ').trim().slice(0, 60); let on = Math.max(0, sel.selectedIndex), typed = '', typedAt = 0;
    const row = o => { const i = all.indexOf(o), f = real(o), n = o.textContent; return `<div role="option" id="fpk${i}" data-i="${i}" aria-label="${esc(n)}" aria-selected="${o.selected}"><span${face(f)}>${esc(text || f || n)}</span><small>${esc(n)}${!o.value && f ? ` · ${esc(f)}` : ''}</small><i class="fa-solid fa-check"></i></div>`; };
    const box = document.createElement('div'); box.className = 'fpk-l'; box.tabIndex = -1; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', what);
    box.innerHTML = [...sel.children].map(c => c.tagName === 'OPTGROUP' ? `<div role="group" aria-label="${esc(c.label)}"><b aria-hidden="true">${esc(c.label)}</b>${[...c.children].map(row).join('')}</div>` : row(c)).join('');
    document.body.append(box); btn.setAttribute('aria-expanded', 'true');
    // Under the button, or above it when there is more room there
    const r = btn.getBoundingClientRect(), low = innerHeight - r.bottom - 14, high = r.top - 14, up = low < Math.min(box.scrollHeight, 300) && high > low, w = Math.max(r.width, Math.min(280, innerWidth - 24));
    box.style.cssText = `width:${w}px;left:${clamp(r.left, 12, Math.max(12, innerWidth - w - 12))}px;max-height:${Math.min(up ? high : low, 500)}px;${up ? `bottom:${innerHeight - r.top + 6}px` : `top:${r.bottom + 6}px`}`;
    const go = (i, scroll = true) => { on = clamp(i, 0, all.length - 1); $$('[data-i]', box).forEach(q => q.classList.toggle('on', +q.dataset.i === on)); box.setAttribute('aria-activedescendant', 'fpk' + on); if (scroll) $('#fpk' + on, box).scrollIntoView({ block: 'nearest' }); };
    const off = e => { if (!box.contains(e.target) && !btn.contains(e.target)) shut(); }, moved = e => { if (e.target !== box && Math.abs(btn.getBoundingClientRect().top - r.top) > 8) shut(); }, gone = () => shut();
    shut = () => { shut = null; box.remove(); btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', off, true); document.removeEventListener('scroll', moved, true); removeEventListener('resize', gone); removeEventListener('hashchange', gone); };
    const take = i => { const v = all[i].value, same = v === sel.value; shut(); btn.focus({ preventScroll: true }); if (same) return; sel.value = v; sel.show(); sel.dispatchEvent(new Event('change', { bubbles: true })); };
    box.onclick = e => { const o = e.target.closest('[data-i]'); if (o) take(+o.dataset.i); };
    box.onpointermove = e => { const o = e.target.closest('[data-i]'); if (o && +o.dataset.i !== on) go(+o.dataset.i, false); };
    box.onkeydown = e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; e.stopPropagation();
      const to = { ArrowDown: on + 1, ArrowUp: on - 1, PageDown: on + 5, PageUp: on - 5, Home: 0, End: all.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); go(to); } else if (e.key === 'Enter' || (e.key === ' ' && !typed)) { e.preventDefault(); take(on); }
      else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); shut(); btn.focus({ preventScroll: true }); }
      else if (e.key.length === 1) { e.preventDefault(); const n = Date.now(); typed = (n - typedAt < 800 ? typed : '') + e.key.toLowerCase(); typedAt = n; const i = all.findIndex(o => o.textContent.toLowerCase().startsWith(typed)); if (i >= 0) go(i); }
      if (Date.now() - typedAt > 800) typed = '';
    };
    go(on); box.focus({ preventScroll: true });
    document.addEventListener('pointerdown', off, true); document.addEventListener('scroll', moved, true); addEventListener('resize', gone); addEventListener('hashchange', gone);
  };
  btn.onclick = () => btn.getAttribute('aria-expanded') === 'true' ? shut() : open();
  btn.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); open(); } };
  return sel;
}
