/* Mail's Calendar: every linked account's Google calendars in one view, where events can be added, changed and deleted.
   Loaded before Mail's own script and uses its helpers (S, gm, connect, sheet, toast…) only once Mail has started. */
'use strict';
const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly';
const Cal = (() => {
  const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const HOUR = 48, LANE = 23;
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const plus = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const monday = s => plus(s, -((day(s).getDay() + 6) % 7));
  const first = s => s.slice(0, 8) + '01';
  const addMonth = (s, n) => { const d = day(first(s)); d.setMonth(d.getMonth() + n); return iso(d); };
  const hm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const short = s => { const d = day(s); return `${d.getDate()} ${MON[d.getMonth()].slice(0, 3)}`; };
  const long = s => { const d = day(s); return `${DAY[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`; };
  const phone = () => matchMedia('(max-width:899px)').matches;

  let lists = {};      // email -> [{id, name, on, main, hol}]
  let wins = {};       // email|calendar -> {from, to, ev: []}
  let view = 'month', at = today(), sel = today(), open = null, toNow = true;
  const st = {}, listed = new Set(), busy = new Set(), failed = {};
  let ready = false, last = 0, saveT;

  // ---------- which calendars show ----------
  const accts = () => S.set.accounts.map(a => a.email);
  const key = (a, c) => a + '|' + c;
  const pref = k => (S.set.calShow || {})[k];
  const acctOn = a => pref(a) !== false;
  const calOn = (a, c) => { const p = pref(key(a, c.id)); return p === undefined ? c.on : p; };
  const shown = (a, c) => acctOn(a) && calOn(a, c);
  function flip(k, v){ S.set.calShow = Object.assign({}, S.set.calShow, {[k]: v}); saveSettings(); ensure(); render(); }

  // ---------- Google ----------
  const base = 'https://www.googleapis.com/calendar/v3/';
  const get = (a, path, opt = {}) => DEMO ? CalDemo(a, path, opt) : gm(a, path, Object.assign({base}, opt));
  function why(e){
    if (e.message === 'needs-auth') return 'auth';
    const x = e.info || '';
    if (e.status === 403 && /SERVICE_DISABLED|accessNotConfigured/.test(x)) return 'api';
    if (e.status === 403 && /SCOPE_INSUFFICIENT|insufficientPermissions|insufficient authentication/i.test(x)) return 'scope';
    return '⚠ ' + e.message;
  }
  async function loadList(a){
    let out = [], page = '';
    do {
      const j = await get(a, 'users/me/calendarList?maxResults=250' + (page ? '&pageToken=' + encodeURIComponent(page) : ''));
      out = out.concat(j.items || []); page = j.nextPageToken || '';
    } while (page);
    lists[a] = out.filter(c => !c.deleted).map(c => ({id: c.id, name: c.primary ? 'Main calendar' : c.summaryOverride || c.summary || c.id, on: !!(c.selected || c.primary), main: !!c.primary, rw: /^(owner|writer)$/.test(c.accessRole), hol: /#(holiday|contacts)@/.test(c.id)}))
      .sort((x, y) => y.main - x.main || x.hol - y.hol || x.name.localeCompare(y.name));
    listed.add(a);
  }
  const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';
  function plain(html, max = 2000){
    const d = new DOMParser().parseFromString(String(html || '').replace(/<(br|\/p|\/li|\/div)\b[^>]*>/gi, '\n'), 'text/html');
    return d.body.textContent.replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
  }
  function tidy(a, c, e){
    if (e.status === 'cancelled' || e.eventType === 'workingLocation' || !e.start) return null;
    const all = !!e.start.date, s = all ? +day(e.start.date) : Date.parse(e.start.dateTime), z = all ? +day((e.end && e.end.date) || plus(e.start.date, 1)) : Date.parse((e.end && e.end.dateTime) || e.start.dateTime);
    const me = (e.attendees || []).find(x => x.self), video = ((e.conferenceData && e.conferenceData.entryPoints) || []).find(x => x.entryPointType === 'video');
    const mine = !e.organizer || e.organizer.self || e.guestsCanModify, usual = !e.eventType || e.eventType === 'default';
    return {k: (e.iCalUID || e.id) + '|' + s, a, c: c.id, cn: c.name, id: e.id, rid: e.recurringEventId || '', own: !!(c.rw && usual && mine && !e.locked), rm: !!(c.rw && usual && !e.locked), hol: c.hol || e.eventType === 'birthday', t: e.summary || (e.visibility === 'private' || !e.htmlLink ? 'Busy' : '(No title)'),
      all, s, e: z, d0: iso(new Date(s)), d1: iso(new Date(all || z - s >= 864e5 ? Math.max(s, z - 1) : s)),   // a late night belongs to the day it starts
      loc: e.location || '', desc: plain(e.description), url: safeUrl(e.htmlLink), meet: safeUrl(e.hangoutLink || (video && video.uri)),
      org: e.organizer && !e.organizer.self ? e.organizer.displayName || e.organizer.email || '' : '', me: me ? me.responseStatus : '', rep: !!e.recurringEventId,
      who: (e.attendees || []).filter(x => !x.resource).slice(0, 40).map(x => ({n: x.displayName || x.email, r: x.responseStatus, me: !!x.self}))};
  }
  async function loadWin(a, c, from, to){
    let ev = [], page = '';
    const q = `calendars/${encodeURIComponent(c.id)}/events?singleEvents=true&orderBy=startTime&maxResults=2500&timeMin=${encodeURIComponent(day(from).toISOString())}&timeMax=${encodeURIComponent(day(to).toISOString())}`;
    do {
      const j = await get(a, q + (page ? '&pageToken=' + encodeURIComponent(page) : ''));
      ev = ev.concat(j.items || []); page = j.nextPageToken || '';
    } while (page);
    wins[key(a, c.id)] = {from, to, ev: ev.map(e => tidy(a, c, e)).filter(Boolean)};
  }
  // Load whatever the current view still needs. `force` fetches it again.
  async function ensure(force){
    if (!S.set || S.page !== 'cal') return;
    const [f, t] = range(); let work = 0;
    if (force) for (const k in failed) delete failed[k];
    await Promise.all(accts().map(async a => {
      if (!acctOn(a) || busy.has(a) || (!force && failed[a])) return;
      const need = c => { const w = wins[key(a, c.id)]; return shown(a, c) && !failed[key(a, c.id)] && (!w || w.old || w.from > f || w.to < t); };
      if (!force && listed.has(a) && !lists[a].some(need)) return;
      busy.add(a); work++; render();
      try {
        if (force || !listed.has(a)) await loadList(a);
        if (force) lists[a].forEach(c => { const w = wins[key(a, c.id)]; if (w) w.old = 1; });
        await pool(lists[a].filter(need), 4, c => loadWin(a, c, plus(f, -31), plus(t, 45)).catch(e => { const y = why(e); if (y === 'auth' || y === 'scope' || y === 'api') throw e; failed[key(a, c.id)] = y; }));
        st[a] = null;
      } catch (e) { st[a] = why(e); failed[a] = 1; if (st[a] === 'scope') { lists[a] = []; } }
      busy.delete(a); render();
    }));
    if (!work) return;
    last = Date.now(); save();
    ensure();   // the view may have moved on while this was loading
  }
  function save(){ if (DEMO) return; clearTimeout(saveT); saveT = setTimeout(() => store('cal', {lists, wins}), 400); }
  function boot(){
    if (ready) return; ready = true;
    const c = DEMO ? null : load('cal', null);
    if (c) { lists = c.lists || {}; wins = c.wins || {}; Object.values(wins).forEach(w => { w.old = 1; }); }
    view = localStorage.getItem(K('calview')) || 'month';
  }
  function forget(a){ delete lists[a]; delete st[a]; delete failed[a]; listed.delete(a); for (const k of Object.keys(wins)) if (k.startsWith(a + '|')) delete wins[k]; save(); }
  function again(a){ delete st[a]; delete failed[a]; listed.delete(a); return ensure(); }

  // ---------- events on screen ----------
  function range(){
    if (view === 'week') { const m = monday(at); return [m, plus(m, 7)]; }
    const a = first(at), b = addMonth(at, 1);
    return view === 'list' ? [a, b] : [monday(a), plus(monday(plus(b, -1)), 7)];
  }
  // One entry per event: the same invite in two accounts, or the same holiday calendar in four, becomes one.
  const copy = (a, e) => ({a, me: e.me, cn: e.cn, c: e.c, id: e.id, rid: e.rid, own: e.own, rm: e.rm});
  function events(){
    const m = new Map();
    for (const a of accts()) for (const c of lists[a] || []) {
      if (!shown(a, c)) continue;
      for (const e of (wins[key(a, c.id)] || {ev: []}).ev) {
        const x = m.get(e.k);
        if (!x) m.set(e.k, Object.assign({}, e, {in: [copy(a, e)]}));
        else {
          if (!x.in.some(i => i.a === a)) x.in.push(copy(a, e)); else if (e.own && !x.in.some(i => i.own)) x.in[x.in.findIndex(i => i.a === a)] = copy(a, e);
          for (const f of ['meet', 'loc', 'desc', 'url']) x[f] = x[f] || e[f];
          if (x.t === 'Busy' && e.t !== 'Busy') x.t = e.t;
          if (e.who.length > x.who.length) x.who = e.who;
        }
      }
    }
    const l = [...m.values()];
    for (const e of l) { const rs = e.in.map(i => i.me).filter(Boolean); e.no = rs.length > 0 && rs.every(r => r === 'declined'); e.ask = !e.no && rs.length > 0 && !rs.includes('accepted'); }
    return l.sort((x, y) => (y.all - x.all) * (x.d0 === y.d0) || x.s - y.s || x.t.localeCompare(y.t));
  }
  const on = (l, d) => l.filter(e => e.d0 <= d && e.d1 >= d);
  const col = e => { const c = [...new Set(e.in.map(i => acctColor(i.a)))]; return e.hol ? '--c:#8d84a3;--c2:#8d84a3' : `--c:${c[0]};--c2:${c[1] || c[0]}`; };
  const cls = e => `${e.hol ? ' hol' : ''}${e.no ? ' no' : ''}${e.ask ? ' ask' : ''}${open === e.k ? ' sel' : ''}${e.e < Date.now() ? ' past' : ''}`;
  const names = e => e.in.map(i => acctShort(i.a)).join(', ');
  const when = e => e.all ? (e.d0 === e.d1 ? 'All day' : `${short(e.d0)} to ${short(e.d1)}`) : e.d0 === e.d1 ? `${hm(e.s)} to ${hm(e.e)}` : `${short(e.d0)} ${hm(e.s)} to ${short(e.d1)} ${hm(e.e)}`;
  const tip = e => esc(`${e.t}\n${when(e)}\n${e.hol ? e.cn : names(e)}`);
  const chip = (e, style, inner) => `<button class="cev${e.all || e.d0 !== e.d1 ? ' bar' : ''}${cls(e)}" data-cev="${esc(e.k)}" style="${col(e)};${style}" title="${tip(e)}">${inner}</button>`;

  function laneUp(l, days){
    const used = days.map(() => []), out = [];
    const span = e => e.all || e.d0 !== e.d1;
    const xs = l.filter(e => e.d0 <= days[days.length - 1] && e.d1 >= days[0]).sort((x, y) => span(y) - span(x) || (span(x) ? x.d0.localeCompare(y.d0) || y.d1.localeCompare(x.d1) : 0) || x.s - y.s);
    for (const e of xs) {
      const i = Math.max(0, days.indexOf(e.d0)), jj = days.indexOf(e.d1), j = jj < 0 ? days.length - 1 : jj;
      let n = 0; while (used.slice(i, j + 1).some(u => u[n])) n++;
      for (let d = i; d <= j; d++) used[d][n] = 1;
      out.push({e, i, j, n});
    }
    return {out, tall: used.map(u => u.length)};
  }
  function monthHTML(l, h){
    const [f, t] = range(), weeks = []; for (let d = f; d < t; d = plus(d, 7)) weeks.push(d);
    const N = Math.max(1, Math.floor((h / weeks.length - 36) / LANE)), now = today(), m = at.slice(0, 7);
    return `<div class="cmonth"><div class="cdow">${DAY.slice(1).concat(DAY[0]).map(d => `<span>${d.slice(0, 3)}</span>`).join('')}</div><div class="cweeks">${weeks.map(w => {
      const days = Array.from({length: 7}, (_, i) => plus(w, i)), {out, tall} = laneUp(l, days), cut = tall.map(n => n > N ? N - 1 : N), more = days.map(() => 0);
      let evs = '';
      for (const x of out) {
        let hide = false; for (let d = x.i; d <= x.j; d++) if (x.n >= cut[d]) hide = true;
        if (hide) { for (let d = x.i; d <= x.j; d++) more[d]++; continue; }
        const span = x.e.all || x.e.d0 !== x.e.d1;
        evs += chip(x.e, `grid-column:${x.i + 1}/${x.j + 2};grid-row:${x.n + 2}`, `${span ? '' : `<time>${hm(x.e.s)}</time>`}<span>${esc(x.e.t)}</span>`);
      }
      return `<div class="cweek">${days.map((d, i) => {
        const dots = on(l, d).filter(e => !e.no).slice(0, 4);
        return `<button class="cday${d.slice(0, 7) !== m ? ' out' : ''}${d === now ? ' now' : ''}${d === sel ? ' on' : ''}${i > 4 ? ' we' : ''}${on(l, d).some(e => e.hol && /#holiday@/.test(e.c)) ? ' off' : ''}" data-cday="${d}" aria-label="${long(d)}, ${on(l, d).length} events" style="grid-column:${i + 1}/${i + 2}"><b>${+d.slice(8)}</b><span class="cdots">${dots.map(e => `<i style="${col(e)}"></i>`).join('')}</span></button>`;
      }).join('')}${evs}${more.map((n, i) => n ? `<button class="cmore" data-cday="${days[i]}" style="grid-column:${i + 1};grid-row:${N + 1}">${n} more</button>` : '').join('')}</div>`;
    }).join('')}</div></div>`;
  }
  function columns(xs){   // side by side when times overlap
    const out = []; let grp = [], end = 0;
    const flush = () => { const n = Math.max(0, ...grp.map(g => g.c)) + 1; grp.forEach(g => { g.n = n; }); out.push(...grp); grp = []; };
    for (const x of xs) {
      if (grp.length && x.s >= end) flush();
      if (!grp.length) end = 0;
      let c = 0; while (grp.some(g => g.c === c && g.z > x.s)) c++;
      grp.push(Object.assign(x, {c})); end = Math.max(end, x.z);
    }
    flush(); return out;
  }
  function weekHTML(l){
    const [f] = range(), days = Array.from({length: 7}, (_, i) => plus(f, i)), now = today();
    const span = e => e.all || e.e - e.s >= 864e5, {out, tall} = laneUp(l.filter(span), days), top = Math.max(0, ...tall);
    return `<div class="cwk"><div class="cwh"><span></span>${days.map(d => `<button class="${d === now ? 'now' : ''}${d === sel ? ' on' : ''}" data-cday="${d}">${DAY[day(d).getDay()].slice(0, 3)}<b>${+d.slice(8)}</b></button>`).join('')}</div>
      ${top ? `<div class="cwa" style="grid-template-rows:repeat(${top},${LANE}px)"><em>All day</em>${out.map(x => chip(x.e, `grid-column:${x.i + 2}/${x.j + 3};grid-row:${x.n + 1}`, `<span>${esc(x.e.t)}</span>`)).join('')}</div>` : ''}
      <div class="cwb"><div class="cwt" style="height:${24 * HOUR}px"><div class="chrs">${Array.from({length: 23}, (_, i) => `<span style="top:${(i + 1) * HOUR}px">${pad(i + 1)}:00</span>`).join('')}</div>${days.map(d => {
        const a = +day(d), b = +day(plus(d, 1));
        const xs = columns(l.filter(e => !span(e) && e.s < b && (e.e > a || e.s >= a)).map(e => { const s = Math.max(e.s, a), z = Math.max(Math.min(e.e, b), s + 28 * 6e4); return {e, s, z}; }));
        return `<div class="cwd${d === now ? ' now' : ''}" data-cday="${d}">${xs.map(x => { const h = (x.z - x.s) / 36e5 * HOUR - 2; return chip(x.e, `top:${(x.s - a) / 36e5 * HOUR}px;height:${h}px;left:calc(${x.c / x.n * 100}% + 2px);width:calc(${100 / x.n}% - 4px)`, `<span>${esc(x.e.t)}</span>${h > 34 && x.n === 1 ? `<time>${hm(x.e.s)} to ${hm(x.e.e)}</time>` : ''}`).replace('cev', h > 34 ? 'cev tall' : 'cev'); }).join('')}${d === now ? `<i class="cnow" style="top:${(Date.now() - a) / 36e5 * HOUR}px"></i>` : ''}</div>`;
      }).join('')}</div></div></div>`;
  }
  const row = e => `<button class="cli${cls(e)}" data-cev="${esc(e.k)}" style="${col(e)}">${e.all || e.d0 !== e.d1 ? '<time class="ad">All day</time>' : `<time>${hm(e.s)}<small>${hm(e.e)}</small></time>`}<i></i><span class="ctx"><b>${esc(e.t)}</b><small>${e.hol ? `<span>${esc(e.cn)}</span>` : e.in.map(i => `<span class="cwho"><u style="background:${acctColor(i.a)}"></u>${esc(acctShort(i.a))}</span>`).join('')}${e.loc ? `<span class="cloc">${esc(e.loc)}</span>` : ''}${e.ask ? '<span class="cask">Not answered yet</span>' : e.no ? '<span>Declined</span>' : ''}</small></span></button>`;
  function listHTML(l){
    let [f, t] = range(), h = ''; const now = today();
    if (view === 'list' && at.slice(0, 7) === now.slice(0, 7)) f = now;
    for (let d = f; d < t; d = plus(d, 1)) { const xs = on(l, d); if (xs.length) h += `<section><h3 class="${d === now ? 'now' : ''}">${long(d)}${d === now ? '<em>Today</em>' : ''}</h3>${xs.map(row).join('')}</section>`; }
    return `<div class="clist">${h || `<div class="cempty"><i class="fa-regular fa-calendar"></i>${busy.size ? 'Loading your calendars' : 'Nothing planned here.'}</div>`}</div>`;
  }
  function dayHTML(l){
    const xs = on(l, sel), now = today();
    const nx = l.filter(e => !e.no && !e.hol && e.d0 > sel && e.s > Date.now()).slice(0, 1)[0];
    return `<div class="cdh"><h2>${long(sel)}</h2><p>${sel === now ? 'Today · ' : sel === plus(now, 1) ? 'Tomorrow · ' : ''}${xs.length ? `${xs.length} event${xs.length === 1 ? '' : 's'}` : 'Nothing planned'}</p></div>${xs.map(row).join('')}
      ${nx && !xs.length ? `<h3 class="cnx">Next, on ${long(nx.d0)}</h3>${row(nx)}` : ''}
      <button class="btn ghost cadd" data-cact="new"><i class="fa-solid fa-plus"></i>Add event</button>`;
  }
  const ANS = {accepted: ['Going', 'fa-check'], declined: ['Not going', 'fa-xmark'], tentative: ['Maybe', 'fa-question'], needsAction: ['No answer yet', 'fa-minus']};
  function openHTML(e){
    const link = e.url ? e.url + (/[?&]authuser=/.test(e.url) ? '' : (e.url.includes('?') ? '&' : '?') + 'authuser=' + encodeURIComponent(e.in[0].a)) : '';
    const line = (ic, h) => `<div class="cln"><i class="${ic}"></i><div>${h}</div></div>`;
    return `<div class="cop" style="${col(e)}"><h2>${esc(e.t)}</h2>
      ${line('fa-regular fa-clock', `${e.d0 === e.d1 ? long(e.d0) : `${long(e.d0)} to ${long(e.d1)}`}<small>${e.all ? 'All day' : `${hm(e.s)} to ${hm(e.e)}`}${e.rep ? ', repeats' : ''}</small>`)}
      ${e.meet ? `<a class="btn" target="_blank" rel="noopener" href="${esc(e.meet)}"><i class="fa-solid fa-video"></i>Join the call</a>` : ''}
      ${e.loc ? line('fa-solid fa-location-dot', /^https?:\/\//.test(e.loc) ? linkify(esc(e.loc)).replace(/<a /g, '<a target="_blank" rel="noopener" ') : `<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.loc)}">${esc(e.loc)}</a>`) : ''}
      ${line('fa-regular fa-calendar', e.in.map(i => `<div class="cin"><u style="background:${e.hol ? '#8d84a3' : acctColor(i.a)}"></u><span>${esc(i.a)}<small>${esc(i.cn)}${i.me ? ' · ' + ANS[i.me][0] : ''}</small></span></div>`).join(''))}
      ${e.who.length > 1 ? line('fa-solid fa-user-group', `${e.who.length} guests${e.org ? `<small>Invited by ${esc(e.org)}</small>` : ''}<div class="cgs">${e.who.map(w => `<span title="${ANS[w.r] ? ANS[w.r][0] : ''}"><i class="fa-solid ${ANS[w.r] ? ANS[w.r][1] : 'fa-minus'} r-${esc(w.r)}"></i>${esc(w.n)}</span>`).join('')}</div>`) : ''}
      ${e.desc ? line('fa-solid fa-align-left', `<div class="cds">${linkify(esc(e.desc)).replace(/<a /g, '<a target="_blank" rel="noopener" ')}</div>`) : ''}
      ${e.in.some(i => i.own) ? `<div class="cdo"><button class="btn" data-cedit="${esc(e.k)}"><i class="fa-solid fa-pen"></i>Edit</button><button class="btn ghost" data-cdel="${esc(e.k)}"><i class="fa-regular fa-trash-can"></i>Delete</button></div>` : e.in.some(i => i.rm) ? `<div class="cdo"><button class="btn ghost" data-cdel="${esc(e.k)}"><i class="fa-regular fa-trash-can"></i>Remove from my calendar</button></div>` : ''}
      ${link ? `<a class="clink" target="_blank" rel="noopener" href="${esc(link)}"><i class="fa-solid fa-arrow-up-right-from-square"></i>Open in Google Calendar</a>` : ''}</div>`;
  }
  function askHTML(){
    const by = k => accts().filter(a => acctOn(a) && st[a] === k), btn = a => `<button class="btn sm" data-reconnect="${esc(a)}">${esc(acctShort(a))}</button>`;
    const sc = by('scope'), au = by('auth'), ap = by('api'), er = accts().filter(a => acctOn(a) && String(st[a] || '').startsWith('⚠')); let h = '';
    if (ap.length) h += `<div class="banner"><span class="grow">Google Calendar isn’t switched on for this app yet. Turn it on once in Google Cloud, then try again after a minute or two.</span><a class="btn sm" target="_blank" rel="noopener" href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com">Turn it on</a><button class="btn sm ghost" data-cact="refresh">Try again</button></div>`;
    if (sc.length) h += `<div class="banner"><span class="grow">Allow calendar access once for each account. Mail uses it to show, add and change your events.</span>${sc.map(btn).join('')}</div>`;
    if (au.length) h += `<div class="banner warn"><span class="grow">Reconnect to load ${au.length > 1 ? 'these calendars' : 'this calendar'}.</span>${au.map(btn).join('')}</div>`;
    if (er.length) h += `<div class="banner warn"><span class="grow">${esc(acctShort(er[0]))}: ${esc(st[er[0]].slice(2))}</span><button class="btn sm" data-cact="refresh">Try again</button></div>`;
    return h;
  }

  // ---------- drawing ----------
  const pageSwitch = c => `<div class="seg cswitch ${c}"><button class="${S.page === 'cal' ? '' : 'on'}" data-cpage="mail" title="Mail (C)"><i class="fa-regular fa-envelope"></i><span>Mail</span></button><button class="${S.page === 'cal' ? 'on' : ''}" data-cpage="cal" title="Calendar (C)"><i class="fa-regular fa-calendar"></i><span>Calendar</span></button></div>`;
  function sideHTML(){
    const box = (k, v, c, name, x = '') => `<button class="nav ccal${x}" data-cflip="${esc(k)}" data-v="${v ? 0 : 1}" role="checkbox" aria-checked="${v}" style="--c:${c}"><span class="cbx${v ? ' on' : ''}"><i class="fa-solid fa-check"></i></span><span class="nm">${esc(name)}</span></button>`;
    let h = pageSwitch('') + '<h3>Accounts</h3>';
    for (const a of accts()) {
      const l = lists[a] || [], bad = st[a] === 'scope' ? 'allow' : st[a] === 'auth' ? 'reconnect' : '';
      h += box(a, acctOn(a), acctColor(a), acctShort(a)).replace('</button>', bad ? `<span class="warn">${bad}</span></button>` : busy.has(a) ? '<i class="fa-solid fa-circle-notch fa-spin cspin"></i></button>' : '</button>');
      if (acctOn(a) && l.length > 1) h += l.map(c => box(key(a, c.id), calOn(a, c), c.hol ? '#8d84a3' : acctColor(a), c.name, ' csub')).join('');
    }
    if (!accts().length) h += '<button class="nav" data-act="add"><span class="em"><i class="fa-solid fa-plus"></i></span><span class="nm muted">Add Gmail account</span></button>';
    h += '<div class="grow"></div><button class="nav" data-act="settings"><span class="em"><i class="fa-solid fa-gear"></i></span><span class="nm">Settings</span></button>';
    if (DEMO) h += '<div class="sub" style="padding:8px 10px;font-size:12px">Demo mode: pretend events, nothing leaves this page.</div>';
    return h;
  }
  function title(){
    const [f, t] = range(), z = plus(t, -1), a = day(f), b = day(z);
    if (view !== 'week') return `${MON[+at.slice(5, 7) - 1]} ${at.slice(0, 4)}`;
    return a.getMonth() === b.getMonth() ? `${a.getDate()} to ${b.getDate()} ${MON[b.getMonth()]}` : `${short(f)} to ${short(z)}`;
  }
  function headHTML(l){
    const [f, t] = view === 'week' ? range() : [first(at), addMonth(at, 1)], n = l.filter(e => e.d0 < t && e.d1 >= f && !e.hol && !e.no).length, k = accts().filter(acctOn).length;
    return `${pageSwitch('mtop')}<div class="ctop"><button class="sidetog" data-act="side" title="${S.sideShut ? 'Show' : 'Hide'} calendars ([)"><i class="fa-solid fa-table-columns"></i></button><div class="ctt"><h1>${title()}</h1><div class="stats"><span class="st"><i class="fa-regular fa-calendar"></i><b>${n}</b> event${n === 1 ? '' : 's'}</span><span class="st"><i class="fa-regular fa-user"></i><b>${k}</b> account${k === 1 ? '' : 's'}</span></div></div>
      <button class="btn cnew" data-cact="new" title="New event (N)"><i class="fa-solid fa-plus"></i><span>New event</span></button><div class="cnav"><button class="iconbtn" data-cact="prev" title="Back (←)" aria-label="Back"><i class="fa-solid fa-chevron-left"></i></button><button class="iconbtn" data-cact="today" title="Today (T)">Today</button><button class="iconbtn" data-cact="next" title="Forward (→)" aria-label="Forward"><i class="fa-solid fa-chevron-right"></i></button></div>
      <div class="seg cviews">${[['month', 'Month'], ['week', 'Week'], ['list', 'List']].map(([v, n]) => `<button class="${view === v ? 'on' : ''}" data-cview="${v}" title="${n} (${n[0]})">${n}</button>`).join('')}</div>
      <button class="iconbtn cref" data-cact="refresh" title="Refresh (R)" aria-label="Refresh" ${busy.size ? 'disabled' : ''}><i class="fa-solid fa-rotate-right${busy.size ? ' fa-spin' : ''}"></i></button></div>
      ${accts().length > 1 ? `<div class="chips mtop">${accts().map(a => `<button class="chip${acctOn(a) ? '' : ' coff'}" data-cflip="${esc(a)}" data-v="${acctOn(a) ? 0 : 1}" aria-pressed="${acctOn(a)}"><span class="dot" style="--c:${acctColor(a)}"></span>${esc(acctShort(a))}</button>`).join('')}</div>` : ''}${askHTML()}`;
  }
  const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; return true; } };
  function paint(app){
    boot();
    put(app.querySelector('.side'), sideHTML());
    const box = app.querySelector('.cal'), l = events();
    if (!box.firstChild) box.innerHTML = '<div class="chead"></div><div class="cbody"><div class="cgrid"></div><aside class="cpanel"></aside></div>';
    put(box.querySelector('.chead'), headHTML(l));
    const g = box.querySelector('.cgrid'), sc = g.querySelector('.cwb'), y = sc ? sc.scrollTop : 0;
    const wide = !phone(), mode = view === 'list' || (view === 'week' && !wide) ? 'list' : view;
    box.dataset.v = mode;
    if (put(g, mode === 'list' ? listHTML(l) : mode === 'week' ? weekHTML(l) : monthHTML(l, wide ? g.clientHeight - 34 : 6 * 52)) && mode === 'week') g.querySelector('.cwb').scrollTop = toNow || !sc ? Math.max(0, (Math.min(new Date().getHours() - 1.5, 7.75)) * HOUR) : y;
    toNow = false;
    const e = open && l.find(x => x.k === open); if (open && !e) open = null;
    put(box.querySelector('.cpanel'), e && wide ? `<button class="iconbtn cback" data-cact="back"><i class="fa-solid fa-chevron-left"></i>${short(sel)}</button>${openHTML(e)}` : dayHTML(l));
    paintKeys();
  }
  function go(p){
    S.page = p === 'cal' ? 'cal' : 'mail'; open = null;
    history.replaceState(history.state, '', location.pathname + location.search + (S.page === 'cal' ? '#calendar' : ''));
    toNow = true; render(); if (S.page === 'cal') ensure(); scrollTo(0, 0);
  }
  function move(n){ at = view === 'week' ? plus(at, 7 * n) : addMonth(at, n); const t = today(), [f, z] = view === 'week' ? range() : [first(at), addMonth(at, 1)]; sel = t >= f && t < z ? t : f; open = null; render(); ensure(); }
  function setView(v){ view = v; localStorage.setItem(K('calview'), v); at = sel; open = null; toNow = true; render(); ensure(); }
  function toToday(){ at = sel = today(); open = null; toNow = true; render(); ensure(); }
  function pick(d){ sel = d; open = null; if (view === 'month' && d.slice(0, 7) !== at.slice(0, 7)) { at = d; ensure(); } render(); }
  function show(k, from){
    const e = events().find(x => x.k === k); if (!e) return;
    if (phone()) { sheet('Event', openHTML(e)); return; }
    open = k; if (from && (sel < e.d0 || sel > e.d1)) sel = e.d0 < range()[0] ? range()[0] : e.d0; render();
  }

  // ---------- add, change, delete ----------
  let F = null;
  const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  const mails = s => [...new Set(String(s).toLowerCase().split(/[\s,;]+/).filter(Boolean))];
  const evPath = (c, id = '') => `calendars/${encodeURIComponent(c)}/events${id ? '/' + encodeURIComponent(id) : ''}`;
  const half = n => pad(Math.floor(n)) + ':' + (n % 1 ? '30' : '00');
  function timeSel(id, v, label){
    const o = Array.from({length: 96}, (_, i) => pad(i >> 2) + ':' + pad(i % 4 * 15)); if (!o.includes(v)) { o.push(v); o.sort(); }
    return `<select id="${id}" class="ctm" aria-label="${label}">${o.map(x => `<option${x === v ? ' selected' : ''}>${x}</option>`).join('')}</select>`;
  }
  const REPEAT = [['', 'Does not repeat'], ['FREQ=DAILY', 'Every day'], ['FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', 'Every weekday'], ['FREQ=WEEKLY', 'Every week'], ['FREQ=MONTHLY', 'Every month'], ['FREQ=YEARLY', 'Every year']];
  const sw = (id, v, label) => `<label class="cfs"><span>${label}</span><span class="switch"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}><span></span></span></label>`;
  function formHTML(v){
    const cals = accts().map(a => [a, (lists[a] || []).filter(c => c.rw)]).filter(x => x[1].length);
    return `<form class="cform" autocomplete="off"><input type="text" id="ceT" class="cftitle" placeholder="What’s happening?" value="${esc(v.t)}" aria-label="Title">
      ${F.rid ? `<div class="seg" id="ceWhich"><button type="button" class="on" data-which="one">This event only</button><button type="button" data-which="all">All in the series</button></div>` : ''}
      <div class="cfw"><div class="field">${Dates.field('ceD0', v.d0, {label: 'Starts', next: 1})}</div>${timeSel('ceH0', v.h0, 'Start time')}<em>to</em><div class="field">${Dates.field('ceD1', v.d1, {label: 'Ends', next: 1})}</div>${timeSel('ceH1', v.h1, 'End time')}</div>
      ${sw('ceAll', v.all, 'All day')}
      ${F.rid ? '' : `<label class="cfl"><span>Repeats</span><select id="ceR">${REPEAT.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>`}
      <label class="cfl"><span>Calendar</span>${F.id ? `<b>${esc(F.cn)}, ${esc(F.a)}</b>` : `<select id="ceC">${cals.map(([a, l]) => `<optgroup label="${esc(a)}">${l.map(c => `<option value="${esc(key(a, c.id))}"${key(a, c.id) === v.cal ? ' selected' : ''}>${esc(l.length > 1 || cals.length === 1 ? `${acctShort(a)}: ${c.name}` : acctShort(a))}</option>`).join('')}</optgroup>`).join('')}</select>`}</label>
      <label class="cfl"><span>Place</span><input type="text" id="ceL" value="${esc(v.loc)}" placeholder="Address or link"></label>
      <label class="cfl"><span>Guests</span><input type="text" id="ceG" value="${esc(v.guests)}" placeholder="Emails, with commas between" ${F.many ? 'disabled title="Too many guests to edit here"' : ''}></label>
      <label class="cfl top"><span>Notes</span><textarea id="ceN" rows="3">${esc(v.desc)}</textarea></label>
      ${F.meet ? '' : sw('ceM', false, 'Add a Google Meet link')}
      <div id="ceMailW">${sw('ceMail', true, 'Email the guests about this')}</div>
      <div class="cfe" role="alert"></div>
      <div class="cfb"><button type="button" class="btn ghost" data-act="closesheet">Cancel</button><button class="btn" id="ceSave">${F.id ? 'Save' : 'Add event'}</button></div></form>`;
  }
  const val = id => { const x = document.getElementById(id); return x ? (x.type === 'checkbox' ? x.checked : x.value) : undefined; };
  const readForm = () => ({t: val('ceT').trim(), all: val('ceAll'), d0: val('ceD0'), d1: val('ceD1'), h0: val('ceH0'), h1: val('ceH1'), loc: val('ceL').trim(), guests: mails(val('ceG')).join(', '), desc: val('ceN')});
  const stamp = (d, h) => { const [H, M] = h.split(':'), x = day(d); x.setHours(+H, +M); return +x; };
  function showForm(title, v){
    const sh = sheet(title, formHTML(v)); sh.classList.add('cfsheet');
    F.init = JSON.stringify(readForm()); F.which = 'one';
    let len = stamp(v.d1, v.h1) - stamp(v.d0, v.h0);
    const setDate = (id, d) => { const x = document.getElementById(id); if (x.value === d) return; x.closest('.field').innerHTML = Dates.field(id, d, {label: id === 'ceD0' ? 'Starts' : 'Ends', next: 1}); };
    const setTime = (id, h) => { document.getElementById(id).outerHTML = timeSel(id, h, id === 'ceH0' ? 'Start time' : 'End time'); };
    const look = () => { sh.querySelector('.cform').classList.toggle('allday', val('ceAll')); sh.querySelector('#ceMailW').hidden = !mails(val('ceG')).length && !(F.was || []).length; };
    look();
    sh.addEventListener('input', e => {
      const id = e.target.id; sh.querySelector('.cfe').textContent = '';
      if (id === 'ceD0' || id === 'ceH0') { const z = new Date(stamp(val('ceD0'), val('ceH0')) + len); setDate('ceD1', iso(z)); setTime('ceH1', hm(+z)); }
      if (id === 'ceD1' || id === 'ceH1') len = Math.max(9e5, stamp(val('ceD1'), val('ceH1')) - stamp(val('ceD0'), val('ceH0')));
      look();
    });
    sh.addEventListener('click', e => { const b = e.target.closest('[data-which]'); if (!b) return; F.which = b.dataset.which; sh.querySelectorAll('[data-which]').forEach(x => x.classList.toggle('on', x === b)); });
    // A stray click beside the form shouldn't throw away what was typed
    sh.parentNode.addEventListener('click', e => { if (e.target === sh.parentNode && JSON.stringify(readForm()) !== F.init) e.stopImmediatePropagation(); }, true);
    sh.querySelector('form').addEventListener('submit', e => { e.preventDefault(); submit(sh); });
    if (!phone() || !F.id) sh.querySelector('#ceT').focus();
  }
  function openForm({d, h}){
    const cals = accts().flatMap(a => (lists[a] || []).filter(c => c.rw).map(c => ({k: key(a, c.id), a, c})));
    if (!cals.length) return toast(busy.size ? 'Your calendars are still loading' : '⚠ Allow calendar access for an account first');
    const at0 = h === undefined ? (d === today() ? Math.min(22, new Date().getHours() + 1) : 9) : h;
    const last = localStorage.getItem(K('calnew')), cal = (cals.find(x => x.k === last) || cals.find(x => x.c.main && acctOn(x.a)) || cals[0]).k;
    F = {};
    const z = at0 + 1 >= 24 ? {d1: plus(d, 1), h1: half(at0 + 1 - 24)} : {d1: d, h1: half(at0 + 1)};
    showForm('<i class="fa-regular fa-calendar-plus"></i>New event', Object.assign({t: '', all: false, d0: d, h0: half(at0), loc: '', guests: '', desc: '', cal}, z));
  }
  async function openEdit(k){
    const e = events().find(x => x.k === k), i = e && e.in.find(x => x.own); if (!i) return;
    let g; try { g = await get(i.a, evPath(i.c, i.id)); } catch (x) { return toast('⚠ Couldn’t open that event: ' + x.message); }
    const who = (g.attendees || []).filter(x => !x.self && !x.resource), all = !!g.start.date;
    const s = all ? null : new Date(g.start.dateTime), z = all ? null : new Date(g.end.dateTime);
    F = {id: i.id, a: i.a, c: i.c, cn: i.cn, rid: i.rid, g, meet: !!(g.hangoutLink || g.conferenceData), many: !!g.attendeesOmitted, was: who, notes: plain(g.description, 1e5)};
    showForm('<i class="fa-solid fa-pen"></i>Edit event', {t: g.summary || '', all, d0: all ? g.start.date : iso(s), d1: all ? plus(g.end.date, -1) : iso(z), h0: all ? '09:00' : hm(+s), h1: all ? '10:00' : hm(+z), loc: g.location || '', guests: who.map(x => x.email.toLowerCase()).join(', '), desc: F.notes});
  }
  const slot = (v, patch) => {
    const x = patch ? {dateTime: null, timeZone: null} : {}, y = patch ? {date: null} : {};
    return v.all ? {start: Object.assign({date: v.d0}, x), end: Object.assign({date: plus(v.d1, 1)}, x)}
      : {start: Object.assign({dateTime: new Date(stamp(v.d0, v.h0)).toISOString(), timeZone: zone()}, y), end: Object.assign({dateTime: new Date(stamp(v.d1, v.h1)).toISOString(), timeZone: zone()}, y)};
  };
  async function submit(sh){
    const v = readForm(), old = JSON.parse(F.init), say = m => { sh.querySelector('.cfe').textContent = m; }, btn = sh.querySelector('#ceSave');
    if (!v.t) { say('Give the event a name first.'); return sh.querySelector('#ceT').focus(); }
    if (v.all ? v.d1 < v.d0 : stamp(v.d1, v.h1) <= stamp(v.d0, v.h0)) return say('It ends before it starts. Pick a later end.');
    const guests = mails(v.guests), wrong = guests.find(x => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)); if (wrong) return say(`“${wrong}” isn’t an email address.`);
    const [a, c] = F.id ? [F.a, F.c] : (k => { const i = k.indexOf('|'); return [k.slice(0, i), k.slice(i + 1)]; })(val('ceC'));
    const all = F.rid && F.which === 'all', timed = ['all', 'd0', 'd1'].concat(v.all ? [] : ['h0', 'h1']).some(f => v[f] !== old[f]), rule = val('ceR'), body = {};
    if (all && timed && (v.all || old.all || v.d0 !== old.d0)) return say('Moving to another day works for “This event only”. For the whole series you can change the time, name and details.');
    if (!F.id || v.t !== old.t) body.summary = v.t;
    if (F.id ? v.loc !== old.loc : v.loc) body.location = v.loc;
    if (F.id ? v.desc !== old.desc : v.desc) body.description = v.desc;
    if (F.id ? v.guests !== old.guests : guests.length) {
      const had = F.id ? F.g.attendees || [] : [], self = had.length ? [] : c === a ? [{email: a, responseStatus: 'accepted'}] : [];
      body.attendees = guests.length ? self.concat(had.filter(x => x.self || x.resource || guests.includes(x.email.toLowerCase())), guests.filter(m => m !== a && !had.some(x => x.email.toLowerCase() === m)).map(email => ({email}))) : had.filter(x => x.resource);
    }
    if (!F.id || (timed && !all)) Object.assign(body, slot(v, !!F.id));
    if (rule) { body.recurrence = ['RRULE:' + rule]; if (!body.start) Object.assign(body, slot(v, true)); }
    if (val('ceM')) body.conferenceData = {createRequest: {requestId: uid() + uid(), conferenceSolutionKey: {type: 'hangoutsMeet'}}};
    if (F.id && !timed && !Object.keys(body).length) return closeSheet();
    const q = `?conferenceDataVersion=1&sendUpdates=${(guests.length || (F.was || []).length) && val('ceMail') ? 'all' : 'none'}`;
    btn.disabled = true; btn.textContent = 'Saving';
    try {
      if (!F.id) {
        body.id = Array.from(crypto.getRandomValues(new Uint8Array(20)), x => (x % 32).toString(32)).join('');   // our own id, so a retry can't add it twice
        await get(a, evPath(c) + q, {method: 'POST', body}).catch(e => { if (e.status !== 409) throw e; });
        localStorage.setItem(K('calnew'), key(a, c));
        if (!shown(a, {id: c, on: true})) S.set.calShow = Object.assign({}, S.set.calShow, {[a]: true, [key(a, c)]: true});
      } else {
        if (all && timed) {   // the series keeps its own first day; only the clock time and length change
          const m = await get(a, evPath(c, F.rid)), s = Date.parse(m.start.dateTime) + stamp(v.d0, v.h0) - stamp(old.d0, old.h0), n = stamp(v.d1, v.h1) - stamp(v.d0, v.h0), tz = m.start.timeZone || zone();
          body.start = {dateTime: new Date(s).toISOString(), timeZone: tz}; body.end = {dateTime: new Date(s + n).toISOString(), timeZone: tz};
        }
        await get(a, evPath(c, all ? F.rid : F.id) + q, {method: 'PATCH', body});
      }
    } catch (e) { btn.disabled = false; btn.textContent = F.id ? 'Save' : 'Add event'; return say(oops(a, e)); }
    closeSheet(); toast(F.id ? 'Event saved' : 'Event added'); open = null; at = sel = v.d0; stale();
  }
  function oops(a, e){
    const y = why(e);
    if (y === 'scope') { st[a] = 'scope'; render(); return `Google hasn’t allowed changes for ${a} yet. Close this and press the button for that account at the top.`; }
    if (y === 'auth') return `${a} needs a reconnect first.`;
    if (y === 'api') return 'Google Calendar isn’t switched on for this app yet.';
    return 'Google didn’t save it: ' + e.message;
  }
  function stale(){ for (const k in wins) wins[k].old = 1; for (const k in failed) if (k.includes('|')) delete failed[k]; render(); ensure(); }
  function askDelete(k){
    const e = events().find(x => x.k === k); if (!e) return;
    const own = e.in.find(i => i.own), xs = own ? [own] : e.in.filter(i => i.rm), n = own ? e.who.filter(w => !w.me).length : 0; if (!xs.length) return;
    const word = own ? 'Delete' : 'Remove';
    const sh = sheet(`<i class="fa-regular fa-trash-can"></i>${word} event`, `<div class="cdel"><p><b>${esc(e.t)}</b><br>${long(e.d0)}, ${when(e).toLowerCase()}</p>
      <p>${own ? 'It’s deleted in Google Calendar too.' : `It goes from ${esc(xs.map(i => acctShort(i.a)).join(' and '))}. The other guests keep it.`}</p>
      ${n ? sw('cdMail', true, `Email the ${n} guest${n === 1 ? '' : 's'} that it’s cancelled`) : ''}<div class="cfe" role="alert"></div>
      <div class="cfb"><button class="btn ghost" data-act="closesheet">Keep it</button>${e.rep ? `<button class="btn cred" data-del="all">${word} the whole series</button>` : ''}<button class="btn cred" data-del="one">${e.rep ? `${word} this one` : word}</button></div></div>`);
    sh.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-del]'); if (!b) return;
      const q = '?sendUpdates=' + (n && val('cdMail') ? 'all' : 'none'); sh.querySelectorAll('button').forEach(x => { x.disabled = true; });
      for (const i of xs) {
        try { await get(i.a, evPath(i.c, b.dataset.del === 'all' && i.rid ? i.rid : i.id) + q, {method: 'DELETE'}); }
        catch (x) { if (x.status === 404 || x.status === 410) continue; sh.querySelectorAll('button').forEach(y => { y.disabled = false; }); sh.querySelector('.cfe').textContent = oops(i.a, x).replace('didn’t save it', 'didn’t delete it'); return; }
      }
      closeSheet(); open = null; toast(own ? 'Event deleted' : 'Event removed'); stale();
    });
  }

  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-cedit],[data-cdel],[data-cpage],[data-cev],[data-cday],[data-cview],[data-cact],[data-cflip]'); if (!b || !S.set) return;
    const d = b.dataset;
    if (d.cpage) return go(d.cpage);
    if (d.cev) return show(d.cev, true);
    if (d.cedit) return openEdit(d.cedit);
    if (d.cdel) return askDelete(d.cdel);
    if (d.cday) { const h = ev.target.classList.contains('cwd') ? Math.min(23, Math.floor(ev.offsetY / HOUR * 2) / 2) : null; pick(d.cday); if (h !== null) openForm({d: d.cday, h}); return; }   // an empty hour in Week starts an event there
    if (d.cview) return setView(d.cview);
    if (d.cflip) return flip(d.cflip, d.v === '1');
    if (d.cact === 'prev') move(-1); else if (d.cact === 'next') move(1); else if (d.cact === 'today') toToday();
    else if (d.cact === 'refresh') ensure(true); else if (d.cact === 'new') openForm({d: sel}); else if (d.cact === 'back') { open = null; render(); }
  });
  function keydown(k){   // called by Mail's own key handler while the calendar is open
    if (k === 'ArrowLeft') move(-1); else if (k === 'ArrowRight') move(1); else if (k === 't') toToday(); else if (k === 'n') openForm({d: sel});
    else if (k === 'm') setView('month'); else if (k === 'w') setView('week'); else if (k === 'l') setView('list');
    else if (k === 'r') ensure(true); else if (k === '[') toggleSide(); else if (k === '?') openKeys(); else if (k === 'c') go('mail');
    else if (k === 'Escape' && open) { open = null; render(); } else return false;
    return true;
  }
  const KEYS = [['N', 'New event', ''], ['←', 'Back', 'one month or one week'], ['→', 'Forward', ''], ['T', 'Today', ''], ['M', 'Month', ''], ['W', 'Week', ''], ['L', 'List', ''], ['C', 'Mail', 'switch between Mail and Calendar']];
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.set && S.page === 'cal') render(); }, 120); });
  addEventListener('hashchange', () => { const p = location.hash === '#calendar' ? 'cal' : 'mail'; if (S.set && p !== S.page) go(p); });
  const wake = () => { if (!document.hidden && S.set && S.page === 'cal') Date.now() - last > 5 * 6e4 ? ensure(true) : render(); };
  document.addEventListener('visibilitychange', wake); setInterval(wake, 6e4);
  return {paint, ensure, again, forget, pageSwitch, keydown, KEYS};
})();

