/* Hub views: the shell, Home, Tasks, Habits, Focus and Settings. */

/* ---------- icons (Lucide-style line icons) ---------- */
const ICONS = {
  gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M12 8v13M12 8S10.5 3 8 3.5 6.5 8 12 8zm0 0s1.5-5 4-4.5S17.5 8 12 8z"/>',
  home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  tasks:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/>',
  flame:'<path d="M12 21c-4 0-7-2.8-7-6.6 0-3.3 2.4-5.4 3.8-7.8.4 1.6 1.4 2.7 2.4 3.1-.2-2.9 1.1-5.6 3.3-7.2.3 3.4 2.6 5 3.6 7.1.6 1.2.9 2.5.9 3.6 0 4.2-3 7.8-7 7.8z"/>',
  timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4"/>',
  mail:'<rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m3 7 9 6 9-6"/>',
  brief:'<rect x="2.5" y="7" width="19" height="13" rx="2.5"/><path d="M8.5 7V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M2.5 13h19"/>',
  clap:'<path d="M3 10h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m3.5 10-.9-3.4a1 1 0 0 1 .7-1.2l14.5-3.9a1 1 0 0 1 1.2.7l.8 3-16.3 4.8M7.5 4.3l3 4M12.6 3l3 4"/>',
  sprout:'<path d="M7 20h10M12 20v-8M12 12C12 7 9 5 4 5c0 5 3 7 8 7zM12 12c0-4 2.5-6 7-6 0 4-2.5 6-7 6z"/>',
  wallet:'<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/><path d="M3 7h16a2 2 0 0 1 2 2v3h-4a2 2 0 0 0 0 4h4"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  ext:'<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  arrow:'<path d="M7 17 17 7M8 7h9v9"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  cal:'<rect x="3" y="4.5" width="18" height="17" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/>',
  inbox:'<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6z"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  board:'<rect x="3" y="3" width="7.5" height="18" rx="2"/><rect x="13.5" y="3" width="7.5" height="11" rx="2"/>',
  grid:'<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  repeat:'<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  note:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flag:'<path d="M4 22V4M4 4h13l-2.5 4.5L17 13H4"/>',
  play:'<path d="M7 4.5v15l12-7.5z"/>',
  pause:'<rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/>',
  stop:'<rect x="5.5" y="5.5" width="13" height="13" rx="2.5"/>',
  skip:'<path d="m5 4 10 8-10 8zM19 5v14"/>',
  sparkle:'<path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z"/>',
  star:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  chev:'<path d="m9 6 6 6-6 6"/>',
  chevl:'<path d="m15 6-6 6 6 6"/>',
  chevd:'<path d="m6 9 6 6 6-6"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.2 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.8H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1.1z"/>',
  out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  tag:'<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  steps:'<path d="M10 6h10M10 12h10M10 18h10M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>',
  max:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  phone:'<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M11 18h2"/>',
  key:'<rect x="2.5" y="6" width="19" height="12" rx="3"/><path d="M6.5 10h1M10.5 10h1M14.5 10h1M8 14h8"/>',
  down:'<path d="M12 4v12M6 11l6 6 6-6M4 20h16"/>',
  up:'<path d="M12 20V8M6 13l6-6 6 6M4 4h16"/>',
  broom:'<path d="M19 3 11 11M9.5 10.5l4 4M5 21c-1-3 0-6 4.5-10.5l4 4C9 19 6 20 5 21z"/>',
  move:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  coffee:'<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h1.5a2.5 2.5 0 0 1 0 5H17M7 2.5v2.5M11 2.5v2.5"/>'
};
const I = (n, s = 18, w = 1.8) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const ICON = { check: I('check', 13, 3.2), plus: I('plus', 22, 2.2) };

/* ---------- small UI helpers ---------- */
let toastT;
function toast(msg, action){
  const el = $('#toast'); el.textContent = msg; el.classList.toggle('act', !!action);
  if (action){ const b = document.createElement('button'); b.className = 'tact'; b.textContent = action.label; b.onclick = () => { el.classList.remove('show'); clearTimeout(toastT); action.fn(); }; el.appendChild(b); }
  el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), action ? 5000 : 2200);
}
function banner(msg){ const b = $('#banner'); if (b) b.innerHTML = msg ? `<div class="banner">${esc(msg)}</div>` : ''; }
function openSheet(html, kind){ $('#sheet').innerHTML = '<div class="grab"></div>' + html; $('#back').classList.toggle('drawer', kind === 'drawer'); $('#back').classList.toggle('newwin', kind === 'new'); $('#back').classList.add('open'); }
function closeSheet(){ $('#back').classList.remove('open', 'drawer', 'newwin'); $('#sheet').innerHTML = ''; S.edit = null; S.nw = null; }
function confirmSheet(title, text, ok, fn){ S.confirmFn = fn; openSheet(`<div class="shead"><h3>${esc(title)}</h3></div><p class="muted" style="margin:0 2px 8px">${esc(text)}</p><div class="btnrow"><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="confirmOk">${esc(ok)}</button></div>`); }
function greeting(){ const h = new Date().getHours(); return h < 11 ? 'Good morning' : h < 15 ? 'Good afternoon' : h < 19 ? 'Good evening' : 'Good night'; }
function celebrate(_emojis, n = 14){
  const cs = ['var(--acc)', 'var(--acc2)', 'var(--dark)', '#ffd6e7'];
  for (let i = 0; i < n; i++){
    const e = document.createElement('span'); e.className = 'confetti';
    e.style.background = cs[i % cs.length]; e.style.left = (40 + Math.random() * 20) + 'vw'; e.style.top = '45vh';
    e.style.setProperty('--dx', (Math.random() * 300 - 150) + 'px'); e.style.setProperty('--dy', (-120 - Math.random() * 220) + 'px'); e.style.setProperty('--rot', (Math.random() * 360) + 'deg');
    document.body.appendChild(e); setTimeout(() => e.remove(), 1300);
  }
}
const empty = (msg, ic = 'sparkle') => `<div class="empty">${I(ic, 22)}<div>${msg}</div></div>`;
const th = (ic, label, right = '') => `<div class="th">${I(ic, 16)}<span>${label}</span>${right}</div>`;
const arrowTo = (act, extra = '') => `<span class="ar" data-act="${act}" ${extra}>${I('arrow', 14)}</span>`;
function ring(p, sz = 92, w = 10, fg = 'currentColor', bg = 'rgba(0,0,0,.1)'){
  const r = sz / 2 - w / 2 - 1, C = 2 * Math.PI * r;
  return `<svg class="ring" width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}"><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="${bg}" stroke-width="${w}"/>${p > 0.001 ? `<circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="${fg}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(C * Math.max(0, Math.min(1, p))).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${sz / 2} ${sz / 2})"/>` : ''}</svg>`;
}
const listColor = l => l.id === 'inbox' ? 'var(--mut)' : (l.color || 'var(--acc2)');
function listPill(t){
  if (t.list === 'inbox') return '';
  const l = listOf(t.list), c = l.color || '#7c5cff';
  return `<span class="pill" style="color:${c};background:${c}1f">${esc(l.name)}</span>`;
}
const dateLong = d => `${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d.getDay()]}, ${d.getDate()} ${['January','February','March','April','May','June','July','August','September','October','November','December'][d.getMonth()]}`;

/* ---------- task rows ---------- */
function taskMeta(t, opts = {}){
  const m = [], over = isOver(t), subsDone = (t.subs || []).filter(s => s.done).length;
  if (t.due && !opts.noDate) m.push(`<span class="${over ? 'od' : ''}">${over ? 'Overdue · ' : ''}${dayLabel(t.due)}</span>`);
  if (t.repeat) m.push(`<span>${I('repeat', 12)}${esc(repeatLabel(t.repeat))}</span>`);
  if ((t.subs || []).length) m.push(`<span>${I('steps', 12)}${subsDone}/${t.subs.length}</span>`);
  if (t.notes && !opts.short) m.push(`<span>${I('note', 12)}</span>`);
  if (t.focusMin) m.push(`<span>${I('timer', 12)}${t.focusMin}m</span>`);
  (t.tags || []).forEach(g => m.push(`<span class="tg">#${esc(g)}</span>`));
  return m.join('');
}
function taskRow(t, opts = {}){
  const meta = taskMeta(t, opts);
  return `<div class="tkrow ${t.done ? 'done' : ''} ${t.prio ? 'p' + t.prio : ''}" data-id="${t.id}">
    <button class="ck" data-act="toggleTask" data-id="${t.id}" aria-label="${t.done ? 'Mark not done' : 'Complete'}">${t.done ? ICON.check : ''}</button>
    <button class="t" data-act="openTask" data-id="${t.id}"><span class="tt">${esc(t.title)}</span>${meta ? `<small>${meta}</small>` : ''}</button>
    ${opts.noList ? '' : listPill(t)}<span class="tm">${t.time ? timeLabel(t.time) : ''}</span>
    ${t.done ? '' : `<span class="hov">${t.due !== today() ? `<button data-act="qToday" data-id="${t.id}" title="Move to today">${I('sun', 15)}</button>` : ''}<button data-act="qDate" data-id="${t.id}" title="Pick a date">${I('cal', 15)}</button><button data-act="qFocus" data-id="${t.id}" title="Focus on this">${I('timer', 15)}</button></span>`}</div>`;
}
const taskList = (list, opts = {}) => list.map(t => taskRow(t, opts)).join('');
function billRow(o, opts = {}){
  const over = o.due < today();
  const when = opts.noDate ? '' : `<span class="${over ? 'od' : ''}">${over ? 'Overdue · ' : ''}${dayLabel(o.due)}</span>`;
  return `<div class="tkrow bill">
    <button class="ck" data-act="dlTick" data-k="${o.key}" aria-label="Mark ${esc(o.name)} paid in Dompet"></button>
    <button class="t" data-act="dlOpen" data-k="${o.key}"><span class="tt">${esc(o.name)}</span><small>${when}<span>${o.varies ? 'Amount varies' : (o.dir === 'in' ? '+' : '') + DL.fmt(o.amount)}</span>${o.autopay ? `<span>${I('repeat', 11)} Auto-pay</span>` : ''}</small></button>
    <span class="pill dpt ${o.sub ? 'sub' : ''}">${DL.label(o)}</span><span class="tm"></span></div>`;
}
function kanTask(t){
  const subsDone = (t.subs || []).filter(s => s.done).length, l = listOf(t.list);
  const bits = [t.list !== 'inbox' ? `<span class="d" style="background:${l.color}"></span>${esc(l.name)}` : '', t.time ? timeLabel(t.time) : '', t.repeat ? I('repeat', 11) : '', (t.subs || []).length ? `${subsDone}/${t.subs.length}` : ''].filter(Boolean).join(' · ');
  return `<div class="card ${t.prio ? 'p' + t.prio : ''} ${t.done ? 'done' : ''}" draggable="true" data-drag="${t.id}">
    <button class="ck" data-act="toggleTask" data-id="${t.id}" aria-label="Complete">${t.done ? ICON.check : ''}</button>
    <button class="t" data-act="openTask" data-id="${t.id}"><span class="tt">${esc(t.title)}</span>${bits ? `<span class="cm">${bits}</span>` : ''}</button></div>`;
}
function kanBill(o){ return `<div class="card bill"><button class="ck" data-act="dlTick" data-k="${o.key}" aria-label="Mark paid"></button><button class="t" data-act="dlOpen" data-k="${o.key}"><span class="tt">${esc(o.name)}</span><span class="cm"><span class="d" style="background:#e5484d"></span>Dompet · ${o.varies ? 'varies' : DL.fmt(o.amount)}</span></button></div>`; }

