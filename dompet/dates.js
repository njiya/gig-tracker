/* The date picker: a tear-off calendar page under a stall awning, in place of the browser's own.
   Dates.field(id, value, {month, due, next, label}) gives a hidden input with that id plus the button that opens it.
   Values stay YYYY-MM-DD, or YYYY-MM with month:true. Picking one fires an input event on the hidden input. */
window.Dates = (() => {
  const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const DAY = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
  const plus = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const plusMonth = (s, n) => { const d = parse(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
  const today = () => iso(new Date());
  const text = (v, month) => { if (!v) return 'Pick a date'; const d = parse(v); return month ? `${MON[d.getMonth()]} ${d.getFullYear()}` : `${DAY[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
  const full = v => { const d = parse(v); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
  const svg = p => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICON = {cal:svg('<rect width="18" height="17" x="3" y="4" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>'), left:svg('<path d="m15 18-6-6 6-6"/>'), right:svg('<path d="m9 18 6-6-6-6"/>'), down:svg('<path d="m6 9 6 6 6-6"/>')};
  let pop = null, btn = null, input = null, at = '', months = false, monthOnly = false;

  function field(id, value, o = {}){
    return `<input type="hidden" id="${id}" value="${value || ''}"><button type="button" class="dfield" data-df="${id}"${o.month ? ' data-month="1"' : ''}${o.due ? ` data-due="${o.due}"` : ''}${o.next ? ' data-next="1"' : ''} aria-haspopup="dialog" aria-expanded="false" aria-label="${o.label || 'Date'}, ${text(value, o.month)}"><span>${text(value, o.month)}</span>${ICON.cal}</button>`;
  }
  function open(b){
    close();
    btn = b; input = document.getElementById(b.dataset.df); monthOnly = months = !!b.dataset.month;
    at = input.value ? (monthOnly ? input.value + '-01' : input.value) : today();
    pop = document.createElement('div');
    pop.className = 'dpop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', monthOnly ? 'Pick a month' : 'Pick a date');
    document.body.append(pop); btn.setAttribute('aria-expanded', 'true');
    draw(); place(); focusAt();
  }
  function close(back){
    if (!pop) return;
    pop.remove(); pop = null; btn.setAttribute('aria-expanded', 'false');
    if (back && btn.isConnected) btn.focus();
  }
  function place(){
    const r = btn.closest('.field')?.getBoundingClientRect() || btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vw = document.documentElement.clientWidth, vh = innerHeight;
    const below = r.bottom + 8, above = r.top - h - 8;
    pop.style.left = Math.max(10, Math.min(r.left, vw - w - 10)) + 'px';
    pop.style.top = (below + h <= vh - 10 ? below : above >= 10 ? above : Math.max(10, vh - h - 10)) + 'px';
  }
  const focusAt = () => pop?.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
  function draw(){
    const d = parse(at), y = d.getFullYear(), m = d.getMonth(), now = today(), val = input.value;
    const step = months ? 'year' : 'month';
    let h = `<div class="dawn" aria-hidden="true"></div><div class="dhead"><button type="button" data-dstep="-1" aria-label="Previous ${step}">${ICON.left}</button>${months
      ? `<b class="dttl" aria-live="polite">${y}</b>` : `<button type="button" class="dttl" data-dmonths aria-label="${MON[m]} ${y}, pick another month">${MON[m]} <span>${y}</span>${ICON.down}</button>`}<button type="button" data-dstep="1" aria-label="Next ${step}">${ICON.right}</button></div>`;
    if (months){
      h += '<div class="dmons">' + MON.map((n, i) => { const k = `${y}-${pad(i + 1)}`; return `<button type="button" data-dmon="${k}" tabindex="${i === m ? 0 : -1}" class="${val.slice(0, 7) === k ? 'on' : ''}${now.slice(0, 7) === k ? ' now' : ''}" aria-label="${n} ${y}"${val.slice(0, 7) === k ? ' aria-pressed="true"' : ''}>${n.slice(0, 3)}</button>`; }).join('') + '</div>';
    } else {
      const start = new Date(y, m, 1 - (new Date(y, m, 1).getDay() + 6) % 7), due = btn.dataset.due;
      h += '<div class="dweek" aria-hidden="true">' + ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x => `<span>${x}</span>`).join('') + '</div><div class="ddays">';
      for (let i = 0; i < 42; i++){
        const c = new Date(start); c.setDate(start.getDate() + i); const k = iso(c);
        h += `<button type="button" data-dday="${k}" tabindex="${k === at ? 0 : -1}" class="${c.getMonth() !== m ? 'out' : ''}${k === val ? ' on' : ''}${k === now ? ' now' : ''}${k === due ? ' due' : ''}" aria-label="${DAY[c.getDay()]} ${full(k)}${k === due ? ', due date' : ''}"${k === val ? ' aria-pressed="true"' : ''}${k === now ? ' aria-current="date"' : ''}>${c.getDate()}</button>`;
      }
      const quick = [[now, 'Today'], btn.dataset.next ? [plus(now, 1), 'Tomorrow'] : [plus(now, -1), 'Yesterday']]; if (due && due !== now && due !== plus(now, -1)) quick.push([due, `Due day, ${parse(due).getDate()} ${MON[parse(due).getMonth()].slice(0, 3)}`]);
      h += '</div><div class="dquick">' + quick.map(([k, t]) => `<button type="button" data-dday="${k}" class="${k === val ? 'on' : ''}">${t}</button>`).join('') + '</div>';
    }
    pop.innerHTML = h;
  }
  function pick(v){
    input.value = v; btn.querySelector('span').textContent = text(v, monthOnly);
    btn.setAttribute('aria-label', btn.getAttribute('aria-label').split(',')[0] + ', ' + text(v, monthOnly));
    const el = input; close(true); el.dispatchEvent(new Event('input', {bubbles:true}));
  }
  // Runs before the app's own listeners, so a click or Escape closes the calendar and leaves the form behind it open.
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-df]');
    if (b){ e.preventDefault(); e.stopPropagation(); pop && btn === b ? close(true) : open(b); return; }
    if (!pop) return;
    if (!pop.contains(e.target)){ if (e.target.id === 'back' || e.target.classList.contains('veil')) e.stopPropagation(); close(); return; }
    e.stopPropagation();
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.dday) pick(t.dataset.dday);
    else if (t.dataset.dmon){ if (monthOnly) pick(t.dataset.dmon); else { at = plusMonth(at, +t.dataset.dmon.slice(5) - 1 - parse(at).getMonth()); months = false; draw(); place(); focusAt(); } }
    else if (t.dataset.dstep){ const s = t.dataset.dstep; at = plusMonth(at, s * (months ? 12 : 1)); draw(); pop.querySelector(`[data-dstep="${s}"]`).focus(); }
    else if ('dmonths' in t.dataset){ months = true; draw(); place(); focusAt(); }
  }, true);
  document.addEventListener('keydown', e => {
    if (!pop) return;
    if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); close(true); return; }
    if (e.key === 'Tab'){ const f = [...pop.querySelectorAll('button:not([tabindex="-1"])')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); return; }
    if (!pop.contains(document.activeElement)) return;
    const grid = document.activeElement.closest('.ddays,.dmons'); if (!grid){ if (e.key.length === 1) e.stopPropagation(); return; }
    const next = months
      ? {ArrowLeft:() => plusMonth(at, -1), ArrowRight:() => plusMonth(at, 1), ArrowUp:() => plusMonth(at, -3), ArrowDown:() => plusMonth(at, 3), PageUp:() => plusMonth(at, -12), PageDown:() => plusMonth(at, 12)}[e.key]
      : {ArrowLeft:() => plus(at, -1), ArrowRight:() => plus(at, 1), ArrowUp:() => plus(at, -7), ArrowDown:() => plus(at, 7), PageUp:() => plusMonth(at, -1), PageDown:() => plusMonth(at, 1)}[e.key];
    if (next){ e.preventDefault(); at = next(); draw(); focusAt(); }
    if (e.key.length === 1) e.stopPropagation();
  }, true);
  addEventListener('resize', () => close());
  document.addEventListener('scroll', e => { if (pop && !pop.contains(e.target)) place(); }, true);
  return {field, close};
})();
