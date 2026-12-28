/* Hub actions, events and start-up. */
const ACT = {
  /* navigation */
  tab: el => {
    const tab = el.dataset.tab; if (tab === 'more') return moreSheet();
    S.ui.tab = tab; S.ui.showDone = false; S.ui.search = ''; S.ui.tag = null;
    // Tasks opens on the week board; a link to one list opens that list
    if (tab === 'tasks'){ if (el.dataset.list) S.ui.list = el.dataset.list; S.ui.tv = el.dataset.list ? 'list' : 'week'; }
    closeSheet(); $('#acctpop')?.remove(); render(); scrollTo(0, 0);
  },
  tasksView: el => {
    const v = el.dataset.v; S.ui.tab = 'tasks'; S.ui.tv = v; closeSheet();
    if (v === 'week' && innerWidth < 760){ S.ui.mlist = 'upcoming'; S.ui.tv = 'list'; }
    render(); scrollTo(0, 0);
  },
  mList: el => { S.ui.mlist = el.dataset.id; S.ui.list2 = null; S.ui.showDone = false; if (['today', 'inbox', 'bills'].includes(el.dataset.id)) S.ui.list = el.dataset.id; S.ui.search = ''; S.ui.tag = null; render(); },
  mBack: () => { S.ui.list2 = null; S.ui.search = ''; S.ui.tag = null; render(); },
  pickList: el => {
    S.ui.list = el.dataset.id; S.ui.search = ''; S.ui.tag = null; S.ui.showDone = false; S.ui.tab = 'tasks'; S.ui.tv = 'list';
    if (innerWidth < 760){ S.ui.mlist = el.dataset.id === 'today' ? 'today' : el.dataset.id === 'inbox' ? 'inbox' : 'lists'; S.ui.list2 = S.ui.mlist === 'lists' ? el.dataset.id : null; }
    closeSheet(); render(); scrollTo(0, 0);
  },
  pickTag: el => { S.ui.tag = S.ui.tag === el.dataset.t ? null : el.dataset.t; if (innerWidth < 760) S.ui.list2 = '#'; render(); },
  clearSearch: () => { S.ui.search = ''; S.ui.tag = null; if (S.ui.list2 === '#') S.ui.list2 = null; render(); },
  close: () => closeSheet(), reload: () => location.reload(),
  tasksSearch: () => { S.ui.tab = 'tasks'; S.ui.tv = 'list'; if (innerWidth < 760){ S.ui.mlist = 'lists'; S.ui.list2 = null; } closeSheet(); render(); $('#search')?.focus(); },
  confirmOk: () => { const fn = S.confirmFn; closeSheet(); fn && fn(); },
  moreSheet: () => moreSheet(),
  acctPop: el => acctPop(el),
  googleSignIn: () => Store.signIn().catch(e => toast(e.message || 'Sign-in failed')),
  signOut: () => Store.mode === 'cloud' ? Store.signOut() : toast('Not signed in'),
  gigsSignIn: () => Gigs.signIn().catch(e => toast(e.message || 'Sign-in failed')),
  daysSheet: () => daysSheet(),
  dayEdit: el => daysSheet(el.dataset.id),
  dayKind: el => daysSheet($('#dId').value || null, el.dataset.v, {name:$('#dName').value, date:$('#dDate').value}),
  daySave: () => {
    const name = $('#dName').value.trim(); if (!name) return $('#dName').focus();
    const kind = $('#dKind').value, date = $('#dDate').value || today(), id = $('#dId').value || uid();
    let end = $('#dEnd')?.value || date; if (end < date) end = date;
    const x = {id, kind, name, date, end:kind === 'holiday' ? end : undefined, yearly:$('#dYearly').checked, showAge:$('#dAge')?.checked || false};
    saveSettings({days:[...myDays().filter(z => z.id !== id), x]}); closeSheet(); render(); toast('Saved');
  },
  dayDel: el => { const id = el.dataset.id; const old = myDays(); saveSettings({days:old.filter(z => z.id !== id)}); closeSheet(); render(); toast('Deleted', {label:'Undo', fn:() => { saveSettings({days:old}); render(); }}); },
  gigsFresh: () => confirmSheet('Start with no gigs?', 'Your old gigs stay in the tracker’s old account. You can still bring them over later from Settings.', 'Start fresh', () => Gigs.fresh()),
  gigsSignOut: () => confirmSheet('Disconnect Side Gigs?', 'Your gigs stay in the tracker. Connect again any time.', 'Disconnect', () => Gigs.signOut()),

  /* Dompet bills */
  dlTick: el => { const o = DL.find(el.dataset.k); if (!o) return render(); if (o.varies) return DL.sheet(o); el.closest('.tkrow,.card')?.classList.add('pop'); DL.pay(o, o.amount); },
  dlAll: () => { S.ui.dlAll = true; render(); },
  dlOpen: el => { const o = DL.find(el.dataset.k); if (o) DL.sheet(o); },
  dlSave: () => { const o = DL.find(S.dl); if (!o) return closeSheet(); const amt = +String($('#dlAmt').value).replace(/[^\d]/g, ''); if (!(amt > 0)) return toast('Enter the amount'); const d = $('#dlDate').value || today(), w = $('#dlWal').value; closeSheet(); DL.pay(o, amt, d, w); },

  /* tasks */
  newTask: () => {
    if (S.ui.tab === 'gigs') return New.gig();
    const id = S.ui.list, isList = id && !SMART()[id];
    quickSheet(S.ui.tab === 'tasks' && isList ? {list:id} : S.ui.tab === 'tasks' && (id === 'nodate' || id === 'inbox') ? {} : {due:today()});
  },
  nwKind: el => New.go(el.dataset.k),
  nmType: el => New.type(el.dataset.t),
  nmCat: el => New.pick(el.dataset.id),
  nmAll: () => New.all(),
  nmAdd: () => New.addMoney(),
  nmRetry: () => New.retry(),
  ngAdd: () => New.addGig(),
  ngMore: () => { const {id, ...typed} = New.readGig(); S.nw = null; Gigs.sheet(null, typed); },
  addOn: el => quickSheet({due:el.dataset.d}),
  qaDue: el => { S.qa.due = el.dataset.d || null; S.qa.manualDue = true; qaPreview(); $('#qaIn').focus(); },
  qaPrio: () => { S.qa.prio = ((S.qa.prio || 0) + 1) % 4; qaPreview(); },
  qaAdd: () => qaAdd(false),
  qaMore: () => { const p = qaParsed(); if (!p.title) return toast('Type a task first'); const t = newTask(p); taskSheet(t.id); },
  toggleTask: el => {
    const t = S.items[el.dataset.id]; if (!t) return;
    const row = el.closest?.('.tkrow,.card');
    if (t.done){ reopenTask(t); return render(); }
    if (row){ row.classList.add('pop', 'done'); el.innerHTML = ICON.check; if (!t.repeat) row.classList.add('leaving'); }
    setTimeout(() => { completeTask(t); render(); }, row ? (t.repeat ? 350 : 600) : 0);
  },
  openTask: el => taskSheet(el.dataset.id),
  qToday: el => { const t = S.items[el.dataset.id]; const n = {...t, due:today()}; n.remindAt = remindAtOf(n); put(n); render(); toast('Moved to today', {label:'Undo', fn:() => { put({...t}); render(); }}); },
  qDate: el => { if (S.dp && S.dp.id === el.dataset.id) return closeDatePop(); openDatePop(el.dataset.id, el); },
  dpNav: el => { const [y, m] = S.dp.month.split('-').map(Number), d = new Date(y, m - 1 + +el.dataset.n, 1); S.dp.month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; drawDatePop(); },
  dfOpen: el => openDateField(el),
  dpPick: el => { if (S.dp?.field){ const f = $('#' + S.dp.field), b = S.dp.btn; if (S.dp.q !== 'paid' && S.dp.q !== 'req' || el.dataset.d) f.value = el.dataset.d || ''; if (b) b.querySelector('span').textContent = dfLabel(f.value); closeDatePop(); return; } const t = S.items[S.dp.id], due = el.dataset.d || null; closeDatePop(); if (!t || t.due === due) return; const n = {...t, due}; n.remindAt = remindAtOf(n); put(n); render(); toast(due ? `Moved to ${dayLabel(due, true)}` : 'Date cleared', {label:'Undo', fn:() => { put({...t}); render(); }}); },
  qFocus: el => { S.ui.focusTask = el.dataset.id; S.ui.tab = 'focus'; render(); scrollTo(0, 0); },
  wk: el => { const n = +el.dataset.n; S.ui.wk = n === 0 ? 0 : Math.max(0, (S.ui.wk || 0) + n); render(); },
  toggleDone: () => { S.ui.showDone = !S.ui.showDone; render(); },
  moveOverdue: () => { const od = open().filter(x => x.due && x.due < today()); od.forEach(t => { const n = {...t, due:today()}; n.remindAt = remindAtOf(n); put(n); }); render(); toast(`Moved ${od.length} to today`); },
  toggleEditDone: () => { readTaskSheet(); const t = S.items[S.edit.id]; put({...t, ...S.edit, remindAt:remindAtOf(S.edit)}); closeSheet(); ACT.toggleTask({dataset:{id:t.id}}); },
  saveTask: () => { const t = readTaskSheet(); if (!t.title.trim()) return toast('Give it a name'); t.remindAt = remindAtOf(t); put(t); closeSheet(); render(); toast('Saved'); },
  delTask: () => { const t = S.items[S.edit.id]; closeSheet(); remove(t); render(); toast('Deleted', {label:'Undo', fn:() => { put({...t, del:false}); render(); }}); },
  dupTask: () => { const t = readTaskSheet(); const n = newTask({...clone(t), title:t.title + ' (copy)', subs:(t.subs || []).map(s => ({...s, id:uid(), done:false}))}); closeSheet(); render(); taskSheet(n.id); },
  subAdd: () => { readTaskSheet(); const v = $('#subIn').value.trim(); if (!v) return; (S.edit.subs ||= []).push({id:uid(), t:v, done:false}); drawTaskSheet(); $('#subIn').focus(); },
  subToggle: el => { readTaskSheet(); const s = S.edit.subs.find(x => x.id === el.dataset.id); s.done = !s.done; const t = S.items[S.edit.id]; put({...t, subs:clone(S.edit.subs)}); drawTaskSheet(); render(); },
  subDel: el => { readTaskSheet(); S.edit.subs = S.edit.subs.filter(x => x.id !== el.dataset.id); drawTaskSheet(); },
  tPrio: el => { readTaskSheet(); S.edit.prio = +el.dataset.v; drawTaskSheet(); },
  rDay: el => { readTaskSheet(); const d = +el.dataset.d, ds = new Set(S.edit.repeat.days || []); ds.has(d) ? ds.delete(d) : ds.add(d); S.edit.repeat.days = [...ds]; drawTaskSheet(); },
  focusTask: () => { readTaskSheet(); const t = S.edit; t.remindAt = remindAtOf(t); put(t); S.ui.focusTask = t.id; closeSheet(); S.ui.tab = 'focus'; render(); },

  /* lists */
  editList: el => listSheet(el.dataset.id),
  lEmoji: el => { S.edit.name = $('#lName').value; S.edit.emoji = el.dataset.e; document.querySelectorAll('.emojis button').forEach(b => b.classList.toggle('on', b.dataset.e === el.dataset.e)); },
  lColor: el => { S.edit.color = el.dataset.c; document.querySelectorAll('.swatches button').forEach(b => b.classList.toggle('on', b.dataset.c === el.dataset.c)); },
  saveList: () => { const name = $('#lName').value.trim(); if (!name) return toast('Name the list'); const isNew = !S.edit.id; const l = {...S.edit, name, id:S.edit.id || 'l' + uid(), order:S.edit.order ?? Date.now()}; put(l); closeSheet(); if (isNew){ S.ui.list = l.id; if (S.ui.tab !== 'settings') S.ui.tab = 'tasks'; if (innerWidth < 760){ S.ui.mlist = 'lists'; S.ui.list2 = l.id; } } render(); toast('List saved'); },
  delList: () => { const l = S.items[S.edit.id], n = tasks().filter(t => t.list === l.id && !t.done).length; confirmSheet(`Delete “${l.name}”?`, n ? `Its ${n} open task${n === 1 ? '' : 's'} move to Inbox.` : 'The list is empty.', 'Delete', () => { tasks().filter(t => t.list === l.id).forEach(t => put({...t, list:'inbox'})); remove(l); if (S.ui.list === l.id) S.ui.list = 'today'; S.ui.list2 = null; render(); toast('List deleted'); }); },

  /* habits */
  habitTap: el => {
    const h = habitById(el.dataset.id), d = today(); if (!h) return;
    if (h.salat) return habitDetail(h.id);
    if (!habitDueOn(h, d)) return toast('Rest day, no check-in needed');
    if (h.plan){
      const v = PL.v(d, h.pid);
      if (v){ PL.set(h, d, null); return toast(`${h.name}: check-in removed`); }
      PL.set(h, d, 1); celebrate(null, 10); return toast(`${h.name} done · ${habitStreak(h)}-day streak`);
    }
    const key = `hl:${h.id}:${d}`, cur = S.items[key]?.n || 0, tgt = h.target || 1;
    if (cur >= tgt){ put({id:key, kind:'hlog', habit:h.id, date:d, n:0}); render(); return toast(`${h.name}: check-in removed`); }
    put({id:key, kind:'hlog', habit:h.id, date:d, n:cur + 1}); render();
    if (cur + 1 >= tgt){ celebrate(null, 10); toast(`${h.name} done · ${habitStreak(h)}-day streak`); } else toast(`${h.name} ${cur + 1}/${tgt}`);
  },
  pray: el => {
    const d = el.dataset.d, k = el.dataset.k, v = PL.pray(d, k), next = !v ? 1 : v === 1 ? 2 : null, name = PRAYERS.find(p => p[0] === k)[1];
    PL.setPray(d, k, next);
    if ($('#sheet .beads')) habitDetail('ph-salat');
    if (next === 1 && PL.prayed(d) === 5) celebrate(null, 10);
    toast(next === 1 ? (PL.prayed(d) === 5 ? 'All five prayers are in' : `${name}, on time`) : next === 2 ? `${name}, late` : `${name} cleared`);
  },
  prayDay: el => { S.ui.prayDay = el.dataset.d === today() ? null : el.dataset.d; render(); },
  habitOpen: el => habitDetail(el.dataset.id),
  hCell: el => { const h = habitById(el.dataset.id), d = el.dataset.d; if (h.salat) return; if (h.plan){ if (d > today()) return; PL.set(h, d, PL.v(d, h.pid) ? null : 1); return; } const key = `hl:${h.id}:${d}`, cur = S.items[key]?.n || 0, tgt = h.target || 1; const n = cur >= tgt ? 0 : tgt; put({id:key, kind:'hlog', habit:h.id, date:d, n}); render(); },
  habitMinus: el => { const h = habitById(el.dataset.id); if (h.plan){ PL.set(h, today(), null); closeSheet(); return; } const key = `hl:${h.id}:${today()}`, cur = S.items[key]?.n || 0; if (cur) put({id:key, kind:'hlog', habit:h.id, date:today(), n:cur - 1}); closeSheet(); render(); },
  editHabit: el => PL.ok ? PL.edit() : habitSheet(el.dataset.id),
  lightHabit: el => { const h = habitById(el.dataset.id); if (h?.plan){ PL.set(h, today(), 'L'); closeSheet(); toast(`${h.name}: light version counted`); } },
  hEmoji: el => { readHabitSheet(); S.edit.emoji = S.edit.emoji === el.dataset.e ? '' : el.dataset.e; drawHabitSheet(); },
  hColor: el => { readHabitSheet(); S.edit.color = el.dataset.c; drawHabitSheet(); },
  hDay: el => { readHabitSheet(); const d = +el.dataset.d; let ds = new Set(S.edit.days?.length ? S.edit.days : [0,1,2,3,4,5,6]); ds.has(d) ? ds.delete(d) : ds.add(d); if (!ds.size) return toast('Pick at least one day'); S.edit.days = ds.size === 7 ? [] : [...ds]; drawHabitSheet(); },
  saveHabit: () => { const h = readHabitSheet(); if (!h.name) return toast('Name the habit'); const n = {...h, id:h.id || 'h' + uid(), created:h.created || Date.now() - 1000, order:h.order ?? Date.now()}; put(n); closeSheet(); S.ui.tab = 'habits'; render(); toast(h.id ? 'Saved' : 'Habit added'); },
  delHabit: () => { const h = S.items[S.edit.id]; confirmSheet(`Delete “${h.name}”?`, 'Its check-in history will be removed too.', 'Delete', () => { remove(h); items('hlog').filter(x => x.habit === h.id).forEach(remove); render(); }); },

  /* focus */
  fPick: el => { S.ui.focusTask = $('#fTask')?.value || S.ui.focusTask || null; S.ui.focusMin = +el.dataset.m; render(); },
  fBrk: el => { S.ui.focusTask = $('#fTask')?.value || S.ui.focusTask || null; S.ui.brkMin = +el.dataset.m; render(); },
  fFull: () => openFull(), fExit: () => closeFull(),
  fBreakNow: () => { const j = S.ui.justDone; Focus.start(brkMin(), j?.task, 'break'); },
  fSkipBreak: () => { S.ui.justDone = null; render(); },
  fStart: () => { const tk = $('#fTask')?.value || S.ui.focusTask || null, m = S.ui.focusMin || settings().focus?.work || 25; S.ui.focusTask = null; Focus.start(m, tk); },
  fPause: () => Focus.pause(), fResume: () => Focus.resume(),
  fStop: () => { const f = Focus.cur(); Focus.stop(true); if (f?.type === 'work') toast('Stopped. The minutes you did still count'); },
  focusSettings: () => focusSettingsSheet(),
  fsSave: () => { const w = Math.min(180, Math.max(1, parseInt($('#fsW').value) || 25)), b = Math.min(60, Math.max(1, parseInt($('#fsB').value) || 5)), g = Math.min(720, Math.max(10, parseInt($('#fsG')?.value) || 120)); saveSettings({focus:{...(settings().focus || {}), work:w, brk:b, goal:g}}); closeSheet(); render(); toast('Saved'); },

  /* gigs */
  gigView: el => { try { localStorage.setItem('hub.gigView', el.dataset.v); } catch(e){} render(); },
  gigNew: () => Gigs.sheet(),
  gigOpen: el => Gigs.sheet(el.dataset.id),
  gigCol: el => { Gigs.col = el.dataset.c; render(); },
  gigDecl: () => { Gigs.showDecl = !Gigs.showDecl; render(); },
  gigSave: () => {
    const j = Gigs.read(); if (!j.job) return toast('Name the gig');
    if (!j.id){ j.id = 'j_' + Date.now(); j.added = new Date().toISOString(); j.attachments = []; Gigs.jobs.unshift(j); }
    else { const i = Gigs.jobs.findIndex(x => x.id === j.id); if (i >= 0) Gigs.jobs[i] = j; }
    closeSheet(); Gigs.save(); render(); toast('Saved');
  },
  gigDel: () => { const j = S.gig; confirmSheet(`Delete “${j.job || 'this gig'}”?`, 'It’s removed from the tracker too.', 'Delete', () => { const old = [...Gigs.jobs]; Gigs.jobs = Gigs.jobs.filter(x => x.id !== j.id); Gigs.save(); render(); toast('Deleted', {label:'Undo', fn:() => { Gigs.jobs = old; Gigs.save(); render(); }}); }); },
  gigTask: () => { const j = Gigs.read(); const t = newTask({title:j.job || 'Gig', notes:[j.platform, j.pay, j.url].filter(Boolean).join(' · '), due:j.deadline ? j.deadline.slice(0, 10) : today(), time:j.deadline && j.deadline.length > 10 && j.deadline.slice(11, 16) !== '00:00' ? j.deadline.slice(11, 16) : null, tags:['gig']}); closeSheet(); render(); toast(`Task added · ${dayLabel(t.due)}`, {label:'Open', fn:() => taskSheet(t.id)}); },
  importTodos: () => Gigs.importTodos(),

  /* settings */
  notifySheet: () => notifySheet(),
  widgetSheet: () => widgetSheet(),
  keysSheet: () => { $('#acctpop')?.remove(); keysSheet(); },
  widgetMake: async () => {
    const bytes = crypto.getRandomValues(new Uint8Array(30)), token = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    const {error} = await Store.sb.from('beres_widget_tokens').insert({token, user_id:Store.uid});
    if (error) return toast(/relation|does not exist|schema cache/i.test(error.message) ? 'Run beres-widget.sql in Supabase first' : error.message);
    scriptSheet(widgetScript(token));
  },
  widgetCopy: async () => { const ta = $('#wCode'); try { await navigator.clipboard.writeText(ta.value); } catch(e){ ta.select(); document.execCommand('copy'); } toast('Copied. Paste it into Scriptable'); },
  widgetOff: () => confirmSheet('Disconnect widgets?', 'Every widget made so far stops working until you paste a new script.', 'Disconnect', async () => { await Store.sb.from('beres_widget_tokens').delete().eq('user_id', Store.uid); toast('Widgets disconnected'); }),
  nSave: async () => {
    saveSettings({plan:{on:$('#nPlan').checked, time:$('#nPlanT').value || '07:30'}, allDayTime:$('#nAllDay').value || '09:00', remindDefault:$('#nDef').value, tz:Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'});
    tasks().filter(t => !t.done && t.due && !t.time && t.remind != null).forEach(t => put({...t, remindAt:remindAtOf(t)}));
    const want = $('#nDev').checked, has = !!(await Push.current());
    try { if (want && !has) await Push.enable(); if (!want && has) await Push.disable(); closeSheet(); toast(want ? 'Notifications on' : 'Saved'); }
    catch(e){ toast(e.message || String(e)); }
  },
  nTest: async () => { try { const r = await Push.test(); toast(r?.sent ? 'Sent. Check your notifications' : 'Sent to 0 devices. Turn this device on first'); } catch(e){ toast('Test failed: ' + (e.message || e)); } },
  exportJson: () => { const blob = new Blob([JSON.stringify({app:'beres', at:new Date().toISOString(), items:S.items}, null, 1)], {type:'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `tasks-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); },
  clearDone: () => { const old = tasks().filter(t => t.done && !t.repeat && t.doneAt && Date.now() - t.doneAt > 30 * 864e5); confirmSheet(`Clear ${old.length} completed task${old.length === 1 ? '' : 's'}?`, 'Finished one-off tasks older than 30 days are removed. Repeating tasks are kept.', 'Clear', () => { old.forEach(remove); render(); toast('Cleared'); }); }
};
async function importJson(e){
  const f = e.target.files[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (d.app !== 'beres' || !d.items) throw new Error('Not a Beres backup');
    confirmSheet('Restore this backup?', `${Object.keys(d.items).length} items from ${d.at?.slice(0, 10) || 'the file'} will be merged in. Newer changes are kept.`, 'Restore', () => {
      let n = 0; for (const o of Object.values(d.items)){ const cur = S.items[o.id]; if (!cur || (cur.updated || 0) < (o.updated || 0)){ S.items[o.id] = o; Store.write(o); n++; } } render(); toast(`Restored ${n} items`); });
  } catch(err){ toast('Couldn’t read that file: ' + err.message); }
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  if (!e.target.closest('#acctpop') && !e.target.closest('#avatar')) $('#acctpop')?.remove();
  const el = e.target.closest('[data-act]'); if (!el) return;
  // a button inside a clickable tile wins over the tile
  const fn = ACT[el.dataset.act]; if (fn){ e.preventDefault(); e.stopPropagation(); fn(el); }
});
$('#back').addEventListener('click', e => { if (e.target.id === 'back') closeSheet(); });
document.addEventListener('change', e => {
  if (e.target.id === 'fTask') S.ui.focusTask = e.target.value || null;
  if (e.target.id === 'fMin'){ const v = Math.min(180, Math.max(1, parseInt(e.target.value) || 0)); if (v){ S.ui.focusMin = v; render(); } }
});

/* drag and drop: tasks on the week board, gigs between columns */
document.addEventListener('dragstart', e => {
  const el = e.target.closest?.('[data-drag],[data-gdrag]'); if (!el) return;
  e.dataTransfer.setData('text/plain', el.dataset.drag ? 't:' + el.dataset.drag : 'g:' + el.dataset.gdrag); e.dataTransfer.effectAllowed = 'move';
  el.classList.add('dragging'); document.body.classList.add('dragging');
});
document.addEventListener('dragend', () => { document.querySelectorAll('.dragging').forEach(x => x.classList.remove('dragging')); document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); document.body.classList.remove('dragging'); });
document.addEventListener('dragover', e => { const z = e.target.closest?.('.drop,.gdrop'); if (!z) return; e.preventDefault(); document.querySelectorAll('.over').forEach(x => x !== z && x.classList.remove('over')); z.classList.add('over'); });
document.addEventListener('drop', e => {
  const z = e.target.closest?.('.drop,.gdrop'); if (!z) return; e.preventDefault();
  const v = e.dataTransfer.getData('text/plain'), kind = v.slice(0, 2), id = v.slice(2);
  if (kind === 'g:'){ if (z.dataset.gdrop) Gigs.setStatus(id, z.dataset.gdrop); else render(); return; }
  const t = S.items[id]; if (!t || z.dataset.drop === undefined) return render();
  let due = z.dataset.drop; if (due === 'later') return render();
  due = due || null; if (t.due === due) return render();
  const n = {...t, due}; n.remindAt = remindAtOf(n); put(n); render();
  toast(due ? `Moved to ${dayLabel(due, true)}` : 'Date cleared', {label:'Undo', fn:() => { put({...t}); render(); }});
});

document.addEventListener('keydown', e => {
  if (e.target.id === 'fMin' && e.key === 'Enter'){ e.target.blur(); return; }
  if (S.ui.full && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')){
    if (e.key === 'Escape'){ e.preventDefault(); return closeFull(); }
    if (e.key === ' '){ e.preventDefault(); const f = Focus.cur(); if (f) (f.paused ? Focus.resume() : Focus.pause()); else ACT.fStart(); return; }
    return;
  }
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
  if (e.key === 'Escape' && S.dp) closeDatePop();
  else if (e.key === 'Escape' && $('#acctpop')) $('#acctpop').remove();
  else if (e.key === 'Escape' && $('#back').classList.contains('open')) closeSheet();
  else if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && !$('#back').classList.contains('open') && !document.body.classList.contains('signedout')){
    if (e.key === 'n' || e.key === 'N'){ e.preventDefault(); ACT.newTask(); }
    else if (e.key === '/'){ e.preventDefault(); S.ui.tab = 'tasks'; S.ui.tv = 'list'; if (innerWidth < 760){ S.ui.mlist = 'lists'; S.ui.list2 = null; } render(); $('#search')?.focus(); }
    else if ((e.key === 'f' || e.key === 'F') && S.ui.tab === 'focus'){ e.preventDefault(); openFull(); }
    else if (e.key === ' ' && S.ui.tab === 'focus' && Focus.cur()){ e.preventDefault(); const f = Focus.cur(); f.paused ? Focus.resume() : Focus.pause(); }
    else if (e.key === '?'){ e.preventDefault(); keysSheet(); }
    else if ((e.key === 'w' || e.key === 'W')){ e.preventDefault(); ACT.tasksView({dataset:{v:'week'}}); }
    else if (/^[1-5]$/.test(e.key)){ e.preventDefault(); ACT.tab({dataset:{tab:['home','tasks','habits','focus','gigs'][+e.key - 1]}}); }
  }
});
let lastW = innerWidth;
addEventListener('resize', () => { const a = lastW >= 760, b = innerWidth >= 760, c = lastW >= 1240, d = innerWidth >= 1240; lastW = innerWidth; if ((a !== b || c !== d) && !document.body.classList.contains('signedout')) render(); });
setInterval(() => { if (['home', 'tasks'].includes(S.ui.tab) && !$('#back').classList.contains('open') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) render(); }, 60000);
// the Home focus tile ticks along with the timer
let ringTick = 0;
setInterval(() => { if (S.ui.tab === 'focus' && Focus.active() && ++ringTick % 5 === 0 && !$('#back').classList.contains('open')) render(); }, 1000);
setInterval(() => { const el = $('#homeTimer'); if (!el) return; const f = Focus.cur(); el.textContent = mmss(f ? Focus.left(f) : (S.ui.focusMin || settings().focus?.work || 25) * 60); }, 1000);

/* ---------- start ---------- */
(async () => {
  drawShell();
  S.ui.tab = 'home'; S.ui.list = 'today'; S.ui.tv = 'week';
  if (new URLSearchParams(location.search).has('demo')) return Demo.start();
  const g = await Gigs.early(); if (g === 'leaving') return;
  Store.boot();
})();