/* ---------- shell ---------- */
const NAV = [['home', 'home', 'Home'], ['tasks', 'tasks', 'Tasks'], ['habits', 'flame', 'Habits'], ['mail', 'mail', 'Mail'], ['gigs', 'brief', 'Gigs']];
const EXT = [['studio', 'clap', 'Studio'], ['planner', 'sprout', '2027'], ['dompet', 'wallet', 'Dompet']];
function drawShell(){
  const L = window.HUB_CONFIG.links;
  $('#topnav').innerHTML = NAV.map(([id, ic, l]) => id === 'mail'
    ? `<a class="nv" href="${L.mail}" data-nav="mail">${I(ic, 16)}${l}<b class="nb" id="nb-mail"></b></a>`
    : `<button class="nv" data-act="tab" data-tab="${id}" data-nav="${id}">${I(ic, 16)}${l}${id === 'tasks' ? '<b class="nb" id="nb-tasks"></b>' : ''}</button>`).join('')
    + '<span class="nsep"></span>' + EXT.map(([id, ic, l]) => `<a class="nv ext" href="${L[id]}">${I(ic, 16)}${l}${I('ext', 11, 2)}</a>`).join('');
  $('#dock').innerHTML = [['home', 'home'], ['tasks', 'tasks'], ['habits', 'flame'], ['mail', 'mail'], ['gigs', 'brief'], ['more', 'grid']].map(([id, ic]) => id === 'mail'
    ? `<a class="fi" href="${L.mail}" aria-label="Mail">${I(ic, 21, 1.9)}</a>`
    : `<button class="fi" data-act="${id === 'more' ? 'moreSheet' : 'tab'}" data-tab="${id}" data-nav="${id}" aria-label="${id}">${I(ic, 21, 1.9)}</button>`).join('');
}
function paintShell(){
  const tab = S.ui.tab, navTab = tab === 'settings' ? '' : tab;
  document.querySelectorAll('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === navTab || (navTab === 'focus' && b.dataset.nav === 'more' && innerWidth < 760)));
  const t = today(), n = open().filter(x => x.due && x.due <= t).length + DL.due(t).length;
  const nb = $('#nb-tasks'); if (nb){ nb.textContent = n || ''; nb.style.display = n ? '' : 'none'; }
  const mu = Mail.unread(), nm = $('#nb-mail'); if (nm){ nm.textContent = mu || ''; nm.style.display = mu ? '' : 'none'; }
  const av = $('#avatar'); if (av && Store.email && !av.dataset.set){ av.dataset.set = 1; const pic = Store.pic; av.innerHTML = pic ? `<img src="${esc(pic)}" alt="" referrerpolicy="no-referrer">` : esc((Store.name || Store.email)[0].toUpperCase()); }
}

/* ---------- Mail: what Mail last saw (kept in this browser by the Mail page) ---------- */
const Mail = {
  threads(){ try { const a = JSON.parse(localStorage.getItem('surat-cache') || '[]'); return Array.isArray(a) ? a.filter(t => (t.labelIds || []).includes('INBOX')).sort((a, b) => b.date - a.date) : []; } catch(e){ return []; } },
  unread(){ return this.threads().filter(t => t.unread).length; },
  today(){ const d = new Date(); d.setHours(0, 0, 0, 0); return this.threads().filter(t => t.date >= d.getTime()).length; },
  ago(ms){ const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; }
};
const PALE = ['#7c5cff', '#2563eb', '#0d9488', '#e5484d', '#f59e0b', '#db2777', '#16a34a', '#0ea5e9'];
const logo = (name, i) => { const c = PALE[[...String(name)].reduce((a, ch) => a + ch.charCodeAt(0), i || 0) % PALE.length]; return `<span class="lgo" style="background:${c}">${esc(String(name || '?').trim()[0] || '?').toUpperCase()}</span>`; };

/* ---------- Home ---------- */
function viewHome(){
  const t = today(), d = new Date();
  const over = open().filter(x => x.due && x.due < t).sort(sortTasks), todays = open().filter(x => x.due === t).sort(sortTasks);
  const bills = DL.due(t), billsWeek = DL.due(addDays(t, 6));
  const doneN = doneOn(t), total = todays.length + over.length + doneN;
  const hs = habits().filter(h => habitDueOn(h, t)), hDone = hs.filter(h => habitCount(h, t) >= (h.target || 1)).length;
  const f = Focus.cur(), fm = focusMinutes(t), left = f ? Focus.left(f) : (S.ui.focusMin || settings().focus?.work || 25) * 60;
  const things = todays.length + over.length + bills.length;
  const sub = things ? `${things} thing${things === 1 ? '' : 's'} today${bills.length ? `, ${bills.length} bill${bills.length === 1 ? '' : 's'} due` : ''}.` : doneN ? 'All done for today.' : 'A clear day.';
  // Today first, then what is next: at least three upcoming tasks, more when today is short.
  const upAll = open().filter(x => x.due && x.due > t).sort(sortTasks), dueNow = [...over, ...todays];
  const shown = dueNow.slice(0, Math.max(5, 8 - upAll.length)), upN = upAll.slice(0, Math.max(3, 8 - shown.length - Math.min(2, bills.length)));
  const mail = Mail.threads(), mu = mail.filter(x => x.unread).length;
  const best = hs.reduce((a, h) => Math.max(a, habitStreak(h)), 0);
  const billSum = billsWeek.reduce((a, o) => a + (o.dir === 'out' ? +o.amount || 0 : 0), 0);
  return `<div id="banner"></div>
  <div class="ph home"><div><h1>${greeting()}${Store.name ? ', ' + esc(Store.name.split(' ')[0]) : ''}.<br><span>${esc(sub)}</span></h1></div><div class="r"><p>${dateLong(d)} ${d.getFullYear()}</p></div></div>
  <div class="bento">
    <div class="tile t-tasks">${th('tasks', 'Tasks', `<em>${doneN}/${total} done today</em>`)}<div class="tl">
      ${bills.slice(0, 2).map(o => billRow(o, {noDate:o.due === t})).join('')}
      ${shown.length ? taskList(shown, {noDate:true, short:true}) : (bills.length ? '' : `<div class="muted sm" style="padding:12px 0">${doneN ? 'Everything’s done. Nice.' : 'Nothing due today.'}</div>`)}
      ${over.length + todays.length > shown.length ? `<button class="more" data-act="tab" data-tab="tasks">+${over.length + todays.length - shown.length} more</button>` : ''}
      ${upN.length ? `<div class="tsub"><span>Upcoming</span>${upAll.length > upN.length ? `<button data-act="tab" data-tab="tasks">See all ${upAll.length}</button>` : ''}</div>${upN.map(x => taskRow(x, {noDate:true, short:true}).replace('<span class="tm">' + (x.time ? timeLabel(x.time) : ''), `<span class="tm"><b>${dayLabel(x.due)}</b>${x.time ? ' ' + timeLabel(x.time) : ''}`)).join('')}` : ''}
      <label class="addline"><span>${I('plus', 16)}</span><input id="inlineAdd" placeholder="Add a task for today…" enterkeyhint="done" autocomplete="off"></label></div></div>
    <div class="tile dark t-focus" data-act="tab" data-tab="focus">${th('timer', 'Focus', arrowTo('tab', 'data-tab="focus"'))}
      <div class="big num" id="homeTimer">${mmss(left)}</div>
      <div class="frow"><button class="newb sm" data-act="${f ? (f.paused ? 'fResume' : 'fPause') : 'fStart'}">${I(f && !f.paused ? 'pause' : 'play', 13, 2)}${f ? (f.paused ? 'Resume' : 'Pause') : 'Start'}</button><span class="dm">${f?.task && S.items[f.task] ? esc(S.items[f.task].title) : fm + 'm focused today'}</span></div></div>
    <div class="tile acc t-habits" data-act="tab" data-tab="habits">${th('flame', 'Habits', arrowTo('tab', 'data-tab="habits"'))}
      <div class="hring">${ring(hs.length ? hDone / hs.length : 0, 88, 10, 'currentColor', 'rgba(30,24,48,.12)')}</div>
      <div class="big num">${hDone}/${hs.length}<small>done</small></div><div class="hs2">${best ? `${best}-day best streak` : hs.length ? 'Tap a habit to check in' : 'Add your first habit'}</div>${PL.ok ? prayBeads(t, true) : ''}</div>
    <a class="tile t-mail" href="${HUB_CONFIG.links.mail}">${th('mail', 'Mail', `<span class="ar">${I('arrow', 14)}</span>`)}
      <div class="mrow"><div class="big num sm2">${mu}<small>unread</small></div><div class="mnew"><b class="num">${Mail.today()}</b> new today</div></div></a>
    <div class="tile t-gigs" data-act="tab" data-tab="gigs">${Gigs.homeTile()}</div>
    <a class="tile t-money" href="${HUB_CONFIG.links.dompet}">${moneyTile()}</a>
    <a class="tile t-studio" href="${HUB_CONFIG.links.studio}">${Gigs.studioTile()}</a>
    <a class="tile dark t-year" href="${HUB_CONFIG.links.planner}">${yearTile()}</a>
    <div class="tile t-up">${th('cal', 'Coming up', arrowTo('tasksView', 'data-v="week"'))}
      <div class="u3">${[1, 2, 3].map(i => { const dd = addDays(t, i), pd = parseD(dd), l = open().filter(x => x.due === dd).sort(sortTasks), bl = DL.due(dd, true).filter(o => o.due === dd);
        return `<div class="col drop ucol" data-drop="${dd}"><div class="dh"><b>${pd.getDate()}</b><span>${i === 1 ? 'Tomorrow' : ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][pd.getDay()]}</span></div>
          ${l.map(kanTask).join('')}${bl.map(kanBill).join('')}${!l.length && !bl.length ? '<div class="free">Free day</div>' : ''}
          <button class="addc" data-act="addOn" data-d="${dd}">${I('plus', 14)}Add</button></div>`; }).join('')}</div></div>
  </div>`;
}
function moneyTile(){
  const m = DL.monthSums(), was = DL.monthSums(-1), mo = new Date().getMonth(), prev = MON[(mo + 11) % 12];
  const name = ['January','February','March','April','May','June','July','August','September','October','November','December'][mo];
  const head = th('wallet', `${name} · Dompet`, `<span class="ar">${I('ext', 13)}</span>`);
  if (!m) return head + '<div class="muted sm" style="margin-top:10px">Your income and spending from Dompet show up here.</div>';
  // each bar has its own scale; the tick is last month's total. More income is good, more spending isn't.
  const line = (cls, label, now, old, upGood) => {
    const max = Math.max(now, old || 0) * 1.08 || 1, pc = old ? Math.round((now - old) / old * 100) : null;
    const tone = !pc ? '' : (pc > 0) === upGood ? 'good' : 'bad', sign = pc > 0 ? '+' : pc < 0 ? '−' : '';
    const cmp = pc == null ? `<span>No ${prev} figures yet</span>` : `<b class="${tone}">${sign}${Math.abs(pc).toLocaleString('id-ID')}%</b><span>vs ${prev} ${DL.short(old)}</span>`;
    return `<div class="mo ${cls}"><div class="mt"><small>${label}</small><b class="num">${DL.short(now)}</b></div>
      <div class="mbar"><i style="width:${now / max * 100}%"></i>${old ? `<u style="left:${old / max * 100}%"></u>` : ''}</div><div class="mc">${cmp}</div></div>`;
  };
  return head + line('in', 'Income', m.inc, was?.inc, true) + line('out', 'Spent', m.exp, was?.exp, false);
}
function yearTile(){
  const CY = [['2027-01-04', 'Cycle 1'], ['2027-04-05', 'Cycle 2'], ['2027-07-05', 'Cycle 3'], ['2027-10-04', 'Cycle 4']], t = today();
  let label = '', sub = '', wk = 0;
  if (t < CY[0][0]){ const n = daysBetween(t, CY[0][0]); label = `${n}<small>day${n === 1 ? '' : 's'} to go</small>`; sub = '12 Week Year starts 4 Jan'; }
  else { const c = [...CY].reverse().find(c => t >= c[0]); wk = Math.floor(daysBetween(c[0], t) / 7) + 1; label = wk > 13 ? `${c[1]}<small>done</small>` : `Week ${Math.min(wk, 13)}<small>of 12</small>`; sub = wk === 13 ? `${c[1]} · review week` : `${c[1]} · 12 Week Year`; }
  const bars = Array.from({length:12}, (_, i) => `<i class="${i < wk - 1 ? 'past' : i === wk - 1 ? 'on' : ''}" style="height:${30 + ((i * 37) % 55)}%"></i>`).join('');
  const pri = PL.priorities();
  const mid = pri.length ? `<div class="pri">${pri.map(g => `<div><span class="pn">${g.pri}</span><span class="pt"><b>${esc(g.title)}</b>${g.p != null ? `<i class="pb"><i style="width:${Math.round(g.p * 100)}%;background:${g.color}"></i></i>` : ''}</span></div>`).join('')}</div>` : `<div class="wk">${bars}</div>`;
  return th('sprout', pri.length ? '2027 · My 3 priorities' : '2027', `<span class="ar">${I('arrow', 14)}</span>`) + `<div class="dm" style="margin-top:6px">${sub}</div>${mid}<div class="big num sm3" style="margin-top:10px">${label}</div>`;
}