// ---------- demo calendars (?demo) ----------
const CalDemo = (() => {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const at = (n, h = 0, m = 0) => new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + n, h, m);
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const wd = (d0.getDay() + 6) % 7, me = 'me@example.com', work = 'work@example.com', shop = 'shop@example.com', hol = 'id.indonesian#holiday@group.v.calendar.google.com';
  const T = (id, n, h, m, min, summary, x) => Object.assign({id, iCalUID: id, summary, htmlLink: 'https://www.google.com/calendar/event?eid=' + id, start: {dateTime: at(n, h, m).toISOString()}, end: {dateTime: at(n, h, m + min).toISOString()}}, x);
  const A = (id, n, len, summary, x) => Object.assign({id, iCalUID: id, summary, htmlLink: 'https://www.google.com/calendar/event?eid=' + id, start: {date: ymd(at(n))}, end: {date: ymd(at(n + len))}}, x);
  const Y = d0.getFullYear(), yr = [[0, 1, 'New Year’s Day'], [7, 17, 'Independence Day'], [11, 24, 'Christmas Eve joint leave'], [11, 25, 'Christmas Day']].flatMap(([m, d, t]) => [Y, Y + 1].map(y => ({id: `h${y}${m}${d}`, iCalUID: `h${y}${m}${d}`, summary: t, htmlLink: 'https://www.google.com/calendar/event?eid=h', start: {date: ymd(new Date(y, m, d))}, end: {date: ymd(new Date(y, m, d + 1))}})));
  const guests = self => ['raka@studiolima.id', work, me, 'dimas@studiolima.id'].map((e, i) => ({email: e, displayName: ['Raka Pratama', '', '', 'Dimas'][i] || undefined, responseStatus: ['accepted', 'accepted', 'needsAction', 'tentative'][i], self: e === self}));
  const weeks = f => [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5].flatMap(w => f(w * 7 - wd, w));
  const sync = self => weeks((o, w) => [T('sync' + w, o + 1, 10, 0, 45, 'Weekly sync', {iCalUID: 'sync', recurringEventId: 'sync', hangoutLink: 'https://meet.google.com/abc-defg-hij', organizer: {email: 'raka@studiolima.id', displayName: 'Raka Pratama'}, attendees: guests(self), description: 'Agenda: <b>January content</b><br>Notes: https://docs.google.com/document/d/demo'})]);
  const box = {
    [me]: {
      [me]: [...weeks((o, w) => [T('dance' + w, o, 19, 0, 90, 'Dance class', {recurringEventId: 'd', location: 'Senayan City, Jakarta'}), T('dance2' + w, o + 3, 19, 0, 90, 'Dance class', {recurringEventId: 'd', location: 'Senayan City, Jakarta'})]), ...sync(me),
        T('dent', 0, 12, 30, 45, 'Dentist', {location: 'Klinik Gigi Sehat, Kebayoran'}), T('dinner', 0, 19, 30, 120, 'Dinner with Dinda', {location: 'Kota Tua'}), T('mama', 3, 9, 0, 120, 'Train to Bandung', {location: 'Stasiun Gambir'}), A('bdg', 3, 4, 'Bandung with family'), T('gym', 9, 7, 0, 60, 'Gym'), A('rent', 10, 1, 'Pay the rent'), T('film', 11, 18, 30, 150, 'Movie night'), T('late', 9, 22, 30, 180, 'New Year countdown')],
      family: [A('bday', 6, 1, 'Mama’s birthday'), T('cake', 5, 16, 0, 30, 'Pick up the cake')], [hol]: yr},
    [work]: {[work]: [...sync(work), ...weeks((o, w) => [T('rev' + w, o + 4, 14, 0, 60, 'Content review', {recurringEventId: 'r'}), ...(w % 2 ? [] : [T('one' + w, o + 2, 11, 0, 30, '1:1 with Raka', {recurringEventId: 'o'})])]),
        T('kopi', 0, 13, 0, 60, 'Kopi Senja campaign call', {hangoutLink: 'https://meet.google.com/xyz-abcd-efg', attendees: [{email: 'ayu@kopisenja.co', displayName: 'Ayu', responseStatus: 'accepted'}, {email: work, self: true, responseStatus: 'needsAction'}]}), T('plan', 1, 9, 0, 150, 'Plan January videos'), T('edit', 1, 10, 30, 90, 'Edit reel #12'), T('skip', 2, 16, 0, 60, 'Sales webinar', {attendees: [{email: work, self: true, responseStatus: 'declined'}, {email: 'host@example.com', responseStatus: 'accepted'}]}), A('off', 9, 2, 'Office closed'), {id: 'wl', eventType: 'workingLocation', summary: 'Home', start: {date: ymd(d0)}, end: {date: ymd(at(1))}}], [hol]: yr},
    [shop]: {[shop]: [T('pack', 0, 17, 0, 60, 'Pack orders'), T('cour', 1, 15, 0, 30, 'Courier pickup'), T('stock', 7, 10, 0, 120, 'Count the stock'), A('sale', 13, 3, 'New Year sale')]},
  };
  function write(cals, cid, eid, opt){
    const l = cals[cid], b = opt.body || {}, inst = l.filter(e => e.id === eid), hit = inst.length ? inst : l.filter(e => e.recurringEventId === eid);
    if (opt.method === 'POST') {
      const n = b.recurrence ? 8 : 1, f = (b.recurrence || [''])[0], step = (x, i) => { const d = new Date(x); /DAILY/.test(f) ? d.setDate(d.getDate() + i) : /MONTHLY/.test(f) ? d.setMonth(d.getMonth() + i) : /YEARLY/.test(f) ? d.setFullYear(d.getFullYear() + i) : d.setDate(d.getDate() + 7 * i); return d; };
      const mv = (x, i) => x.date ? {date: ymd(step(x.date + 'T00:00:00', i))} : {dateTime: step(x.dateTime, i).toISOString()};
      for (let i = 0; i < n; i++) l.push(Object.assign({}, b, {id: b.id + (i || ''), iCalUID: b.id, htmlLink: 'https://www.google.com/calendar/event?eid=' + b.id, start: mv(b.start, i), end: mv(b.end, i)}, n > 1 ? {recurringEventId: b.id + 'r'} : {}, b.conferenceData ? {hangoutLink: 'https://meet.google.com/new-demo-link'} : {}));
      return l[l.length - 1];
    }
    if (!hit.length) throw Object.assign(new Error('Not Found'), {status: 404});
    if (opt.method === 'DELETE') { cals[cid] = l.filter(e => !hit.includes(e)); return {}; }
    if (opt.method === 'PATCH') {
      const by = b.start && b.start.dateTime && !inst.length ? [Date.parse(b.start.dateTime) - Date.parse(hit[0].start.dateTime), Date.parse(b.end.dateTime) - Date.parse(b.start.dateTime)] : null;
      hit.forEach(e => { const s = by && Date.parse(e.start.dateTime) + by[0]; Object.assign(e, b, by ? {start: {dateTime: new Date(s).toISOString()}, end: {dateTime: new Date(s + by[1]).toISOString()}} : {}); });
    }
    return hit[0];
  }
  const name = {family: 'Family', [hol]: 'Holidays in Indonesia'};
  return async (a, path, opt = {}) => {
    await sleep(120);
    if (path.startsWith('users/me/calendarList')) return {items: Object.keys(box[a]).map(id => ({id, summary: name[id] || id, primary: id === a, selected: true, accessRole: id === hol ? 'reader' : 'owner'}))};
    const u = new URL('https://x/' + path), id = decodeURIComponent(u.pathname.split('/')[2]), f = Date.parse(u.searchParams.get('timeMin')), t = Date.parse(u.searchParams.get('timeMax'));
    if (opt.method || !u.searchParams.get('timeMin')) return write(box[a], id, u.pathname.split('/')[4], opt);
    const ms = x => Date.parse(x.dateTime || x.date + 'T00:00:00');
    return {items: box[a][id].filter(e => ms(e.start) < t && ms(e.end) > f)};
  };
})();