/* ---------- Tasks ---------- */
const SMART = () => { const t = today(); return {
  today:['Today', 'sun', x => !x.done && x.due && x.due <= t],
  upcoming:['Scheduled', 'cal', x => !x.done && x.due && x.due > t],
  bills:['Bills & subscriptions', 'receipt', () => false],
  inbox:['Inbox', 'inbox', x => !x.done && x.list === 'inbox'],
  flagged:['High priority', 'flag', x => !x.done && x.prio === 3],
  nodate:['No date', 'clock', x => !x.done && !x.due],
  done:['Done', 'check', x => x.done]
}; };
function listPanel(){
  const o = open(), q = S.ui.search, sm = SMART(), cur = S.ui.search || S.ui.tag ? '' : S.ui.list;
  const li = (id, ic, label, n) => `<button class="li ${cur === id ? 'on' : ''}" data-act="pickList" data-id="${id}">${I(ic, 17)}<span>${esc(label)}</span><b>${n || ''}</b></button>`;
  const tags = [...new Set(tasks().filter(x => !x.done).flatMap(x => x.tags || []))].sort();
  return `<div class="srch"><span>${I('search', 15)}</span><input id="search" placeholder="Search tasks" value="${esc(q)}" autocomplete="off"></div>
    ${Object.entries(sm).map(([id, [l, ic, f]]) => id === 'bills' && !DL.ok ? '' : li(id, ic, l, id === 'done' ? '' : id === 'bills' ? DL.due(addDays(today(), 6), true).length : tasks().filter(f).length)).join('')}
    <div class="gh">Lists <button class="lnk" data-act="editList" data-id="">${I('plus', 14, 2)}</button></div>
    ${lists().filter(l => l.id !== 'inbox').map(l => `<button class="li ${cur === l.id ? 'on' : ''}" data-act="pickList" data-id="${l.id}"><span class="d" style="background:${l.color}"></span><span>${esc(l.name)}</span><b>${o.filter(x => x.list === l.id).length || ''}</b></button>`).join('') || '<div class="muted sm" style="padding:4px 12px">Make lists like Main job, Side job, Personal.</div>'}
    ${tags.length ? `<div class="gh">Tags</div><div class="tags">${tags.map(g => `<button class="tag ${S.ui.tag === g ? 'on' : ''}" data-act="pickTag" data-t="${esc(g)}">#${esc(g)}</button>`).join('')}</div>` : ''}`;
}
function timeGroups(list){
  const g = {Morning:[], Afternoon:[], Evening:[], Anytime:[]};
  for (const x of list){ if (!x.time) g.Anytime.push(x); else if (x.time < '12:00') g.Morning.push(x); else if (x.time < '17:00') g.Afternoon.push(x); else g.Evening.push(x); }
  return g;
}
function tasksMain(){
  const t = today(), q = S.ui.search.trim().toLowerCase();
  if (q || S.ui.tag){
    const res = tasks().filter(x => (!q || (x.title + ' ' + (x.notes || '') + ' ' + (x.tags || []).join(' ')).toLowerCase().includes(q)) && (!S.ui.tag || (x.tags || []).includes(S.ui.tag))).sort((a, b) => (a.done - b.done) || sortTasks(a, b));
    return `<div class="mh"><h2>${S.ui.tag ? '#' + esc(S.ui.tag) : 'Search'}</h2><button class="chip" data-act="clearSearch">${I('x', 13)}Clear</button></div><div class="muted sm" style="margin:-4px 4px 8px">${res.length} result${res.length === 1 ? '' : 's'}</div>${taskList(res) || empty('Nothing matches that.', 'search')}`;
  }
  const id = S.ui.list || 'today', sm = SMART()[id];
  const qadd = (list, due) => `<label class="qadd"><span>${I('plus', 17, 2)}</span><input id="inlineAdd" ${list ? `data-list="${list}"` : ''} ${due ? '' : 'data-nodate="1"'} placeholder="Add a task… try “invoice friday 2pm #client !1”" enterkeyhint="done" autocomplete="off"><kbd>N</kbd></label>`;
  if (id === 'today'){
    const over = open().filter(x => x.due && x.due < t).sort(sortTasks), todays = open().filter(x => x.due === t).sort(sortTasks);
    const doneT = tasks().filter(x => x.done && x.doneAt && ymd(new Date(x.doneAt)) === t).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    const bills = DL.todayList(), g = timeGroups(todays);
    const billsOver = bills.filter(o => o.due < t), billsRest = bills.filter(o => o.due >= t), cap = 3, showAll = S.ui.dlAll || billsOver.length <= cap + 1;
    return `${qadd('', true)}
      ${over.length ? `<div class="gh red">Overdue · ${over.length} <button class="lnk" data-act="moveOverdue">Move all to today</button></div>${taskList(over)}` : ''}
      ${Object.entries(g).map(([k, l]) => l.length ? `<div class="gh">${k} <span>${l.length}</span></div>${taskList(l, {noDate:true})}` : '').join('')}
      ${!over.length && !todays.length ? empty(doneT.length ? 'All done for today.' : 'Nothing due today. Type a task above, like “call mama besok jam 7 malam”.') : ''}
      ${bills.length ? `<div class="gh">Bills from Dompet <span>${bills.length}</span></div>${[...(showAll ? billsOver : billsOver.slice(0, cap)), ...billsRest].map(o => billRow(o)).join('')}${showAll ? '' : `<button class="more" data-act="dlAll">Show ${billsOver.length - cap} more overdue</button>`}` : ''}
      ${doneT.length ? `<button class="gh tog" data-act="toggleDone">${I(S.ui.showDone ? 'chevd' : 'chev', 14)} Done today <span>${doneT.length}</span></button>${S.ui.showDone ? taskList(doneT, {noDate:true}) : ''}` : ''}`;
  }
  if (id === 'bills') return billsMain();
  const l = sm ? null : listOf(id);
  const all = tasks().filter(sm ? sm[2] : x => x.list === l.id);
  const openT = all.filter(x => !x.done).sort(sortTasks), doneT = all.filter(x => x.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  if (id === 'done') return doneT.length ? taskList(doneT.slice(0, 200)) : empty('Nothing completed yet.');
  if (id === 'upcoming'){
    const by = {}, bb = {}; openT.forEach(x => (by[x.due] ||= []).push(x));
    DL.due(addDays(t, 45), true).filter(b => b.due > t).forEach(b => { (bb[b.due] ||= []).push(b); by[b.due] ||= []; });
    return qadd('', false) + (Object.keys(by).sort().map(d => `<div class="gh">${dayLabel(d, true)} <span>${parseD(d).getDate()} ${MON[parseD(d).getMonth()]}</span></div>${taskList(by[d], {noDate:true})}${(bb[d] || []).map(b => billRow(b, {noDate:true})).join('')}`).join('') || empty('Nothing scheduled.'));
  }
  return `${qadd(l && l.id, false)}${openT.length ? taskList(openT, {noList:!sm}) : empty(id === 'nodate' ? 'Every task has a date. Tidy.' : 'Nothing here yet.')}
    ${doneT.length ? `<button class="gh tog" data-act="toggleDone">${I(S.ui.showDone ? 'chevd' : 'chev', 14)} Completed <span>${doneT.length}</span></button>${S.ui.showDone ? taskList(doneT.slice(0, 100), {noList:!sm}) : ''}` : ''}`;
}
function billsMain(){
  if (!DL.ok) return empty('Bills and subscriptions from Dompet show up here.', 'receipt');
  const t = today(), end = DL.mShift(t.slice(0, 7), 1) + '-31', all = DL.due(end, true).filter(o => !o.autopay || o.due >= t);
  const wk = addDays(t, 6), mEnd = t.slice(0, 7) + '-31';
  const groups = [['Overdue', o => o.due < t, 'red'], ['This week', o => o.due >= t && o.due <= wk], ['Later this month', o => o.due > wk && o.due <= mEnd], ['Next month', o => o.due > mEnd]];
  const m = DL.monthly(), tot = m.bills + m.subs + m.debts;
  const card = (l, v) => `<div><small>${l}</small><b class="num">${DL.fmt(Math.round(v))}</b></div>`;
  return `<div class="bsum">${card('Every month', tot)}${card('Bills', m.bills)}${card('Subscriptions', m.subs)}${m.debts ? card('Instalments', m.debts) : ''}</div>
    ${groups.map(([l, f, c]) => { const g = all.filter(f); return g.length ? `<div class="gh ${c || ''}">${l} <span>${g.length} · ${DL.fmt(g.reduce((a, o) => a + (o.varies ? 0 : o.amount), 0))}</span></div>${g.map(o => billRow(o)).join('')}` : ''; }).join('') || empty('Every bill is paid. Nice.', 'check')}
    <div class="muted sm" style="padding:14px 6px 4px">Tick one to record the payment in Dompet. Auto-pay ones pay themselves on the day. <a class="lnk" href="${HUB_CONFIG.links.dompet}">Edit in Dompet ${I('ext', 12)}</a></div>`;
}
function tasksTitle(){
  if (S.ui.search || S.ui.tag) return 'Search';
  const id = S.ui.list || 'today', sm = SMART()[id];
  return sm ? sm[0] : listOf(id).name;
}
function tasksSide(){
  const t = today(), days = [1, 2, 3].map(i => addDays(t, i)), o = open();
  const rows = days.map(d => ({d, l:o.filter(x => x.due === d).sort(sortTasks), b:DL.due(d).filter(b => b.due === d)})).filter(g => g.l.length || g.b.length);
  const hs = habits().filter(h => habitDueOn(h, t));
  return `<div class="tile">${th('cal', 'Coming up', `<button class="lnk" data-act="tasksView" data-v="week">Week</button>`)}
      ${rows.length ? rows.map(g => `<div class="cu"><div class="cud">${g.d === addDays(t, 1) ? 'Tomorrow' : fullDay(g.d)}</div>${g.l.slice(0, 4).map(x => `<button class="cut" data-act="openTask" data-id="${x.id}"><span>${esc(x.title)}</span><em>${x.time ? timeLabel(x.time) : ''}</em></button>`).join('')}${g.b.map(b => `<button class="cut" data-act="dlOpen" data-k="${b.key}"><span>${esc(b.name)}</span><em>Bill</em></button>`).join('')}</div>`).join('') : '<div class="muted sm" style="padding:8px 0">Nothing in the next 3 days.</div>'}</div>
    ${hs.length ? `<div class="tile acc">${th('flame', 'Habits today', `<em>${hs.filter(h => habitCount(h, t) >= (h.target || 1)).length}/${hs.length}</em>`)}<div class="hchips">${hs.map(h => { const n = habitCount(h, t), tg = h.target || 1, ok = n >= tg; return `<button class="hchip ${ok ? 'ok' : ''}" data-act="habitTap" data-id="${h.id}">${ok ? I('check', 13, 3) : `<span>${h.emoji || ''}</span>`}${esc(h.name)}${tg > 1 ? ` <small>${n}/${tg}</small>` : ''}</button>`; }).join('')}</div></div>` : ''}`;
}
function viewTasks(){
  const desk = innerWidth >= 760, wide = innerWidth >= 1240;
  if (S.ui.tv === 'week' && desk) return weekBoard();
  const t = today(), o = open();
  const n7 = o.filter(x => x.due && x.due >= t && x.due <= addDays(t, 6)).length, od = o.filter(x => x.due && x.due < t).length + DL.due(addDays(t, -1)).length;
  const seg = `<div class="seg"><button class="on" data-act="tasksView" data-v="list">${I('list', 15)}List</button><button data-act="tasksView" data-v="week">${I('cal', 15)}Week</button></div>`;
  if (!desk){
    const ps = S.ui.mlist || 'today';
    const pills = [['today', 'Today'], ['upcoming', 'Upcoming'], ['lists', 'Lists'], ...(DL.ok ? [['bills', 'Bills']] : []), ['inbox', 'Inbox']];
    let body;
    if (ps === 'lists' && !S.ui.list2) body = `<div class="tile lpanel">${listPanel()}</div>`;
    else if (ps === 'upcoming') body = upcomingPhone();
    else body = `<div class="tile tklist">${tasksMain()}</div>`;
    return `<div id="banner"></div><div class="ptop"><h1>${ps === 'lists' && S.ui.list2 ? `<button class="back" data-act="mBack">${I('chevl', 22, 2)}</button>${esc(tasksTitle())}` : 'Tasks'}</h1></div>
      <div class="pseg">${pills.map(([id, l]) => `<button class="${ps === id ? 'on' : ''}" data-act="mList" data-id="${id}">${l}${id === 'today' ? ` <b>${o.filter(x => x.due && x.due <= t).length || ''}</b>` : ''}</button>`).join('')}</div>${body}`;
  }
  return `<div id="banner"></div><div class="ph"><div><h1>${esc(tasksTitle())}</h1><p>${o.filter(x => x.due === t).length} today · ${n7} this week${od ? ` · <span class="red">${od} overdue</span>` : ''}</p></div><div class="r">${seg}</div></div>
    <div class="tk ${wide ? '' : 'nar'}"><div class="tile lpanel">${listPanel()}</div><div class="tile tklist">${tasksMain()}</div>${wide ? `<div class="side">${tasksSide()}</div>` : ''}</div>`;
}
function upcomingPhone(){
  const t = today(), days = Array.from({length:14}, (_, i) => addDays(t, i)), o = open().filter(x => x.due);
  const bills = DL.due(addDays(t, 13), true).filter(b => !b.autopay || b.due >= t);
  const groups = days.map(d => ({d, l:o.filter(x => x.due === d).sort(sortTasks), b:bills.filter(b => b.due === d)})).filter(g => g.l.length || g.b.length || g.d === t);
  const later = o.filter(x => x.due > days[13]).sort(sortTasks);
  return `<div class="tile tklist">${groups.map(g => `<div class="gh">${dayLabel(g.d, true)} <span>${parseD(g.d).getDate()} ${MON[parseD(g.d).getMonth()]}</span> <button class="lnk" data-act="addOn" data-d="${g.d}">${I('plus', 14, 2)}</button></div>${taskList(g.l, {noDate:true})}${g.b.map(b => billRow(b, {noDate:true})).join('')}${!g.l.length && !g.b.length ? '<div class="muted sm" style="padding:6px 4px 10px">Free day</div>' : ''}`).join('')}
    ${later.length ? `<div class="gh">Later <span>${later.length}</span></div>${taskList(later)}` : ''}</div>`;
}
/* ---------- special days: Indonesia's holidays + your birthdays and notes ---------- */
// SKB 3 Menteri lists (libur nasional = 'off', cuti bersama = 'leave'). Islamic dates can still move a day.
const ID_DAYS = {
  2026:'01-01 New Year|01-16 Isra Mi’raj|02-16 Chinese New Year*|02-17 Chinese New Year|03-18 Nyepi*|03-19 Nyepi|03-20 Eid al-Fitr*|03-21 Eid al-Fitr|03-22 Eid al-Fitr|03-23 Eid al-Fitr*|03-24 Eid al-Fitr*|04-03 Good Friday|04-05 Easter|05-01 Labour Day|05-14 Ascension Day|05-15 Ascension Day*|05-27 Eid al-Adha|05-28 Eid al-Adha*|05-31 Vesak|06-01 Pancasila Day|06-16 Islamic New Year|08-17 Independence Day|08-25 Prophet’s Birthday|12-24 Christmas*|12-25 Christmas',
  2027:'01-01 New Year|01-05 Isra Mi’raj|02-05 Chinese New Year*|02-06 Chinese New Year|03-08 Nyepi|03-09 Eid al-Fitr*|03-10 Eid al-Fitr|03-11 Eid al-Fitr|03-12 Eid al-Fitr*|03-15 Eid al-Fitr*|03-25 Good Friday*|03-26 Good Friday|03-28 Easter|05-01 Labour Day|05-06 Ascension Day|05-17 Eid al-Adha|05-18 Eid al-Adha*|05-19 Vesak*|05-20 Vesak|06-01 Pancasila Day|06-06 Islamic New Year|08-15 Prophet’s Birthday|08-17 Independence Day|12-24 Christmas*|12-25 Christmas|12-26 Isra Mi’raj'
};
const myDays = () => settings().days || [];
const DAYKIND = {off:['flag', 'National holiday'], leave:['sun', 'Joint leave'], birthday:['gift', 'Birthday'], holiday:['sun', 'Holiday'], note:['note', 'Note']};
function specialDays(d){
  const out = [], y = d.slice(0, 4), md = d.slice(5);
  for (const x of (ID_DAYS[y] || '').split('|')){ if (x.slice(0, 5) !== md) continue; const leave = x.endsWith('*'); out.push({kind:leave ? 'leave' : 'off', name:(leave ? 'Joint leave · ' : '') + x.slice(6).replace('*', ''), nat:true}); }
  for (const x of myDays()){
    if (!x.date) continue;
    const hit = x.yearly ? x.date.slice(5) === md : x.date <= d && d <= (x.end || x.date);
    if (!hit) continue;
    let name = x.name;
    if (x.kind === 'birthday' && x.yearly && /^\d{4}/.test(x.date) && +x.date.slice(0, 4) > 1900 && x.showAge){ name += ` turns ${+y - +x.date.slice(0, 4)}`; }
    out.push({...x, name});
  }
  return out;
}
const isHoliday = d => specialDays(d).some(x => x.kind === 'off' || x.kind === 'leave' || x.kind === 'holiday');
function dayNotes(d){
  const xs = specialDays(d); if (!xs.length) return '';
  return `<div class="sdays">${xs.map(x => `<button class="sday k-${x.kind}" ${x.nat ? 'data-act="daysSheet"' : `data-act="dayEdit" data-id="${x.id}"`} title="${esc(DAYKIND[x.kind]?.[1] || '')}">${I(DAYKIND[x.kind]?.[0] || 'note', 12, 2)}<span>${esc(x.name)}</span></button>`).join('')}</div>`;
}
function daysSheet(edit, k0, keep){
  const x = edit ? myDays().find(z => z.id === edit) : null, k = k0 || x?.kind || 'birthday';
  const mine = [...myDays()].sort((a, b) => (a.yearly ? a.date.slice(5) : a.date).localeCompare(b.yearly ? b.date.slice(5) : b.date));
  const t = today(), next = Object.entries(ID_DAYS).flatMap(([y, v]) => v.split('|').map(e => ({d:`${y}-${e.slice(0, 5)}`, n:e.slice(6).replace('*', ''), leave:e.endsWith('*')}))).filter(e => e.d >= t).slice(0, 6);
  openSheet(`<div class="shead"><h3>${x ? 'Edit special day' : keep ? 'Add a special day' : 'Special days'}</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <div class="dform">
      <div class="seg dkind">${['birthday', 'holiday', 'note'].map(v => `<button class="${k === v ? 'on' : ''}" data-act="dayKind" data-v="${v}">${I(DAYKIND[v][0], 14)}${DAYKIND[v][1]}</button>`).join('')}</div>
      <input id="dName" class="inp" placeholder="${k === 'birthday' ? 'Whose birthday? e.g. Mama' : k === 'holiday' ? 'e.g. Bali trip, office closed' : 'e.g. Anniversary, payday'}" value="${esc(keep?.name ?? x?.name ?? '')}" autocomplete="off">
      <div class="dtrow"><label>Date</label>${dateField('dDate', keep?.date || x?.date || t)}${k === 'holiday' ? `<label>to</label>${dateField('dEnd', x?.end || x?.date || t)}` : ''}</div>
      <label class="tgl"><input type="checkbox" id="dYearly" ${x ? (x.yearly ? 'checked' : '') : k === 'birthday' ? 'checked' : ''}> Every year</label>
      ${k === 'birthday' ? `<label class="tgl"><input type="checkbox" id="dAge" ${x?.showAge ? 'checked' : ''}> Show their age (use the birth year as the date’s year)</label>` : ''}
      <input type="hidden" id="dKind" value="${k}"><input type="hidden" id="dId" value="${x?.id || ''}">
      <div class="btnrow">${x ? `<button class="btn" data-act="dayDel" data-id="${x.id}">Delete</button>` : ''}<button class="btn pri" data-act="daySave">${x ? 'Save' : 'Add'}</button></div>
    </div>
    ${x || keep ? '' : `${mine.length ? `<div class="gh">Yours</div><div class="dlist">${mine.map(z => `<button class="dli" data-act="dayEdit" data-id="${z.id}"><span class="sday k-${z.kind}">${I(DAYKIND[z.kind][0], 12, 2)}</span><b>${esc(z.name)}</b><span class="muted">${z.yearly ? `${+z.date.slice(8)} ${MON[+z.date.slice(5, 7) - 1]} · every year` : dayLabel(z.date) + (z.end && z.end !== z.date ? ' – ' + dayLabel(z.end) : '')}</span></button>`).join('')}</div>` : ''}
    <div class="gh">Coming up in Indonesia</div><div class="dlist">${next.map(e => `<div class="dli"><span class="sday k-${e.leave ? 'leave' : 'off'}">${I(e.leave ? 'sun' : 'flag', 12, 2)}</span><b>${esc(e.n)}</b><span class="muted">${dayLabel(e.d)} · ${e.leave ? 'joint leave' : 'national holiday'}</span></div>`).join('')}</div>`}`);
  setTimeout(() => $('#dName')?.focus(), 50);
}

function weekBoard(){
  const t = today(), wk = S.ui.wk || 0, start = addDays(t, wk * 7), days = Array.from({length:7}, (_, i) => addDays(start, i));
  const o = open(), over = wk === 0 ? o.filter(x => x.due && x.due < t).sort(sortTasks) : [];
  const later = o.filter(x => x.due && x.due > days[6]), nodate = o.filter(x => !x.due);
  const span = `${parseD(days[0]).getDate()} ${MON[parseD(days[0]).getMonth()]} – ${parseD(days[6]).getDate()} ${MON[parseD(days[6]).getMonth()]}`;
  const billsAll = DL.due(days[6], true).filter(b => !b.autopay || b.due >= t), billOver = wk === 0 ? billsAll.filter(b => b.due < t) : [];
  const offs = days.filter(isHoliday).length;
  return `<div id="banner"></div><div class="ph"><div><h1>${wk === 0 ? 'This week' : wk === 1 ? 'Next week' : `In ${wk} weeks`}</h1><p>${span} · ${o.filter(x => x.due >= days[0] && x.due <= days[6]).length} tasks${offs ? ` · ${offs} day${offs === 1 ? '' : 's'} off` : ''}</p></div>
    <div class="r"><button class="chip" data-act="daysSheet">${I('gift', 14)}Special days</button><button class="circ" data-act="wk" data-n="-1" ${wk <= 0 ? 'disabled' : ''} aria-label="Previous week">${I('chevl', 16)}</button>${wk ? '<button class="chip" data-act="wk" data-n="0">This week</button>' : ''}<button class="circ" data-act="wk" data-n="1" aria-label="Next week">${I('chev', 16)}</button>
    <div class="seg"><button data-act="tasksView" data-v="list">${I('list', 15)}List</button><button class="on" data-act="tasksView" data-v="week">${I('cal', 15)}Week</button></div></div></div>
    ${weekAttention(over, billOver)}
    <div class="wb">${days.map(d => { const l = o.filter(x => x.due === d).sort(sortTasks), pd = parseD(d), bl = billsAll.filter(b => b.due === d && b.due >= t), off = isHoliday(d);
      return `<div class="col drop ${d === t ? 'on' : ''} ${off ? 'off' : ''}" data-drop="${d}"><div class="dh"><b>${pd.getDate()}</b><span>${d === t ? 'Today' : d === addDays(t, 1) ? 'Tomorrow' : WD[pd.getDay()]}</span></div>
        ${dayNotes(d)}
        ${l.map(kanTask).join('')}${bl.map(kanBill).join('')}${!l.length && !bl.length ? `<div class="free">${off ? 'Day off' : 'Free day'}</div>` : ''}
        <button class="addc" data-act="addOn" data-d="${d}">${I('plus', 14)}Add</button></div>`; }).join('')}</div>
    <div class="wfoot"><div class="tile drop" data-drop="later" data-act="pickList" data-id="upcoming">${I('clock', 17)}<b>Later</b><span class="muted">${later.length} task${later.length === 1 ? '' : 's'} after this week</span></div>
      <div class="tile drop" data-drop="" data-act="pickList" data-id="nodate">${I('inbox', 17)}<b>No date</b><span class="muted">Drop a card here to clear its date · ${nodate.length}</span></div></div>`;
}
// the top of the week: late tasks and unpaid bills, side by side
function weekAttention(over, billOver){
  if (!over.length && !billOver.length) return '';
  const t = today(), ago = d => { const n = daysBetween(d, t); return n === 1 ? 'yesterday' : n < 7 ? `${n} days ago` : `since ${parseD(d).getDate()} ${MON[parseD(d).getMonth()]}`; };
  const groups = []; for (const b of [...billOver].sort((a, c) => a.due.localeCompare(c.due))){ const g = groups.find(x => x.name === b.name); if (g){ g.n++; if (!b.varies) g.sum += +b.amount || 0; } else groups.push({...b, n:1, sum:b.varies ? 0 : +b.amount || 0}); }
  const total = groups.reduce((a, g) => a + g.sum, 0);
  const taskCard = over.length ? `<div class="att drop" data-drop="${t}">
      <div class="ah"><span class="ai red">${I('clock', 15, 2)}</span><b>Late tasks</b><span class="cnt">${over.length}</span><button class="lnk" data-act="moveOverdue">${I('sun', 13, 2)}Move all to today</button></div>
      <div class="arows">${over.slice(0, 6).map(x => { const l = listOf(x.list); return `<div class="arow" draggable="true" data-drag="${x.id}"><button class="ck" data-act="toggleTask" data-id="${x.id}" aria-label="Complete"></button><button class="t" data-act="openTask" data-id="${x.id}"><span class="tt">${esc(x.title)}</span><small>${x.list !== 'inbox' ? `<span class="d" style="background:${l.color}"></span>${esc(l.name)} · ` : ''}due ${ago(x.due)}</small></button></div>`; }).join('')}
      ${over.length > 6 ? `<button class="more" data-act="pickList" data-id="today">+${over.length - 6} more</button>` : ''}</div></div>` : '';
  const billCard = groups.length ? `<div class="att bills">
      <div class="ah"><span class="ai">${I('receipt', 15, 2)}</span><b>Bills &amp; subscriptions to pay</b><span class="cnt">${billOver.length}</span>${total ? `<span class="tot">${DL.fmt(total)}</span>` : ''}</div>
      <div class="arows">${groups.slice(0, 6).map(g => `<div class="arow"><button class="ck" data-act="dlTick" data-k="${g.key}" aria-label="Mark ${esc(g.name)} paid"></button><button class="t" data-act="dlOpen" data-k="${g.key}"><span class="tt">${esc(g.name)}</span><small><span class="pill dpt ${g.sub ? 'sub' : ''}">${DL.label(g)}</span>${g.n > 1 ? `${g.n} unpaid · oldest ` : 'due '}${ago(g.due)}</small></button><span class="amt">${g.varies && !g.sum ? 'varies' : DL.fmt(g.sum)}</span></div>`).join('')}
      ${groups.length > 6 ? `<button class="more" data-act="pickList" data-id="bills">+${groups.length - 6} more</button>` : ''}</div></div>` : '';
  return `<div class="attn ${taskCard && billCard ? 'two' : ''}">${taskCard}${billCard}</div>`;
}

/* ---------- Habits ---------- */
const PRAY_ICON = {
  s:'<path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 5v5M9.5 7.5 12 5l2.5 2.5"/>', z:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  a:'<circle cx="16" cy="9" r="3.5"/><path d="M3 19h18M4 15q7-9 8-9"/>', m:'<path d="M3 17h18M7 17a5 5 0 0 1 10 0M7 21h10M12 4v5M9.5 6.5 12 9l2.5-2.5"/>', i:'<path d="M20 14.5A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10.5z"/>'
};
// the five prayers of one day: tap for on time, again for late, again to clear
const prayBeads = (d, small) => `<div class="beads ${small ? 'sm' : ''}">${PRAYERS.map(([k, n]) => { const v = PL.pray(d, k), st = v === 1 ? 'On time' : v === 2 ? 'Late' : 'Not yet';
  return `<button class="bead ${v === 1 ? 'on' : v === 2 ? 'late' : ''}" data-act="pray" data-d="${d}" data-k="${k}" aria-label="${n}: ${st}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PRAY_ICON[k]}</svg><b>${n}</b>${small ? '' : `<span>${st}</span>`}</button>`; }).join('')}</div>`;
function prayCard(h){
  const t = today(), days = Array.from({length:7}, (_, i) => addDays(t, i - 6)), d = days.includes(S.ui.prayDay) ? S.ui.prayDay : t, n = PL.prayed(d), st = habitStreak(h), sub = PL.subuhStreak();
  return `<div class="tile prayc"><div class="prayh"><div><div class="th">${I('flame', 15)}<span>${st ? `${st}-day streak` : 'No streak yet'}${sub ? ` · Subuh on time ${sub} day${sub === 1 ? '' : 's'} in a row` : ''}</span></div>
      <div class="hn">Five prayers <span class="num">${n}/5</span></div><div class="hs">${d === t ? 'Today' : fullDay(d)} · tap once for on time, twice for late</div></div>
      <div class="pdays">${days.map(x => { const c = PL.prayed(x); return `<button class="${x === d ? 'on' : ''}" data-act="prayDay" data-d="${x}" aria-pressed="${x === d}" aria-label="${fullDay(x)}, ${c} of 5"><i style="--p:${c * 20}"><span>${c === 5 ? I('check', 12, 3) : c}</span></i>${WD[parseD(x).getDay()]}</button>`; }).join('')}</div></div>
    ${prayBeads(d)}</div>`;
}
function habitCardB(h, i){
  const t = today(), n = habitCount(h, t), tgt = h.target || 1, due = habitDueOn(h, t), done = n >= tgt, st = habitStreak(h);
  const days = Array.from({length:7}, (_, k) => addDays(t, k - 6));
  const tone = i === 0 ? 'acc' : i === 1 ? 'dark' : '';
  const status = !due ? 'Rest day' : h.plan && PL.v(t, h.pid) === 'L' ? 'Light version' : done ? 'Done' : tgt > 1 ? `${n} / ${tgt}${h.unit ? ' ' + esc(h.unit) : ''}` : 'Not yet';
  const sched = h.days?.length && h.days.length < 7 ? [...h.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => WD[d]).join(', ') : 'Every day';
  return `<div class="tile hcard ${tone} ${done ? 'ok' : ''} ${due ? '' : 'off'}" data-act="habitOpen" data-id="${h.id}">
    <div class="th">${I('flame', 15)}<span>${st ? `${st}-day streak` : 'No streak yet'}</span></div>
    <button class="hbtn" data-act="habitTap" data-id="${h.id}" aria-label="Check in">${done ? I('check', 20, 2.6) : I('plus', 20, 2.4)}</button>
    <div class="hn">${h.emoji ? `<span class="he">${h.emoji}</span>` : ''}${esc(h.name)}</div><div class="hs">${sched} · ${status}</div>
    ${tgt > 1 && due ? `<div class="hp"><i style="width:${Math.min(100, n / tgt * 100)}%"></i></div>` : ''}
    <div class="wkd">${days.map(d => { const ok = habitCount(h, d) >= tgt, dueD = habitDueOn(h, d); return `<span><button class="${ok ? 'f' : ''} ${dueD ? '' : 'x'}" data-act="hCell" data-id="${h.id}" data-d="${d}" title="${fullDay(d)}">${ok ? I('check', 12, 2.8) : ''}</button>${WD[parseD(d).getDay()][0]}</span>`; }).join('')}</div></div>`;
}
function viewHabits(){
  const hs = habits(), t = today(), due = hs.filter(h => habitDueOn(h, t)), done = due.filter(h => habitCount(h, t) >= (h.target || 1)).length;
  const weeks = 26, endDow = (parseD(t).getDay() + 6) % 7, start = addDays(t, -(weeks * 7 - 1) - (6 - endDow));
  let cells = '';
  for (let i = 0; i < weeks * 7; i++){
    const d = addDays(start, i); if (d > t){ cells += '<i class="n"></i>'; continue; }
    const dd = hs.filter(h => habitDueOn(h, d)); const ok = dd.filter(h => habitCount(h, d) >= (h.target || 1)).length;
    const r = dd.length ? ok / dd.length : 0; cells += `<i class="${r >= 1 ? 'l3' : r >= .5 ? 'l2' : r > 0 ? 'l1' : ''}" title="${d}: ${ok}/${dd.length}"></i>`;
  }
  let monthRate = 0; { let a = 0, b = 0; for (let i = 0; i < 30; i++){ const d = addDays(t, -i); for (const h of hs){ if (!habitDueOn(h, d) || (d === t && habitCount(h, d) < (h.target || 1))) continue; a++; if (habitCount(h, d) >= (h.target || 1)) b++; } } monthRate = a ? Math.round(b / a * 100) : 0; }
  const desk = innerWidth >= 760;
  return `<div id="banner"></div>${desk ? `<div class="ph"><div><h1>Habits${hs.length ? `<br><span>${done} of ${due.length} done today.</span>` : ''}</h1></div><div class="r">${PL.ok ? `<span class="muted sm">From My 2027</span><button class="ghost" data-act="editHabit" data-id="">${I('edit', 15)}Edit habits</button>` : `<button class="newb" data-act="editHabit" data-id="">${I('plus', 16, 2.4)}New habit</button>`}</div></div>`
    : `<div class="ptop"><h1>Habits</h1><button class="circ" data-act="editHabit" data-id="" aria-label="New habit">${I('plus', 17, 2.2)}</button></div><p class="psub">${hs.length ? `${done} of ${due.length} done today` : ''}</p>`}
    ${hs.length ? `${hs[0].salat ? prayCard(hs[0]) : ''}<div class="hg">${hs.filter(h => !h.salat).map(habitCardB).join('')}</div>
    <div class="tile heatwrap">${th('cal', 'Last 26 weeks · all habits', `<em>${monthRate}% in the last 30 days</em>`)}<div class="heat">${cells}</div></div>`
    : `<div class="tile">${empty('Build small habits: drink water, read 10 pages, stretch.<br>Check in each day and keep your streak going.', 'flame')}<div class="btnrow" style="max-width:260px;margin:0 auto"><button class="btn pri" data-act="editHabit" data-id="">New habit</button></div></div>`}`;
}

/* ---------- Focus ---------- */
function viewFocus(){
  const f = Focus.cur(), s = settings().focus || {work:25, brk:5}, t = today();
  const pickMin = S.ui.focusMin || s.work, goal = s.goal || 120;
  const left = f ? Focus.left(f) : pickMin * 60, tot = f ? f.min * 60 : left, task = f?.task ? S.items[f.task] : (S.ui.focusTask ? S.items[S.ui.focusTask] : null);
  const pick = open().filter(x => x.due && x.due <= t).sort(sortTasks).slice(0, 20).concat(open().filter(x => !(x.due && x.due <= t)).sort(sortTasks).slice(0, 20));
  const sessions = items('focus').filter(x => x.end && x.type !== 'break' && ymd(new Date(x.start)) === t).sort((a, b) => b.start.localeCompare(a.start));
  const wk = Array.from({length:7}, (_, i) => addDays(t, i - 6)).map(d => ({d, m:focusMinutes(d)})), max = Math.max(25, ...wk.map(x => x.m)), fm = focusMinutes(t);
  const wsum = wk.reduce((a, x) => a + x.m, 0), hm = m => m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? (m % 60) + 'm' : ''}`.trim() : m + 'm';
  const top = {}; items('focus').filter(x => x.type !== 'break' && x.task && x.start && daysBetween(ymd(new Date(x.start)), t) < 7).forEach(x => { top[x.task] = (top[x.task] || 0) + (x.spent || 0); });
  const topL = Object.entries(top).filter(([id]) => S.items[id]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const p = 1 - left / tot, label = f ? (f.type === 'break' ? 'Break' : f.paused ? 'Paused' : 'Focusing') : 'Ready';
  const opts = [...new Set([15, s.work, 45, 60])].sort((a, b) => a - b);
  const ctl = f ? `${f.paused ? `<button class="newb lg" data-act="fResume">${I('play', 15, 2)}Resume</button>` : `<button class="newb lg" data-act="fPause">${I('pause', 15, 2)}Pause</button>`}<button class="ghost dk" data-act="fStop">${f.type === 'break' ? `${I('skip', 15, 2)}Skip break` : `${I('stop', 14, 2)}Stop`}</button>`
    : (doneOffer() || `<button class="newb lg" data-act="fStart">${I('play', 15, 2)}Start ${pickMin} min</button>`);
  const desk = innerWidth >= 760;
  return `<div id="banner"></div>${desk ? `<div class="ph"><div><h1>Focus</h1><p>${hm(fm)} today · ${hm(wsum)} this week</p></div><div class="r"><button class="ghost" data-act="fFull">${I('max', 15)}Full screen <span class="muted">F</span></button></div></div>` : `<div class="ptop"><h1>Focus</h1><button class="circ" data-act="fFull" aria-label="Full screen">${I('max', 16)}</button></div>`}
  <div class="fz"><div class="tile dark fmain ${f?.type === 'break' ? 'brk' : ''}">
    ${th('timer', label, `<em>${s.work} / ${s.brk} min <button class="lnk dk" data-act="focusSettings">Change</button></em>`)}
    <div class="fwhat"><small>${f ? (f.type === 'break' ? 'Rest your eyes' : 'Working on') : 'Focus on'}</small>
      ${f ? `<b>${task ? esc(task.title) : f.type === 'break' ? 'Stretch, drink water, look away' : 'Free focus'}</b>` : `<select id="fTask"><option value="">Free focus</option>${pick.map(x => `<option value="${x.id}" ${S.ui.focusTask === x.id ? 'selected' : ''}>${esc(x.title.slice(0, 60))}</option>`).join('')}</select>`}</div>
    <div class="fring">${FocusSky.svg()}<b class="clock num" id="tmrTime">${mmss(left)}</b></div>
    <small class="fcap">${f ? `${Math.round(p * 100)}% · then ${f.type === 'break' ? 'focus' : (f.brk || brkMin()) + ' min break'}` : `${pickMin} min, then ${brkMin()} min break`}</small>
    ${f ? '' : `<div class="opts">${opts.map(v => `<button class="${v === pickMin ? 'on' : ''}" data-act="fPick" data-m="${v}">${v}</button>`).join('')}<label class="${opts.includes(pickMin) ? '' : 'on'}"><input id="fMin" type="number" inputmode="numeric" min="1" max="180" placeholder="Own" value="${opts.includes(pickMin) ? '' : pickMin}"></label><span class="osep"></span>${[5, 10, 15].map(v => `<button class="${v === brkMin() ? 'on' : ''}" data-act="fBrk" data-m="${v}">Break ${v}</button>`).join('')}</div>`}
    <div class="fctl">${ctl}</div></div>
  <div class="fside"><div class="tile acc">${th('sparkle', 'Today')}<div class="big num">${hm(fm)}<small>of ${hm(goal)} goal</small></div><div class="bar"><i style="width:${Math.min(100, fm / goal * 100)}%"></i></div></div>
    <div class="tile wkt">${th('cal', 'Last 7 days', `<em>${hm(wsum)}</em>`)}<div class="bars">${wk.map(x => `<div class="${x.d === t ? 'now' : ''}"><em>${x.m || ''}</em><i style="height:${Math.max(4, Math.round(x.m / max * 100))}%"></i><small>${WD[parseD(x.d).getDay()][0]}</small></div>`).join('')}</div></div>
    <div class="tile">${th('tasks', topL.length ? 'Most focused this week' : 'Today’s sessions')}<div class="sl">${topL.length ? topL.map(([id, m], i) => `<div>${logo(S.items[id].title, i)}<b>${esc(S.items[id].title)}</b><span>${hm(m)}</span></div>`).join('') : sessions.length ? sessions.slice(0, 4).map(x => `<div><b>${x.task && S.items[x.task] ? esc(S.items[x.task].title) : 'Free focus'}</b><span>${x.spent || 0}m</span></div>`).join('') : '<div class="muted sm">No sessions yet. Pick a task and press Start.</div>'}</div></div></div></div>`;
}
function doneOffer(){
  const j = S.ui.justDone; if (!j) return '';
  return j.type === 'work'
    ? `<button class="newb lg" data-act="fBreakNow">${I('coffee', 15, 2)}Start ${brkMin()}-min break</button><button class="ghost dk" data-act="fSkipBreak">Skip break</button>`
    : `<button class="newb lg" data-act="fStart">${I('play', 15, 2)}Focus ${S.ui.focusMin || settings().focus?.work || 25} min</button><button class="ghost dk" data-act="fSkipBreak">Not now</button>`;
}
function fsHtml(){
  const f = Focus.cur(), s = settings().focus || {work:25, brk:5}, pickMin = S.ui.focusMin || s.work;
  const left = f ? Focus.left(f) : pickMin * 60, tot = f ? f.min * 60 : left, task = f?.task ? S.items[f.task] : (S.ui.focusTask ? S.items[S.ui.focusTask] : null);
  const label = f ? (f.type === 'break' ? 'Break' : f.paused ? 'Paused' : 'Focusing') : S.ui.justDone ? '' : 'Ready';
  return `${FocusSky.svg(true)}<div class="fstop"><span class="fstask">${task ? esc(task.title) : f?.type === 'break' ? 'Stretch, drink water, rest your eyes' : 'Free focus'}</span>
      <button class="circ dk" data-act="fExit" title="Exit full screen (Esc)" aria-label="Exit full screen">${I('x', 16)}</button></div>
    <div class="fsmain"><small class="fslabel">${label}</small><b id="fsTime">${mmss(left)}</b>
      <div class="fsbar"><i id="fsBar" style="width:${(100 * (1 - left / tot)).toFixed(2)}%"></i></div></div>
    <div class="fsctl">${f ? `${f.paused ? `<button class="newb lg" data-act="fResume">${I('play', 15, 2)}Resume</button>` : `<button class="newb lg" data-act="fPause">${I('pause', 15, 2)}Pause</button>`}<button class="ghost dk" data-act="fStop">${f.type === 'break' ? 'Skip break' : `${I('stop', 14, 2)}Stop`}</button>`
      : doneOffer() || `<button class="newb lg" data-act="fStart">${I('play', 15, 2)}Start ${pickMin} min</button>`}</div>
    <div class="fshint">Space to pause · Esc to exit</div>`;
}

/* ---------- Settings ---------- */
function viewSettings(){
  const s = settings();
  const row = (act, ic, title, sub, extra = '') => `<button class="srow" data-act="${act}" ${extra}><span class="sic">${I(ic, 18)}</span><span class="mid"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${I('chev', 16)}</button>`;
  return `<div id="banner"></div><div class="ph"><div><h1>Settings</h1><p>Accounts, reminders and your data</p></div></div>
  <div class="setg"><div class="tile">${th('user', 'Accounts')}
      <div class="srow st"><span class="sic">${I('tasks', 18)}</span><span class="mid"><b>Tasks, habits, focus, Mail, 2027</b><small>${esc(Store.email || '')}</small></span><button class="chip" data-act="signOut">Sign out</button></div>
      <div class="srow st"><span class="sic">${I('brief', 18)}</span><span class="mid"><b>Side Gigs and Studio</b><small>${Gigs.home ? 'Kept in your Home account' : Gigs.email ? esc(Gigs.email) : 'Not connected'}</small></span>${Gigs.home ? (Gigs.state === 'move' ? '<button class="chip pri" data-act="gigsSignIn">Bring over</button>' : '') : Gigs.email ? '<button class="chip" data-act="gigsSignOut">Sign out</button>' : '<button class="chip pri" data-act="gigsSignIn">Connect</button>'}</div></div>
    <div class="tile">${th('bell', 'Reminders')}
      ${row('notifySheet', 'bell', 'Notifications', 'Task reminders, habits, focus, morning plan')}
      ${row('widgetSheet', 'phone', 'Home screen widget', 'Tick off tasks and habits from your iPhone')}
      ${row('focusSettings', 'timer', `Focus ${s.focus?.work || 25} min · break ${s.focus?.brk || 5} min`, `Daily goal ${s.focus?.goal || 120} min`)}</div>
    <div class="tile">${th('list', 'Lists', '<button class="lnk" data-act="editList" data-id="">New list</button>')}
      ${lists().filter(l => l.id !== 'inbox').map(l => `<button class="srow" data-act="editList" data-id="${l.id}"><span class="sic"><span class="d" style="background:${l.color}"></span></span><span class="mid"><b>${esc(l.name)}</b><small>${open().filter(x => x.list === l.id).length} open</small></span>${I('chev', 16)}</button>`).join('') || '<div class="muted sm">No lists yet.</div>'}</div>
    <div class="tile">${th('down', 'Your data')}
      ${row('importTodos', 'move', 'Bring in tracker To-Dos', Gigs.email ? 'Copies your old To-Do tasks into Tasks, with lists for each area' : 'Connect Side Gigs first')}
      ${row('exportJson', 'down', 'Back up', 'Download tasks and habits as a file')}
      <label class="srow" style="cursor:pointer"><span class="sic">${I('up', 18)}</span><span class="mid"><b>Restore</b><small>From a Beres backup file</small></span><input type="file" id="importFile" accept="application/json,.json" style="display:none">${I('chev', 16)}</label>
      ${row('clearDone', 'broom', 'Clear completed', 'Remove finished one-off tasks older than 30 days')}
      ${row('keysSheet', 'key', 'Keyboard shortcuts', 'Press ? anywhere')}
      <a class="srow" href="classic/"><span class="sic">${I('ext', 18)}</span><span class="mid"><b>Old tracker</b><small>The previous design, for now</small></span>${I('chev', 16)}</a></div></div>`;
}
function moreSheet(){
  const L = HUB_CONFIG.links;
  const it = (attr, ic, l, sub, ext) => `<${attr.startsWith('href') ? 'a' : 'button'} class="mg" ${attr}><span class="mgi">${I(ic, 22)}${ext ? `<span class="muted">${I('ext', 12, 2)}</span>` : ''}</span><b>${l}</b><small>${sub}</small></${attr.startsWith('href') ? 'a' : 'button'}>`;
  openSheet(`<div class="shead"><h3>Everything</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div><div class="mgrid">
    ${it('data-act="tab" data-tab="focus"', 'timer', 'Focus', focusMinutes(today()) + 'm today')}
    ${it('data-act="tasksView" data-v="week"', 'cal', 'Upcoming', open().filter(x => x.due && x.due > today()).length + ' tasks')}
    ${it('data-act="tab" data-tab="settings"', 'gear', 'Settings', 'Reminders, data')}
    ${it(`href="${L.studio}"`, 'clap', 'Studio', 'Videos', 1)}${it(`href="${L.planner}"`, 'sprout', '2027', 'Year plan', 1)}${it(`href="${L.dompet}"`, 'wallet', 'Dompet', 'Money', 1)}
  </div><div class="muted sm" style="margin:12px 4px 0">Studio, 2027 and Dompet open in their own design.</div>`);
}
function acctPop(anchor){
  let el = $('#acctpop'); if (el){ el.remove(); return; }
  el = document.createElement('div'); el.id = 'acctpop'; el.className = 'pop';
  el.innerHTML = `<div class="ph2">${$('#avatar').innerHTML ? `<span class="av">${$('#avatar').innerHTML}</span>` : ''}<div><b>${esc(Store.name || 'Signed in')}</b><small>${esc(Store.email || '')}</small></div></div>
    <button data-act="tab" data-tab="settings">${I('gear', 16)}Settings</button><button data-act="keysSheet">${I('key', 16)}Keyboard shortcuts</button><a href="classic/">${I('ext', 16)}Old tracker</a><button class="danger" data-act="signOut">${I('out', 16)}Sign out</button>`;
  document.body.appendChild(el);
  const r = anchor.getBoundingClientRect(); el.style.top = (r.bottom + 8) + 'px'; el.style.right = (innerWidth - r.right) + 'px';
}
function keysSheet(){
  const k = (...ks) => `<span class="k">${ks.map(x => x === '–' ? '–' : `<kbd>${x}</kbd>`).join('')}</span>`;
  openSheet(`<div class="shead"><h3>Keyboard shortcuts</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <div class="keys"><h4>Anywhere</h4>${k('N')}<span>New task</span>${k('/')}<span>Search tasks</span>${k('1', '–', '5')}<span>Home · Tasks · Habits · Focus · Gigs</span>${k('W')}<span>Week board</span>${k('Esc')}<span>Close a panel</span>${k('?')}<span>Show this list</span>
      <h4>Focus page</h4>${k('F')}<span>Full-screen timer</span>${k('Space')}<span>Pause or resume</span>
      <h4>In quick add</h4>${k('Enter')}<span>Add, and keep typing the next one</span>
      <h4>With the mouse</h4><span class="k">Hover</span><span>A task shows Today · date · focus buttons</span><span class="k">Drag</span><span>Move a card to another day on the week board</span></div>`);
}

/* ---------- sign-in screens ---------- */
/* ---------- signed out: the sky landing ---------- */
const Sky = {
  // the sky follows the time of day
  phase(h = new Date().getHours()){ return h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 11 ? 'morning' : h >= 11 && h < 15 ? 'noon' : h >= 15 && h < 18 ? 'dusk' : 'night'; },
  hello(h = new Date().getHours()){ return h >= 4 && h < 11 ? 'Good morning' : h >= 11 && h < 15 ? 'Good afternoon' : h >= 15 && h < 19 ? 'Good evening' : 'Good night'; },
  html(){
    let stars = '';
    for (let i = 0; i < 70; i++) stars += `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 46).toFixed(1)}%;animation-delay:${(-Math.random() * 3).toFixed(2)}s;opacity:${(.3 + Math.random() * .7).toFixed(2)}"></i>`;
    const ph = new URLSearchParams(location.search).get('sky') || this.phase();
    return `<div class="sky" data-ph="${esc(ph)}" aria-hidden="true"><div class="stars">${stars}</div>
      <div class="cl" style="top:18%;width:140px;animation-duration:48s;animation-delay:-10s"></div><div class="cl" style="top:30%;width:90px;animation-duration:36s;animation-delay:-25s"></div><div class="cl" style="top:12%;width:200px;animation-duration:60s;animation-delay:-40s"></div>
      <div class="sun"></div>
      <svg class="hills" viewBox="0 0 1440 300" preserveAspectRatio="none"><path class="h1" d="M0 160 C240 90 420 200 720 140 S1200 70 1440 150 V300 H0Z"/><path class="h2" d="M0 220 C300 150 520 260 860 200 S1260 170 1440 220 V300 H0Z"/></svg></div>`;
  },
  clock(){ const d = new Date(), h = d.getHours(); return `${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d.getDay()]} · ${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`; },
  timers:[],
  stop(){ this.timers.forEach(t => { clearInterval(t); clearTimeout(t); }); this.timers = []; },
  start(text){
    this.stop();
    const ty = $('#skyType'), ck = $('#skyClock'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (ck) this.timers.push(setInterval(() => { ck.textContent = this.clock(); }, 15000));
    if (ty){
      if (still) ty.textContent = text;
      else { let i = 0; const iv = setInterval(() => { ty.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(iv); }, 65); this.timers.push(iv); }
    }
    document.querySelectorAll('.skylist .skr').forEach((el, k) => this.timers.push(setTimeout(() => el.classList.add('ok'), still ? 0 : 1400 + text.length * 65 + k * 700)));
  }
};
const GLOGO = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
const Auth = {
  shell(html, typed){
    document.body.classList.add('signedout');
    $('#app').innerHTML = `${Sky.html()}<div class="skywrap"><div class="skyclock" id="skyClock">${Sky.clock()}</div>
      <h1 class="skyh"><span id="skyType"></span><span class="cur"></span></h1>${html}</div>`;
    Sky.start(typed || '');
  },
  showLogin(){
    const last = Store.lastUser(), first = (last?.name || '').trim().split(/\s+/)[0];
    const row = (t, m) => `<div class="skr"><span class="cb">${I('check', 11, 3.2)}</span><span>${t}</span><em>${m}</em></div>`;
    this.shell(`<p class="skysub">${last ? 'Welcome back. Here’s what’s waiting for you today.' : 'Tasks, habits, focus, mail and side gigs in one place.'}</p>
      <div class="skylist">${row('Habits from My 2027', '2027')}${row('Today’s tasks', 'Tasks')}${row('Bills and subscriptions', 'Dompet')}</div>
      <button class="skybtn" data-act="googleSignIn">${GLOGO}Continue with Google</button>
      <p class="skyfine">Use the same Google account as Beres, Dompet and Mail. One sign-in opens every page.</p>`, `${Sky.hello()}${first ? ', ' + first : ''}.`);
  },
  showDenied(email){ this.shell(`<div class="skycard"><p><b>${esc(email)}</b> isn’t allowed. Add it to <code>dompet_members</code> in Supabase, then sign in again.</p><button class="skybtn" data-act="signOut">Use another account</button></div>`, 'Not on the list.'); },
  showProblem(msg){ this.shell(`<div class="skycard"><p>${esc(msg)}</p><div class="btnrow"><button class="btn" data-act="signOut">Sign out</button><button class="btn pri" data-act="reload">Try again</button></div></div>`, 'Can’t reach your tasks.'); },
  ready(){ Sky.stop(); document.body.classList.remove('signedout'); }
};

/* ---------- render ---------- */
function render(){
  if (Store.mode === 'loading' || document.body.classList.contains('signedout')) return;
  const tab = S.ui.tab, app = $('#app'), keepBanner = $('#banner')?.innerHTML || '';
  const focusIn = document.activeElement?.id, sel = focusIn === 'search' ? $('#search').selectionStart : null;
  app.dataset.view = tab;
  app.innerHTML = tab === 'home' ? viewHome() : tab === 'tasks' ? viewTasks() : tab === 'habits' ? viewHabits() : tab === 'focus' ? viewFocus() : tab === 'gigs' ? Gigs.view() : viewSettings();
  if ($('#banner')) $('#banner').innerHTML = keepBanner;
  paintShell();
  const inl = $('#inlineAdd');
  if (inl) inl.addEventListener('keydown', e => { if (e.key !== 'Enter' || !inl.value.trim()) return; const p = parseQuick(inl.value); if (!p.due && !inl.dataset.nodate) p.due = today(); if (inl.dataset.list && (!p.list || p.list === 'inbox')) p.list = inl.dataset.list; newTask(p); inl.value = ''; render(); $('#inlineAdd')?.focus(); toast('Added' + (p.due ? ' · ' + dayLabel(p.due) : '')); });
  const sr = $('#search');
  if (sr){ sr.addEventListener('input', () => { S.ui.search = sr.value; const pos = sr.selectionStart; render(); const n = $('#search'); if (n){ n.focus(); n.setSelectionRange(pos, pos); } }); if (focusIn === 'search'){ sr.focus(); if (sel != null) sr.setSelectionRange(sel, sel); } }
  const imp = $('#importFile'); if (imp) imp.addEventListener('change', importJson);
  Gigs.afterRender?.();
  paintTimer(); paintMini(); paintFs();
}
function afterLoad(){
  if (!S.items.settings) saveSettings({});
  const f = Focus.cur(); if (f && !f.paused && Focus.left(f) <= 0) put({...f, end:f.endsAt, done:true, spent:f.min, endsAt:null});
  Focus.loop(); render();
}
function openFromHash(){
  const h = location.hash.slice(1); if (!h || /access_token|error/.test(h)) return;
  history.replaceState(null, '', location.pathname);
  if (h.startsWith('task-')){ const id = h.slice(5); if (S.items[id]) taskSheet(id); }
  else if (['home','tasks','habits','focus','gigs','settings'].includes(h)){ S.ui.tab = h; render(); }
  else if (h === 'more'){ render(); moreSheet(); }
  else if (['today','upcoming','lists'].includes(h)){ S.ui.tab = 'tasks'; S.ui.tv = h === 'upcoming' ? 'week' : 'list'; render(); }
}
