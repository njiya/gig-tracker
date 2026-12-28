/* Hub core: tasks, habits, focus and Dompet bills. Logic carried over from Beres. */
/* ================= Beres — your tasks, neatly done ================= */
const CFG = window.HUB_CONFIG.beres;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clone = o => JSON.parse(JSON.stringify(o));
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
function addMonths(s, n, day){ const [y, m, d] = s.split('-').map(Number); const f = new Date(y, m - 1 + n, 1), last = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate(); return ymd(new Date(f.getFullYear(), f.getMonth(), Math.min(day || d, last))); }
const WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dayLabel(s, long){
  const n = daysBetween(today(), s), d = parseD(s);
  if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return long ? `${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d.getDay()]}` : WD[d.getDay()];
  return `${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;
}
const timeLabel = t => t ? t.replace(/^0/, '') : '';
const PALETTE = ['#7c5cff','#a78bfa','#2563eb','#0d9488','#16a34a','#f59e0b','#e5484d','#db2777','#1e1830','#726c86'];
const EMOJIS = '📥 📋 🏠 💼 🛒 💪 📚 🎯 ✈️ 💡 🧹 💊 🎨 🎮 👪 💰 🍳 🧾 📞 ✍️ 🌱 🐱 ☕ 🎉 🧘 🏃 🎵 📷 🚗 🧺 💻 ❤️'.split(' ');

/* ---------- state ---------- */
const S = { items:{}, ui:{tab:'today', list:null, showDone:false, day:null, search:'', tag:null, hseg:'habits'}, tick:null };
const items = kind => Object.values(S.items).filter(x => x && x.kind === kind && !x.del);
const settings = () => S.items.settings || {kind:'settings', id:'settings', tz:Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta', plan:{on:true, time:'07:30'}, focus:{work:25, brk:5, long:15}, remindDefault:'at', allDayTime:'09:00'};
const lists = () => [{id:'inbox', kind:'list', name:'Inbox', emoji:'📥', color:'#1238a0', order:-1}, ...items('list').sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name))];
const listOf = id => lists().find(l => l.id === id) || lists()[0];
const tasks = () => items('task');
const habits = () => PL.ok ? PL.habits() : items('habit').filter(h => !h.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
const habitById = id => S.items[id] || PL.byId(id);
function put(o){ o.updated = Date.now(); S.items[o.id] = o; Store.write(o); }
function remove(o){ put({...o, del:true}); }

/* ---------- storage: Supabase rows, with local fallback, offline cache and outbox ---------- */
const isNetErr = e => !navigator.onLine || /fetch|network|load failed|timed? ?out|offline|ERR_INTERNET|connection/i.test(String(e?.message || e || ''));
const LS = 'beres.v1';
const Store = {
  mode:'loading', sb:null, uid:null, email:null, channel:null, offline:false,
  async boot(){
    const ok = CFG.supabaseUrl && CFG.supabaseAnonKey && !/YOUR-/.test(CFG.supabaseUrl + CFG.supabaseAnonKey);
    if (!ok || !window.supabase) return this.local();
    this.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:/[?&]code=/.test(location.search) && localStorage.getItem('hub.oauth') !== 'gigs', flowType:'pkce', storageKey:CFG.storageKey}});
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    const {session, saved} = await EnjiSession.get(this.sb);
    this.sb.auth.onAuthStateChange((ev, s) => {
      if (ev === 'SIGNED_OUT') location.reload();
      // opened from the saved copy because the sign-in couldn't be renewed: carry on once it is
      else if (ev === 'TOKEN_REFRESHED' && this.waiting && s){ this.waiting = this.offlineStart = false; setTimeout(() => this.start(s), 0); }
    });
    if (!session){
      const last = this.lastUser();
      this.waiting = !!saved;
      if ((saved || !navigator.onLine) && last && Cache.read(last.uid)){ this.uid = last.uid; this.email = last.email; return this.openCached(); }
      return saved ? Auth.showProblem('You’re still signed in, but the connection dropped while opening. Try again in a moment.') : Auth.showLogin();
    }
    await this.start(session);
  },
  lastUser(){ try { return JSON.parse(localStorage.getItem('beres.lastUser') || 'null'); } catch(e){ return null; } },
  async start(session){
    this.uid = session.user.id; this.email = session.user.email; { const m = session.user.user_metadata || {}; this.name = m.full_name || m.name || ''; this.pic = m.avatar_url || m.picture || ''; }
    try { localStorage.setItem('beres.lastUser', JSON.stringify({uid:this.uid, email:this.email, name:this.name})); } catch(e){}
    let ok, error;
    try { ({data:ok, error} = await this.sb.rpc('dompet_is_member')); } catch(e){ error = e; }
    if (error){ if (isNetErr(error) && Cache.read()) return this.openCached(); return Auth.showProblem(error.message || String(error)); }
    if (!ok) return Auth.showDenied(this.email);
    this.mode = 'cloud'; Auth.ready();
    // Studio sent you here to sign in: go straight back to it
    { let back = null; try { back = localStorage.getItem('return_to'); } catch(e){}
      if (back && /\/studio\//.test(back) && back.startsWith(location.origin) && Gigs.moved()){ try { localStorage.removeItem('return_to'); } catch(e){} return location.replace(back); } }
    if (!(await this.load(true))) return;
    this.subscribe(); openFromHash(); DL.load(); PL.cached(); PL.load(true); Gigs.boot();
  },
  async load(first){
    let data, error;
    try { ({data, error} = await this.sb.from('beres_items').select('id,kind,data')); } catch(e){ error = e; }
    if (error){
      if (isNetErr(error)){ if (first && this.openCached()) return false; if (!first){ this.setOffline(true); return false; } }
      if (first) Auth.showProblem(error.message || String(error)); else banner('Couldn’t refresh — showing what’s on screen.'); return false;
    }
    const map = {}; for (const r of data) map[r.id] = r.data;
    Object.assign(map, Outbox.get());
    S.items = map; this.offline = false; this.syncBanner();
    afterLoad(); Cache.save(); Outbox.flush();
    return true;
  },
  openCached(){
    const c = Cache.read(); if (!c) return false;
    this.mode = 'cloud'; this.offlineStart = true; Auth.ready();
    S.items = {...c.items, ...Outbox.get()}; afterLoad(); this.setOffline(true); return true;
  },
  subscribe(){
    this.channel = this.sb.channel('beres-' + this.uid)
      .on('postgres_changes', {event:'*', schema:'public', table:'beres_items', filter:'user_id=eq.' + this.uid}, p => {
        const r = p.new; if (!r || !r.id) return;
        if (Outbox.get()[r.id]) return;
        const cur = S.items[r.id]; if (cur && (cur.updated || 0) > (r.data?.updated || 0)) return;
        S.items[r.id] = r.data; Cache.soon(); render();
      }).subscribe();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && this.mode === 'cloud') { this.load(false); DL.load(); PL.load(); } });
  },
  write(o){
    if (this.mode === 'local') return this.saveLocal();
    if (this.mode !== 'cloud') return;
    Outbox.add(o); Cache.soon(); this.syncBanner(); Outbox.flush();
  },
  local(){
    this.mode = 'local';
    try { S.items = JSON.parse(localStorage.getItem(LS) || '{}').items || {}; } catch(e){ S.items = {}; }
    Auth.ready(); afterLoad();
    banner('Saved on this device only. Add your Supabase details to config.js to sync.');
  },
  saveLocal(){ try { localStorage.setItem(LS, JSON.stringify({items:S.items})); } catch(e){ toast('Storage is full'); } },
  setOffline(v){ this.offline = !!v; this.syncBanner(); },
  syncBanner(){
    if (this.mode !== 'cloud') return;
    const n = Outbox.count();
    if (this.offline) banner(`You’re offline. ${n ? `${n} change${n === 1 ? ' is' : 's are'} saved on this device` : 'anything you add is saved on this device'} and will sync when you’re back online.`);
    else if (n) banner(`Syncing ${n} change${n === 1 ? '' : 's'}…`);
    else banner('');
  },
  async signIn(){ try { localStorage.setItem('hub.oauth', 'beres'); } catch(e){} await this.sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:location.origin + location.pathname, queryParams:{prompt:'select_account'}}}); },
  async signOut(){ await this.sb.auth.signOut({scope:'local'}); location.reload(); }
};
const Cache = {
  key(u){ return 'beres.cache.' + (u || Store.uid); },
  read(u){ try { return JSON.parse(localStorage.getItem(this.key(u)) || 'null'); } catch(e){ return null; } },
  save(){ if (Store.mode !== 'cloud') return; try { localStorage.setItem(this.key(), JSON.stringify({at:Date.now(), items:S.items})); } catch(e){} },
  t:null, soon(){ clearTimeout(this.t); this.t = setTimeout(() => this.save(), 600); }
};
const Outbox = {
  key(){ return 'beres.outbox.' + Store.uid; },
  get(){ try { return JSON.parse(localStorage.getItem(this.key()) || '{}'); } catch(e){ return {}; } },
  set(o){ try { localStorage.setItem(this.key(), JSON.stringify(o)); } catch(e){} },
  count(){ return Object.keys(this.get()).length; },
  add(o){ const ob = this.get(); ob[o.id] = clone(o); this.set(ob); },
  running:null, again:false, timer:null,
  flush(){
    if (Store.mode !== 'cloud') return Promise.resolve();
    if (this.running){ this.again = true; return this.running; }
    this.running = (async () => {
      do {
        this.again = false;
        const ob = this.get(), rows = Object.values(ob);
        if (!rows.length) break;
        for (let i = 0; i < rows.length; i += 200){
          const chunk = rows.slice(i, i + 200);
          const {error} = await Store.sb.from('beres_items').upsert(chunk.map(o => ({user_id:Store.uid, id:o.id, kind:o.kind, data:o, updated_at:new Date().toISOString()})));
          if (error) throw error;
          const now = this.get(); for (const o of chunk) if (JSON.stringify(now[o.id]) === JSON.stringify(o)) delete now[o.id]; this.set(now);
        }
      } while (this.again || this.count());
      Store.setOffline(false);
    })().catch(e => {
      if (isNetErr(e)) Store.setOffline(true); else if (!this.warned){ this.warned = true; toast('Couldn’t save: ' + (e.message || e)); }
      clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 20000);
    }).finally(() => { this.running = null; Store.syncBanner(); });
    return this.running;
  }
};
window.addEventListener('online', () => { if (Store.mode !== 'cloud') return; if (Store.offlineStart) return location.reload(); Store.setOffline(false); Outbox.flush(); Store.load(false); });
window.addEventListener('offline', () => { if (Store.mode === 'cloud') Store.setOffline(true); });

/* ---------- push notifications ---------- */
const Push = {
  supported(){ return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; },
  standalone(){ return !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches); },
  key(){ const b = CFG.vapidPublicKey.replace(/-/g, '+').replace(/_/g, '/'); const raw = atob(b + '='.repeat((4 - b.length % 4) % 4)); return Uint8Array.from(raw, c => c.charCodeAt(0)); },
  async current(){ try { const reg = await Promise.race([navigator.serviceWorker.getRegistration(), sleep(3000).then(() => null)]); return reg?.pushManager ? await reg.pushManager.getSubscription() : null; } catch(e){ return null; } },
  async enable(){
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Notifications are blocked. Turn them on in iPhone Settings → Notifications → Beres.' : 'Permission wasn’t given.');
    const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:this.key()});
    const j = sub.toJSON(), ua = navigator.userAgent;
    const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Mac/.test(ua) ? 'Mac' : /Android/.test(ua) ? 'Android' : 'Computer';
    const {error} = await Store.sb.from('beres_push_subs').upsert({endpoint:j.endpoint, sub:j, device, user_id:Store.uid});
    if (error) throw error;
  },
  async disable(){ const sub = await this.current(); if (!sub) return; await Store.sb.from('beres_push_subs').delete().eq('endpoint', sub.endpoint); try { await sub.unsubscribe(); } catch(e){} },
  async test(){ const {data, error} = await Store.sb.functions.invoke('beres-notify', {body:{test:true}}); if (error) throw error; return data; }
};

/* ---------- dates for tasks ---------- */
function remindAtOf(t){
  if (t.done || !t.due || t.remind == null || t.remind === 'none') return null;
  const [h, m] = (t.time || settings().allDayTime || '09:00').split(':').map(Number);
  const d = parseD(t.due); d.setHours(h, m, 0, 0);
  const before = t.remind === 'at' ? 0 : +t.remind || 0;
  return new Date(d.getTime() - before * 60000).toISOString();
}
function nextDue(t, fromDate){
  const r = t.repeat; if (!r) return null;
  const base = r.from === 'done' ? (fromDate || today()) : (t.due || today()), every = Math.max(1, r.every || 1);
  if (r.unit === 'day') return addDays(base, every);
  if (r.unit === 'week'){
    const days = (r.days && r.days.length) ? [...r.days].sort() : null;
    if (!days) return addDays(base, 7 * every);
    const bd = parseD(base).getDay();
    for (let k = 1; k <= 7; k++){ const wd = (bd + k) % 7; if (days.includes(wd)){ const jump = (bd + k) >= 7 && every > 1 ? 7 * (every - 1) : 0; return addDays(base, k + jump); } }
  }
  if (r.unit === 'month') return addMonths(base, every, r.day || +((t.due || base).slice(8)));
  if (r.unit === 'year') return addMonths(base, 12 * every);
  return addDays(base, 1);
}
function repeatLabel(r){
  if (!r) return '';
  const e = r.every || 1;
  if (r.unit === 'day') return e === 1 ? 'Every day' : `Every ${e} days`;
  if (r.unit === 'week'){
    if (r.days?.length === 5 && [1,2,3,4,5].every(d => r.days.includes(d))) return 'Every weekday';
    const ds = r.days?.length ? ' on ' + [...r.days].sort().map(d => WD[d]).join(', ') : '';
    return (e === 1 ? 'Every week' : `Every ${e} weeks`) + ds;
  }
  if (r.unit === 'month') return (e === 1 ? 'Every month' : `Every ${e} months`) + (r.day ? ` on the ${r.day}${[,'st','nd','rd'][r.day % 10 > 3 || Math.floor(r.day / 10) === 1 ? 0 : r.day % 10] || 'th'}` : '');
  if (r.unit === 'year') return e === 1 ? 'Every year' : `Every ${e} years`;
  return 'Repeats';
}

/* ---------- quick add: understands English and Indonesian ---------- */
const DAYS_EN = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'], DAYS_ID = ['minggu','senin','selasa','rabu','kamis','jumat','sabtu'];
const DAY_RE = '(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|minggu|senin|selasa|rabu|kamis|jum\'?at|sabtu)';
const MON_RE = '(jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|jun(?:i|e)?|jul(?:i|y)?|agu(?:stus)?|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|nov(?:ember)?|des(?:ember)?|dec(?:ember)?)';
function dayIdx(w){ w = w.toLowerCase().replace("'", ''); let i = DAYS_ID.indexOf(w); if (i >= 0) return i; return DAYS_EN.findIndex(d => d.startsWith(w.slice(0, 3))); }
function monIdx(w){ w = w.toLowerCase(); const map = {jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11}; return map[w.slice(0, 3)]; }
function nextWeekday(i, includeToday = true){ const d = new Date().getDay(); let k = (i - d + 7) % 7; if (k === 0 && !includeToday) k = 7; return addDays(today(), k); }
function parseQuick(text){
  let s = ' ' + text + ' ';
  const out = {title:'', due:null, time:null, repeat:null, prio:0, tags:[], list:null};
  const take = (re, fn) => { s = s.replace(re, (...m) => { const r = fn(...m); return r === false ? m[0] : ' '; }); };
  // priority
  take(/\s(!{1,3}|p[123])(?=\s)/i, (m, p) => { const v = p.toLowerCase(); out.prio = v === '!!!' || v === 'p1' || v === '!1' ? 3 : v === '!!' || v === 'p2' ? 2 : v === '!' ? 3 : 1; });
  take(/\s!([123])(?=\s)/, (m, n) => { out.prio = 4 - +n; });
  // tags and list
  take(/\s#([\p{L}\p{N}_-]+)/gu, (m, t) => { out.tags.push(t.toLowerCase()); });
  take(/\s@([\p{L}\p{N}_-]+)/u, (m, n) => { const l = lists().find(x => x.name.toLowerCase().replace(/\s+/g, '').startsWith(n.toLowerCase())); if (!l) return false; out.list = l.id; });
  // repeat
  take(/\s(?:every\s+week|weekly|setiap\s+minggu|tiap\s+minggu|mingguan)(?=\s)/i, () => { out.repeat = {unit:'week', every:1, days:[]}; });
  take(new RegExp(`\\s(?:every|setiap|tiap)\\s+(?:hari\\s+)?${DAY_RE}((?:\\s*(?:,|and|dan|&)\\s*${DAY_RE})*)(?=\\s)`, 'i'), (m, d1, rest) => {
    const ds = [d1, ...(rest || '').split(/\s*(?:,|and|dan|&)\s*/).filter(Boolean)].map(dayIdx).filter(i => i >= 0);
    out.repeat = {unit:'week', every:1, days:[...new Set(ds)]};
    const wd = new Date().getDay(), nearest = [...ds].sort((a, b) => ((a - wd + 7) % 7) - ((b - wd + 7) % 7))[0];
    if (!out.due) out.due = nextWeekday(nearest);
  });
  take(/\s(?:every\s+weekday|weekdays|setiap\s+hari\s+kerja|tiap\s+hari\s+kerja|hari\s+kerja)(?=\s)/i, () => { out.repeat = {unit:'week', every:1, days:[1,2,3,4,5]}; });
  take(/\s(?:every|setiap|tiap)\s+(\d+)\s+(days?|hari|weeks?|minggu|months?|bulan|years?|tahun)(?=\s)/i, (m, n, u) => { out.repeat = {unit:/^d|^h/i.test(u) ? 'day' : /^w|^mi/i.test(u) ? 'week' : /^mo|^b/i.test(u) ? 'month' : 'year', every:+n}; });
  take(/\s(?:every\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?|setiap\s+tanggal\s+(\d{1,2})|tiap\s+tanggal\s+(\d{1,2}))(?=\s)/i, (m, a, b, c) => { const d = +(a || b || c); if (d < 1 || d > 31) return false; out.repeat = {unit:'month', every:1, day:d}; const t = today(); const cand = `${t.slice(0, 8)}${pad(Math.min(d, new Date(+t.slice(0, 4), +t.slice(5, 7), 0).getDate()))}`; out.due = cand >= t ? cand : addMonths(t, 1, d); });
  take(/\s(?:every\s+day|everyday|daily|setiap\s+hari|tiap\s+hari)(?=\s)/i, () => { out.repeat = {unit:'day', every:1}; });
  take(/\s(?:every\s+month|monthly|setiap\s+bulan|tiap\s+bulan|bulanan)(?=\s)/i, () => { out.repeat = {unit:'month', every:1}; });
  take(/\s(?:every\s+year|yearly|annually|setiap\s+tahun|tiap\s+tahun|tahunan)(?=\s)/i, () => { out.repeat = {unit:'year', every:1}; });
  // time
  const setTime = (h, m, ap) => { h = +h; m = +(m || 0); if (ap){ ap = ap.toLowerCase(); if (ap.startsWith('p') && h < 12) h += 12; if (ap.startsWith('a') && h === 12) h = 0; } if (h > 23 || m > 59) return false; out.time = `${pad(h)}:${pad(m)}`; };
  take(/\s(?:at\s+|jam\s+|pukul\s+|pk\.?\s*)?(\d{1,2})(?:[:.](\d{2}))?\s?(am|pm|a\.m\.|p\.m\.)(?=\s)/i, (m, h, mi, ap) => setTime(h, mi, ap));
  take(/\s(?:at\s+|jam\s+|pukul\s+|pk\.?\s*)?(\d{1,2})[:.](\d{2})(?=\s)/i, (m, h, mi) => setTime(h, mi));
  take(/\s(?:jam|pukul|pk\.?)\s*(\d{1,2})(?:\s+(pagi|siang|sore|malam))?(?=\s)/i, (m, h, p) => { h = +h; if (p && /sore|malam/i.test(p) && h < 12) h += 12; if (p && /siang/i.test(p) && h < 6) h += 12; return setTime(h, 0); });
  take(/\s(?:noon|siang\s+ini)(?=\s)/i, () => { out.time = '12:00'; });
  take(/\s(?:tonight|nanti\s+malam|malam\s+ini)(?=\s)/i, () => { out.time = out.time || '19:00'; out.due = out.due || today(); });
  take(/\s(?:this\s+morning|pagi\s+ini)(?=\s)/i, () => { out.time = out.time || '08:00'; out.due = out.due || today(); });
  // dates
  take(/\s(?:today|hari\s+ini|hr\s+ini|tdy)(?=\s)/i, () => { out.due = today(); });
  take(/\s(?:day\s+after\s+tomorrow|lusa)(?=\s)/i, () => { out.due = addDays(today(), 2); });
  take(/\s(?:tomorrow|tmr|tmrw|besok|bsk)(?=\s)/i, () => { out.due = addDays(today(), 1); });
  take(/\s(?:next\s+week|minggu\s+depan)(?=\s)/i, () => { out.due = nextWeekday(1, false); });
  take(/\s(?:next\s+month|bulan\s+depan)(?=\s)/i, () => { out.due = addMonths(today().slice(0, 8) + '01', 1); });
  take(/\s(?:this\s+weekend|weekend|akhir\s+pekan|weekend\s+ini)(?=\s)/i, () => { out.due = nextWeekday(6); });
  take(/\s(?:end\s+of\s+(?:the\s+)?month|akhir\s+bulan)(?=\s)/i, () => { const t = today(); out.due = ymd(new Date(+t.slice(0, 4), +t.slice(5, 7), 0)); });
  take(/\s(?:in\s+(\d+)\s+(days?|weeks?)|(\d+)\s+(hari|minggu)\s+lagi)(?=\s)/i, (m, a, u, b, u2) => { const n = +(a || b), w = /^w|^mi/i.test(u || u2); out.due = addDays(today(), n * (w ? 7 : 1)); });
  take(/\s(?:in\s+(\d+)\s+(hours?|minutes?|mins?)|(\d+)\s+(jam|menit)\s+lagi)(?=\s)/i, (m, a, u, b, u2) => { const n = +(a || b), hrs = /^h|^j/i.test(u || u2); const d = new Date(Date.now() + n * (hrs ? 3600e3 : 60e3)); out.due = ymd(d); out.time = `${pad(d.getHours())}:${pad(d.getMinutes())}`; });
  take(new RegExp(`\\s(?:next\\s+|on\\s+|hari\\s+)?${DAY_RE}(?:\\s+depan)?(?=\\s)`, 'i'), (m, d) => { const i = dayIdx(d); if (i < 0) return false; out.due = nextWeekday(i, !/next|depan/i.test(m)); });
  take(new RegExp(`\\s(?:on\\s+|tgl\\s+|tanggal\\s+)?(\\d{1,2})\\s+${MON_RE}(?:\\s+(\\d{4}))?(?=\\s)`, 'i'), (m, d, mo, y) => { const mi = monIdx(mo); if (mi == null) return false; const t = today(); let yy = +(y || t.slice(0, 4)); let c = `${yy}-${pad(mi + 1)}-${pad(+d)}`; if (!y && c < t) c = `${yy + 1}-${pad(mi + 1)}-${pad(+d)}`; out.due = c; });
  take(new RegExp(`\\s${MON_RE}\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?(?=\\s)`, 'i'), (m, mo, d, y) => { const mi = monIdx(mo); if (mi == null || +d > 31) return false; const t = today(); let yy = +(y || t.slice(0, 4)); let c = `${yy}-${pad(mi + 1)}-${pad(+d)}`; if (!y && c < t) c = `${yy + 1}-${pad(mi + 1)}-${pad(+d)}`; out.due = c; });
  take(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/, (m, d, mo, y) => { if (+mo > 12 || +d > 31) return false; const t = today(); let yy = y ? (y.length === 2 ? 2000 + +y : +y) : +t.slice(0, 4); let c = `${yy}-${pad(+mo)}-${pad(+d)}`; if (!y && c < t) c = `${yy + 1}-${pad(+mo)}-${pad(+d)}`; out.due = c; });
  if (out.time && !out.due) out.due = today();
  if (out.repeat && !out.due) out.due = today();
  out.title = s.replace(/\s+/g, ' ').trim();
  return out;
}

/* ---------- task helpers ---------- */
function isOver(t){ return !t.done && t.due && (t.due < today() || (t.due === today() && t.time && t.time < `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}` && false)); }
function sortTasks(a, b){
  const da = a.due || '9999', db = b.due || '9999';
  if (da !== db) return da.localeCompare(db);
  const ta = a.time || '99', tb = b.time || '99';
  if (ta !== tb) return ta.localeCompare(tb);
  return (b.prio || 0) - (a.prio || 0) || (a.order ?? a.created ?? 0) - (b.order ?? b.created ?? 0);
}
const open = () => tasks().filter(t => !t.done);
function doneOn(day){
  let n = 0;
  for (const t of tasks()){ if (t.done && t.doneAt && ymd(new Date(t.doneAt)) === day) n++; for (const d of t.log || []) if (d === day) n++; }
  return n;
}
/* ---------- creating & completing tasks ---------- */
function newTask(p){
  const t = {id:uid(), kind:'task', title:p.title || 'Untitled', notes:p.notes || '', list:p.list || 'inbox', due:p.due || null, time:p.time || null,
    remind:p.remind !== undefined ? p.remind : (p.time ? (settings().remindDefault || 'at') : null), repeat:p.repeat || null, prio:p.prio || 0, tags:p.tags || [], subs:p.subs || [],
    done:false, doneAt:null, created:Date.now(), order:Date.now(), log:[]};
  t.remindAt = remindAtOf(t); put(t); return t;
}
function completeTask(t){
  if (t.repeat){
    const nd = nextDue(t, today()), log = [...(t.log || []), today()].slice(-200);
    const n = {...t, due:nd, log, subs:(t.subs || []).map(s => ({...s, done:false})), lastDone:Date.now()};
    n.remindAt = remindAtOf(n); put(n);
    toast(`Done · next ${dayLabel(nd)}`, {label:'Undo', fn:() => { put({...t}); render(); }});
  } else {
    const n = {...t, done:true, doneAt:Date.now()}; n.remindAt = null; put(n);
    toast(`Done: ${t.title.length > 28 ? t.title.slice(0, 28) + '…' : t.title}`, {label:'Undo', fn:() => { const u = {...t}; u.remindAt = remindAtOf(u); put(u); render(); }});
  }
  const left = open().filter(x => x.due === today()).length;
  if (t.due === today() && !left){ celebrate();  }
}
function reopenTask(t){ const n = {...t, done:false, doneAt:null}; n.remindAt = remindAtOf(n); put(n); }

/* ---------- quick add sheet ---------- */
function quickSheet(preset = {}){
  S.qa = {list:preset.list || (S.ui.tab === 'list' && lists().some(l => l.id === S.ui.list) ? S.ui.list : 'inbox'), due:preset.due ?? null, prio:0, manualDue:preset.due !== undefined};
  S.nw = {task:'', ...S.nw, kind:'task', preset};
  openSheet(`${New.head('task')}
    <input class="qa" id="qaIn" value="${esc(S.nw.task)}" placeholder="e.g. Bayar listrik besok jam 9 #rumah !1" autocomplete="off" enterkeyhint="done">
    <div class="parsed" id="qaParsed"></div>
    <div class="qopts">
      <button class="chip sm" data-act="qaDue" data-d="${today()}">${I('sun', 14)}Today</button><button class="chip sm" data-act="qaDue" data-d="${addDays(today(), 1)}">Tomorrow</button>
      <button class="chip sm" data-act="qaDue" data-d="${nextWeekday(1, false)}">Next week</button><label class="chip sm" style="position:relative">${I('cal', 14)}Pick<input type="date" id="qaDate" style="position:absolute;inset:0;opacity:0"></label>
      <button class="chip sm" data-act="qaDue" data-d="">No date</button>
    </div>
    <div class="qopts"><select class="chip sm" id="qaList">${lists().map(l => `<option value="${l.id}" ${l.id === S.qa.list ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
      <button class="chip sm" data-act="qaPrio">Priority</button></div>
    <div class="note" style="margin:2px 2px 10px">Type naturally: <i>today, besok, lusa, senin, next week, 25 Nov, jam 9, 7pm, every monday, setiap hari, #tag, @list, !1</i></div>
    <div class="btnrow"><button class="btn" data-act="qaMore">More details…</button><button class="btn pri" data-act="qaAdd">Add</button></div>`, 'new');
  const inp = $('#qaIn'); inp.focus();
  inp.addEventListener('input', qaPreview); inp.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); qaAdd(true); } });
  $('#qaDate').addEventListener('change', e => { S.qa.due = e.target.value || null; S.qa.manualDue = true; qaPreview(); });
  $('#qaList').addEventListener('change', e => { S.qa.list = e.target.value; });
  qaPreview();
}
function qaParsed(){
  const p = parseQuick($('#qaIn')?.value || '');
  if (S.qa.manualDue && !/\S/.test(($('#qaIn')?.value || '').replace(p.title, '')) ) p.due = p.due || S.qa.due;
  if (S.qa.manualDue && p.due == null) p.due = S.qa.due;
  if (S.qa.prio) p.prio = S.qa.prio;
  if (!p.list) p.list = S.qa.list;
  return p;
}
function qaPreview(){
  const p = qaParsed(), el = $('#qaParsed'); if (!el) return;
  const c = [];
  if (p.due) c.push(`${dayLabel(p.due)}${p.time ? ' ' + timeLabel(p.time) : ''}`);
  if (p.time) c.push('Reminder');
  if (p.repeat) c.push(repeatLabel(p.repeat));
  if (p.prio) c.push(['', 'Low priority', 'Medium priority', 'High priority'][p.prio]);
  p.tags.forEach(g => c.push('#' + g));
  if (p.list !== 'inbox') c.push(listOf(p.list).name);
  el.innerHTML = c.map(x => `<span class="chip">${esc(x)}</span>`).join('');
  document.querySelectorAll('[data-act=qaDue]').forEach(b => b.classList.toggle('on', S.qa.manualDue && (b.dataset.d || null) === (S.qa.due || null)));
  const pb = document.querySelector('[data-act=qaPrio]'); if (pb) pb.textContent = ['Priority', 'Low', 'Medium', 'High'][S.qa.prio || 0];
}
function qaAdd(keepOpen){
  const p = qaParsed(); if (!p.title) return toast('Type a task first');
  const t = newTask(p); render();
  toast(`Added${t.due ? ' · ' + dayLabel(t.due) : ''}${t.time ? ' ' + timeLabel(t.time) : ''}`);
  if (keepOpen){ $('#qaIn').value = ''; qaPreview(); } else closeSheet();
}

/* ---------- task sheet ---------- */
function taskSheet(id){
  const t = clone(S.items[id]); if (!t) return;
  S.edit = t; drawTaskSheet();
}
function drawTaskSheet(){
  const t = S.edit, r = t.repeat;
  openSheet(`<div class="shead"><button class="ck big ${t.done ? 'on' : ''}" data-act="toggleEditDone" aria-label="Complete">${t.done ? ICON.check : ''}</button><input class="qa ttl" id="tTitle" value="${esc(t.title)}" autocomplete="off"><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <textarea class="tnotes" id="tNotes" placeholder="Add notes, links, details…">${esc(t.notes || '')}</textarea>
    <div class="subs"><div class="note b">Checklist ${(t.subs || []).length ? `· ${(t.subs || []).filter(s => s.done).length}/${t.subs.length}` : ''}</div>
      ${(t.subs || []).map(s => `<div class="subrow ${s.done ? 'done' : ''}"><button class="ck" data-act="subToggle" data-id="${s.id}">${s.done ? ICON.check : ''}</button><span>${esc(s.t)}</span><button class="x" data-act="subDel" data-id="${s.id}" aria-label="Remove">${I('x', 14)}</button></div>`).join('')}
      <div class="subadd"><input id="subIn" placeholder="+ Add a step" autocomplete="off" enterkeyhint="done"><button class="btn sm" data-act="subAdd">Add</button></div></div>
    <div class="field"><label>List</label><select id="tList">${lists().map(l => `<option value="${l.id}" ${l.id === t.list ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>
    <div class="field"><label>Date</label>${dateField('tDue', t.due)}</div>
    <div class="field"><label>Time</label><input type="time" id="tTime" value="${t.time || ''}"></div>
    <div class="field"><label>Reminder</label><select id="tRemind">${[['none','No reminder'],['at','At the time'],['5','5 min before'],['15','15 min before'],['30','30 min before'],['60','1 hour before'],['1440','1 day before']].map(([v, l]) => `<option value="${v}" ${String(t.remind ?? 'none') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label>Repeat</label><select id="tRep">${[['','Never'],['day','Every day'],['weekday','Every weekday'],['week','Every week'],['month','Every month'],['year','Every year'],['custom','Custom…']].map(([v, l]) => `<option value="${v}" ${repSel(r) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div id="repCustom">${repCustomHtml(r)}</div>
    <div class="note b">Priority</div>
    <div class="seg">${[[0,'None'],[1,'Low'],[2,'Medium'],[3,'High']].map(([v, l]) => `<button class="${(t.prio || 0) === v ? 'on' : ''}" data-act="tPrio" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="field"><label>Tags</label><input id="tTags" value="${esc((t.tags || []).map(g => '#' + g).join(' '))}" placeholder="#rumah #kantor" autocomplete="off"></div>
    ${t.repeat && (t.log || []).length ? `<div class="note">Done ${t.log.length} time${t.log.length === 1 ? '' : 's'} · last ${dayLabel(t.log[t.log.length - 1])}</div>` : ''}
    ${t.focusMin ? `<div class="note">${t.focusMin} minutes focused on this</div>` : ''}
    <div class="btnrow"><button class="btn" data-act="focusTask">${I('timer', 15)}Focus on this</button><button class="btn pri" data-act="saveTask">Save</button></div>
    <div class="btnrow"><button class="btn" data-act="dupTask">Duplicate</button><button class="btn danger" data-act="delTask">Delete</button></div>`, 'drawer');
  $('#tRep').addEventListener('change', e => { readTaskSheet(); const v = e.target.value; S.edit.repeat = v === '' ? null : v === 'day' ? {unit:'day', every:1} : v === 'weekday' ? {unit:'week', every:1, days:[1,2,3,4,5]} : v === 'week' ? {unit:'week', every:1, days:[]} : v === 'month' ? {unit:'month', every:1} : v === 'year' ? {unit:'year', every:1} : {unit:'week', every:1, days:[parseD(S.edit.due || today()).getDay()], custom:true}; if (S.edit.repeat && !S.edit.due) S.edit.due = today(); drawTaskSheet(); });
  $('#subIn').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); ACT.subAdd(); } });
}
function repSel(r){ if (!r) return ''; if (r.custom) return 'custom'; if (r.unit === 'day' && (r.every || 1) === 1) return 'day'; if (r.unit === 'week' && r.days?.length === 5 && !r.days.includes(0) && !r.days.includes(6) && (r.every || 1) === 1) return 'weekday'; if (r.unit === 'week' && !r.days?.length && (r.every || 1) === 1) return 'week'; if (r.unit === 'month' && (r.every || 1) === 1) return 'month'; if (r.unit === 'year') return 'year'; return 'custom'; }
function repCustomHtml(r){
  if (!r || repSel(r) !== 'custom') return r ? `<div class="note" style="margin:-2px 4px 8px">${esc(repeatLabel(r))} · <label><input type="checkbox" id="tFromDone" ${r.from === 'done' ? 'checked' : ''}> count from when I finish</label></div>` : '';
  return `<div class="field"><label>Every</label><input id="rEvery" inputmode="numeric" value="${r.every || 1}" style="max-width:60px"><select id="rUnit">${[['day','days'],['week','weeks'],['month','months'],['year','years']].map(([v, l]) => `<option value="${v}" ${r.unit === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${r.unit === 'week' ? `<div class="days">${[1,2,3,4,5,6,0].map(d => `<button class="${(r.days || []).includes(d) ? 'on' : ''}" data-act="rDay" data-d="${d}">${WD[d].slice(0, 2)}</button>`).join('')}</div>` : ''}
    ${r.unit === 'month' ? `<div class="field"><label>On day</label><input id="rDayN" inputmode="numeric" value="${r.day || +(S.edit.due || today()).slice(8)}"></div>` : ''}
    <label class="toggle"><span>Count from when I finish it<br><small class="muted">Instead of from the due date (good for “water plants every 3 days”)</small></span><input type="checkbox" id="tFromDone" ${r.from === 'done' ? 'checked' : ''}></label>`;
}
function readTaskSheet(){
  const t = S.edit; if (!t || !$('#tTitle')) return t;
  t.title = $('#tTitle').value.trim() || t.title; t.notes = $('#tNotes').value; t.list = $('#tList').value;
  t.due = $('#tDue').value || null; t.time = $('#tTime').value || null; t.remind = $('#tRemind').value;
  if (t.remind === 'none') t.remind = null;
  t.tags = [...new Set(($('#tTags').value.match(/#?[\p{L}\p{N}_-]+/gu) || []).map(x => x.replace(/^#/, '').toLowerCase()))];
  if (t.repeat){
    if ($('#rEvery')){ t.repeat.every = Math.max(1, parseInt($('#rEvery').value) || 1); t.repeat.unit = $('#rUnit').value; }
    if ($('#rDayN')) t.repeat.day = Math.min(31, Math.max(1, parseInt($('#rDayN').value) || 1));
    if ($('#tFromDone')) t.repeat.from = $('#tFromDone').checked ? 'done' : 'due';
  }
  return t;
}

/* ---------- lists ---------- */
function listSheet(id){
  const l = id ? clone(S.items[id]) : {id:'', kind:'list', name:'', emoji:'📋', color:PALETTE[Math.floor(Math.random() * PALETTE.length)]};
  S.edit = l;
  openSheet(`<div class="shead"><h3>${id ? 'Edit list' : 'New list'}</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <div class="field"><label>Name</label><input id="lName" value="${esc(l.name)}" placeholder="Work, Home, Groceries…" autocomplete="off"></div>
    <div class="swatches">${PALETTE.map(c => `<button class="${c === l.color ? 'on' : ''}" style="background:${c}" data-act="lColor" data-c="${c}" aria-label="Colour"></button>`).join('')}</div>
    <div class="btnrow"><button class="btn pri" data-act="saveList">${id ? 'Save' : 'Create list'}</button></div>
    ${id ? '<div class="btnrow"><button class="btn danger" data-act="delList">Delete list</button></div>' : ''}`);
  if (!id) $('#lName').focus();
}

/* ---------- habits ---------- */
const habitCount = (h, d) => h.salat ? PL.prayed(d) : h.plan ? (PL.v(d, h.pid) ? 1 : 0) : S.items[`hl:${h.id}:${d}`]?.n || 0;
function habitDueOn(h, d){ const days = h.days && h.days.length ? h.days : [0,1,2,3,4,5,6]; return days.includes(parseD(d).getDay()) && d >= ymd(new Date(h.created || 0)); }
function habitStreak(h){
  let n = 0, d = today(); const target = h.target || 1;
  if (habitDueOn(h, d) && habitCount(h, d) < target) d = addDays(d, -1);
  for (let i = 0; i < 400; i++){
    if (habitDueOn(h, d)){ if (habitCount(h, d) >= target) n++; else break; }
    else if (d < ymd(new Date(h.created || 0))) break;
    d = addDays(d, -1);
  }
  return n;
}
function habitBest(h){
  let best = 0, cur = 0; const start = ymd(new Date(h.created || Date.now())), target = h.target || 1;
  for (let d = start; d <= today(); d = addDays(d, 1)){ if (!habitDueOn(h, d)) continue; if (habitCount(h, d) >= target){ cur++; best = Math.max(best, cur); } else if (d < today()) cur = 0; }
  return best;
}
function habitRate(h, days = 30){
  let due = 0, ok = 0;
  for (let i = 0; i < days; i++){ const d = addDays(today(), -i); if (!habitDueOn(h, d)) continue; if (d === today() && habitCount(h, d) < (h.target || 1)) continue; due++; if (habitCount(h, d) >= (h.target || 1)) ok++; }
  return due ? Math.round(ok / due * 100) : 0;
}
function habitChip(h){
  const n = habitCount(h, today()), t = h.target || 1, done = n >= t;
  return `<button class="hchip ${done ? 'done' : ''}" style="--hc:${h.color}" data-act="habitTap" data-id="${h.id}"><span class="hr" style="--p:${Math.min(100, n / t * 100)}">${done ? '✓' : h.emoji}</span>${esc(h.name)}${t > 1 ? ` <small class="muted">${n}/${t}</small>` : ''}</button>`;
}
function habitSheet(id){
  const h = id ? clone(S.items[id]) : {id:'', kind:'habit', name:'', emoji:'', color:PALETTE[2], days:[], target:1, unit:'', remind:null};
  S.edit = h; drawHabitSheet();
}
function drawHabitSheet(){
  const h = S.edit;
  openSheet(`<div class="shead"><h3>${h.id ? 'Edit habit' : 'New habit'}</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <div class="field"><label>Habit</label><input id="hName" value="${esc(h.name)}" placeholder="Drink water, Read, Stretch…" autocomplete="off"></div>
    <div class="emojis">${'💧 📖 🧘 🏃 💪 🥗 😴 🦷 💊 ✍️ 🎸 🧹 🌱 🙏 🚶 📵'.split(' ').map(e => `<button class="${e === h.emoji ? 'on' : ''}" data-act="hEmoji" data-e="${e}">${e}</button>`).join('')}</div>
    <div class="swatches">${PALETTE.map(c => `<button class="${c === h.color ? 'on' : ''}" style="background:${c}" data-act="hColor" data-c="${c}" aria-label="Colour"></button>`).join('')}</div>
    <div class="note b">Which days</div>
    <div class="days">${[1,2,3,4,5,6,0].map(d => `<button class="${!h.days?.length || h.days.includes(d) ? 'on' : ''}" data-act="hDay" data-d="${d}">${WD[d].slice(0, 2)}</button>`).join('')}</div>
    <div class="field"><label>Times a day</label><input id="hTarget" inputmode="numeric" value="${h.target || 1}" style="max-width:70px"><input id="hUnit" value="${esc(h.unit || '')}" placeholder="glasses, pages… (optional)"></div>
    <div class="field"><label>Reminder</label><input type="time" id="hRemind" value="${h.remind || ''}"></div>
    <div class="btnrow"><button class="btn pri" data-act="saveHabit">${h.id ? 'Save' : 'Add habit'}</button></div>
    ${h.id ? '<div class="btnrow"><button class="btn danger" data-act="delHabit">Delete habit</button></div>' : ''}`);
}
function readHabitSheet(){ const h = S.edit; h.name = $('#hName').value.trim(); h.target = Math.max(1, parseInt($('#hTarget').value) || 1); h.unit = $('#hUnit').value.trim(); h.remind = $('#hRemind').value || null; return h; }
function habitDetail(id){
  const h = habitById(id); if (!h) return;
  const weeks = 15, end = today(), endDow = (parseD(end).getDay() + 6) % 7, start = addDays(end, -(weeks * 7 - 1) - (6 - endDow) + 0);
  let cells = '';
  for (let i = 0; i < weeks * 7; i++){ const d = addDays(start, i); if (d > end){ cells += '<i class="n"></i>'; continue; } const n = habitCount(h, d), lv = n >= (h.target || 1) ? 'l2' : n > 0 ? 'l1' : ''; cells += `<i class="${lv}" title="${d}: ${n}"></i>`; }
  openSheet(`<div class="shead"><h3>${esc(h.name)}</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <div class="hstats" style="grid-template-columns:repeat(3,1fr)">${[['Streak', habitStreak(h) + ' days'], ['Best', habitBest(h)], ['30 days', habitRate(h) + '%']].map(([a, b]) => `<div class="hst"><small class="muted">${a}</small><b style="display:block;font-size:18px">${b}</b></div>`).join('')}</div>
    <div class="heat" style="--hc:${h.color}">${cells}</div><div class="note">Last ${weeks} weeks · ${(h.days?.length && h.days.length < 7) ? 'on ' + [...h.days].sort().map(d => WD[d]).join(', ') : 'every day'}${h.target > 1 ? ` · ${h.target} ${esc(h.unit || 'times')} a day` : ''}${h.remind ? ' · reminder ' + h.remind : ''}</div>
    ${h.salat ? `${prayBeads(today())}<div class="note">Tap once for on time, twice for late, a third time to clear.</div><div class="btnrow"><button class="btn pri" data-act="editHabit" data-id="${h.id}">Open My 2027</button></div>` : h.plan ? `${h.goal || h.low ? `<div class="note">${h.goal ? 'For ' + esc(h.goal) : ''}${h.goal && h.low ? ' · ' : ''}${h.low ? 'Light version: ' + esc(h.low) : ''}</div>` : ''}
    <div class="btnrow">${PL.v(today(), h.pid) ? `<button class="btn" data-act="habitMinus" data-id="${h.id}">Undo today</button>` : h.low ? `<button class="btn" data-act="lightHabit" data-id="${h.id}">Did the light version</button>` : ''}<button class="btn pri" data-act="editHabit" data-id="${h.id}">Edit in My 2027</button></div>`
    : `<div class="btnrow"><button class="btn" data-act="habitMinus" data-id="${h.id}">Undo one today</button><button class="btn pri" data-act="editHabit" data-id="${h.id}">Edit</button></div>`}`);
}
function streakPill(){
  let n = 0, d = today(); if (!doneOn(d)) d = addDays(d, -1);
  for (let i = 0; i < 365 && doneOn(d); i++){ n++; d = addDays(d, -1); }
  return n >= 2 ? `<span class="pill">🔥 ${n}-day streak</span>` : '';
}

/* ---------- focus timer ---------- */
const Focus = {
  cur(){ return items('focus').find(f => !f.end) || null; },
  active(){ const f = this.cur(); return !!f && !f.paused; },
  left(f = this.cur()){ if (!f) return 0; return f.paused ? f.left : Math.max(0, Math.round((Date.parse(f.endsAt) - Date.now()) / 1000)); },
  start(min, taskId, type = 'work'){
    const cur = this.cur(); if (cur) this.stop(false);
    const f = {id:'f' + uid(), kind:'focus', type, min, brk:S.ui.brkMin || settings().focus?.brk || 5, task:taskId || null, start:new Date().toISOString(), endsAt:new Date(Date.now() + min * 60000).toISOString(), paused:false, left:null, end:null, done:false};
    S.ui.justDone = null; if (type === 'work') S.ui.walkAt = Date.now(); put(f); this.loop(); render(); wake(true);
  },
  pause(){ const f = this.cur(); if (!f || f.paused) return; put({...f, paused:true, left:this.left(f), endsAt:null}); this.loop(); render(); },
  resume(){ const f = this.cur(); if (!f || !f.paused) return; put({...f, paused:false, endsAt:new Date(Date.now() + f.left * 1000).toISOString(), left:null}); this.loop(); render(); },
  stop(save = true){
    const f = this.cur(); if (!f) return;
    const spent = Math.round((f.min * 60 - this.left(f)) / 60);
    wake(false); S.ui.justDone = null;
    if (spent < 1) remove(f); // stopped within the first minute: don't log an empty session
    else put({...f, end:new Date().toISOString(), done:false, spent, paused:false, endsAt:null});
    if (save && f.type === 'work' && spent > 0 && f.task && S.items[f.task]) put({...S.items[f.task], focusMin:(S.items[f.task].focusMin || 0) + spent});
    this.loop(); render();
  },
  finish(f){
    put({...f, end:new Date().toISOString(), done:true, spent:f.min, endsAt:null});
    if (f.type === 'work'){
      if (f.task && S.items[f.task]) put({...S.items[f.task], focusMin:(S.items[f.task].focusMin || 0) + f.min});
      S.ui.jumpAt = Date.now(); celebrate(); S.ui.justDone = {type:'work', min:f.min, brk:f.brk || S.ui.brkMin || settings().focus?.brk || 5, task:f.task};
      toast(`${f.min} minutes done. Take a break?`, {label:`${S.ui.justDone.brk}-min break`, fn:() => Focus.start(S.ui.justDone?.brk || 5, f.task, 'break')});
    } else { S.ui.justDone = {type:'break', task:f.task}; toast('Break’s over. Ready for another round?', {label:'Start', fn:() => Focus.start(S.ui.focusMin || settings().focus?.work || 25, f.task)}); }
    wake(false);
    try { if (document.visibilityState === 'visible' && navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch(e){}
    render();
  },
  loop(){
    clearInterval(S.tick); S.tick = null;
    if (!this.cur()) return paintMini();
    S.tick = setInterval(() => {
      const f = this.cur(); if (!f){ clearInterval(S.tick); S.tick = null; return paintMini(); }
      if (!f.paused && this.left(f) <= 0) return this.finish(f);
      paintTimer(); paintMini();
    }, 1000);
    paintMini();
  }
};
const mmss = s => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
function focusMinutes(day){ return items('focus').filter(f => f.type !== 'break' && f.start && ymd(new Date(f.start)) === day).reduce((a, f) => a + (f.end ? (f.spent || 0) : Math.round((f.min * 60 - Focus.left(f)) / 60)), 0); }
function paintTimer(){
  const f = Focus.cur(), el = $('#tmrTime') || $('#fsTime'); if (!el) return;
  const left = f ? Focus.left(f) : (S.ui.focusMin || settings().focus?.work || 25) * 60, tot = f ? f.min * 60 : left;
  el.textContent = mmss(left);
  const ft = $('#fsTime'); if (ft){ ft.textContent = mmss(left); const fb = $('#fsBar'); if (fb) fb.style.width = (100 * (1 - left / tot)).toFixed(2) + '%'; }
  FocusSky.paint();
}
function paintMini(){
  let m = $('#minipill'); const f = Focus.cur();
  if (!f || S.ui.tab === 'focus' || document.body.classList.contains('signedout')){ if (m) m.remove(); return; }
  if (!m){ m = document.createElement('button'); m.id = 'minipill'; m.className = 'minipill'; m.dataset.act = 'tab'; m.dataset.tab = 'focus'; document.body.appendChild(m); }
  m.classList.toggle('brk', f.type === 'break');
  m.innerHTML = `${I(f.type === 'break' ? 'coffee' : 'timer', 15, 2)} ${mmss(Focus.left(f))}${f.paused ? ' · paused' : ''}`;
}
/* ---------- week stats ---------- */
function weekStats(){ return Array.from({length:7}, (_, i) => addDays(today(), i - 6)).map(d => ({d, n:doneOn(d), f:focusMinutes(d)})); }
function weekBars(w){
  const max = Math.max(3, ...w.map(x => x.n));
  return `<div class="weekbars">${w.map(x => `<div class="${x.d === today() ? 'now' : ''}"><em>${x.n || ''}</em><i style="height:${Math.round(x.n / max * 76)}px"></i><small>${WD[parseD(x.d).getDay()].slice(0, 2)}</small></div>`).join('')}</div>
    <div class="legend2"><span><i></i>Tasks done</span><span>🍅 ${w.reduce((a, x) => a + x.f, 0)} min focused</span></div>`;
}

/* ---------- reminders settings ---------- */
async function notifySheet(){
  const s = settings(), sub = Push.supported() ? await Push.current() : null, ok = Push.supported() && !!CFG.vapidPublicKey && Store.mode === 'cloud';
  openSheet(`<div class="shead"><h3>Notifications</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    ${!ok ? `<div class="banner" style="margin-bottom:10px">${Store.mode !== 'cloud' ? 'Sign in to use notifications.' : !CFG.vapidPublicKey ? 'Add vapidPublicKey to config.js (the same one as Dompet).' : 'This browser can’t do push notifications. On iPhone, open Beres from its Home Screen icon (Share → Add to Home Screen).'}</div>` : ''}
    <label class="toggle"><span><b>This device</b><br><small class="muted">${sub ? 'Getting Beres notifications' : 'Not getting notifications yet'}</small></span><input type="checkbox" id="nDev" ${sub ? 'checked' : ''} ${ok ? '' : 'disabled'}></label>
    <div class="note">You’ll get: task reminders at the time you set · habit reminders · when a focus session ends.</div>
    <label class="toggle"><span>Morning plan<br><small class="muted">A summary of today’s tasks</small></span><input type="checkbox" id="nPlan" ${s.plan?.on !== false ? 'checked' : ''}></label>
    <div class="field"><label>At</label><input type="time" id="nPlanT" value="${s.plan?.time || '07:30'}"></div>
    <div class="field"><label>Untimed tasks</label><input type="time" id="nAllDay" value="${s.allDayTime || '09:00'}"></div>
    <div class="note">Tasks with a date but no time remind you at this time if you set a reminder.</div>
    <div class="field"><label>New timed tasks</label><select id="nDef">${[['at','Remind at the time'],['15','15 min before'],['30','30 min before'],['none','No reminder']].map(([v, l]) => `<option value="${v}" ${(s.remindDefault || 'at') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="btnrow"><button class="btn" data-act="nTest" ${sub ? '' : 'disabled'}>Send a test</button><button class="btn pri" data-act="nSave">Save</button></div>`);
}
function focusSettingsSheet(){
  const f = settings().focus || {work:25, brk:5};
  openSheet(`<div class="shead"><h3>Focus timer</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <div class="field"><label>Focus</label><input id="fsW" inputmode="numeric" value="${f.work}"> min</div>
    <div class="field"><label>Break</label><input id="fsB" inputmode="numeric" value="${f.brk}"> min</div>
    <div class="field"><label>Daily goal</label><input id="fsG" inputmode="numeric" value="${f.goal || 120}"> min</div>
    <div class="btnrow"><button class="btn pri" data-act="fsSave">Save</button></div>`);
}
function saveSettings(patch){ put({...settings(), ...patch, id:'settings', kind:'settings'}); }

/* ---------- home screen widget (Scriptable) ---------- */
function widgetScript(token){
  const site = location.href.split('#')[0].split('?')[0];
  return `// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: check-circle;
// Beres widget — made ${today()}. Name this script "Beres".
// It holds a private key that can see and tick off your tasks and habits. Don't share it.
const SUPABASE_URL = ${JSON.stringify(CFG.supabaseUrl)};
const API_KEY = ${JSON.stringify(CFG.supabaseAnonKey)};
const TOKEN = ${JSON.stringify(token)};
const APP_URL = ${JSON.stringify(site)};
` + WIDGET_BODY;
}
async function widgetSheet(){
  if (Store.mode !== 'cloud') return toast('Sign in first to set up the widget');
  let n = 0; try { const {data} = await Store.sb.from('beres_widget_tokens').select('token').eq('user_id', Store.uid); n = (data || []).length; } catch(e){}
  openSheet(`<div class="shead"><h3>Home screen widget</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <div class="wprev"><div class="wp"><div class="wh"><b>✓ Beres · Today</b><span>1/4 ⊕</span></div><div class="wr"><i></i>Bayar listrik<em>9:00</em></div><div class="wr"><i></i>Olahraga<em>🔁 18:00</em></div><div class="wr"><i></i>Telepon mama<em>20:00</em></div><div class="wc"><span>✓ 💧 8/8</span><span>📖</span></div></div></div>
    <ol class="steps">
      <li>Install <b>Scriptable</b> (free) from the App Store.</li>
      <li>Tap <b>Create widget script</b> below, then <b>Copy</b>.</li>
      <li>In Scriptable tap <b>+</b>, paste, and name the script <b>Beres</b> (tap the title at the top).</li>
      <li>Long-press your Home Screen → <b>Edit</b> → <b>Add Widget</b> → <b>Scriptable</b> → pick Medium or Large → <b>Add</b>.</li>
      <li>Tap the new widget (still wiggling) and set <b>Script</b> to <i>Beres</i>. Leave the rest as is.</li>
    </ol>
    <div class="note">Tap a task to tick it off · tap a habit to check in · tap ⊕ to add a task · tap anywhere else for a quick checklist. Each tap opens Scriptable for a moment — swipe home and the widget catches up. Lock Screen widgets work too.</div>
    <div class="note">✨ Bonus: make a Shortcut <i>“Add to Beres”</i> with <b>Dictate Text</b> → Scriptable <b>Run Script</b> (Beres, Parameter: Dictated Text, Show When Run off). Then say “Hey Siri, add to Beres”.</div>
    <div class="btnrow"><button class="btn pri" data-act="widgetMake">Create widget script</button></div>
    ${n ? `<div class="btnrow"><button class="btn danger" data-act="widgetOff">Disconnect ${n === 1 ? 'the widget' : 'all ' + n + ' widgets'}</button></div>` : ''}`);
}
function scriptSheet(code){
  openSheet(`<div class="shead"><h3>Widget script</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <div class="note">Copy all of this, then paste it into a new script in Scriptable named <b>Beres</b>.</div>
    <textarea class="tnotes code" id="wCode" readonly>${esc(code)}</textarea>
    <div class="btnrow"><button class="btn pri" data-act="widgetCopy">Copy</button></div>`);
}

function keysSheet(){
  const k = (...ks) => `<span class="k">${ks.map(x => x === '–' ? '–' : `<kbd>${x}</kbd>`).join('')}</span>`;
  openSheet(`<div class="shead"><h3>Keyboard shortcuts</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
    <div class="keys">
      <h4>Anywhere</h4>
      ${k('N')}<span>New task</span>
      ${k('/')}<span>Search</span>
      ${k('1','–','6')}<span>Today · Upcoming · Lists · Habits · Focus · More</span>
      ${k('Esc')}<span>Close a panel</span>
      ${k('?')}<span>Show this list</span>
      ${k('[')}<span>Collapse or expand the sidebar (desktop)</span>
      <h4>Focus page</h4>
      ${k('F')}<span>Full-screen timer</span>
      ${k('Space')}<span>Pause or resume</span>
      <h4>In quick add</h4>
      ${k('Enter')}<span>Add, and keep typing the next one</span>
      <h4>With the mouse</h4>
      <span class="k">Hover</span><span>A task shows ☀️ Today · 📅 +1 day · 🍅</span>
      <span class="k">Drag</span><span>Move a card to another day in Upcoming</span>
    </div>`);
}

/* ---------- focus: scene, break length, finished state, full screen ---------- */
function brkMin(){ return S.ui.brkMin || settings().focus?.brk || 5; }
function breakPicker(fs){
  const b = brkMin(), opts = [5, 10, 15], custom = !opts.includes(b);
  return `<div class="brkrow"><span>☕ Break</span>${opts.map(v => `<button class="chip sm ${v === b ? 'on' : ''}" data-act="fBrk" data-m="${v}">${v} min</button>`).join('')}${fs ? '' : `<label class="chip sm fcustom ${custom ? 'on' : ''}"><input id="fBrkMin" type="number" inputmode="numeric" min="1" max="60" placeholder="Custom" value="${custom ? b : ''}" style="width:${custom ? String(b).length + .6 : 6.2}ch" oninput="this.style.width=(this.value ? this.value.length + .6 : 6.2) + 'ch'"> min</label>`}</div>`;
}
function doneOffer(){
  const j = S.ui.justDone; if (!j) return '';
  return j.type === 'work'
    ? `<div class="doneoffer"><b>🍅 ${j.min} minutes done. Nice work!</b><div class="ctl"><button class="btn pri" data-act="fBreakNow">☕ Start ${brkMin()}-min break</button><button class="btn" data-act="fSkipBreak">Skip break</button></div></div>`
    : `<div class="doneoffer"><b>☕ Break’s over.</b><div class="ctl"><button class="btn pri" data-act="fStart">▶ Focus ${S.ui.focusMin || settings().focus?.work || 25} min</button><button class="btn" data-act="fSkipBreak">Not now</button></div></div>`;
}
function paintFs(){
  let el = $('#fsfocus');
  if (!S.ui.full){ if (el) el.remove(); return; }
  if (!el){ el = document.createElement('div'); el.id = 'fsfocus'; el.className = 'fsfocus'; document.body.appendChild(el); }
  el.innerHTML = fsHtml(); paintTimer();
}
function openFull(){
  S.ui.full = true; paintFs();
  const el = $('#fsfocus');
  try { const r = el.requestFullscreen?.() || el.webkitRequestFullscreen?.(); r?.catch?.(() => {}); } catch(e){}
  wake(!!Focus.active());
}
function closeFull(){
  S.ui.full = false; paintFs();
  try { if (document.fullscreenElement) document.exitFullscreen(); else if (document.webkitFullscreenElement) document.webkitExitFullscreen(); } catch(e){}
  if (!Focus.active()) wake(false);
}
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { if (!document.fullscreenElement && !document.webkitFullscreenElement && S.ui.full) closeFull(); }));
// keep the screen awake while a session runs (where the browser allows it)
let wakeLock = null;
async function wake(on){
  try {
    if (on && !wakeLock && navigator.wakeLock && document.visibilityState === 'visible'){ wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener?.('release', () => { wakeLock = null; }); }
    if (!on && wakeLock){ await wakeLock.release(); wakeLock = null; }
  } catch(e){ wakeLock = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Focus.active()) wake(true); });

/* ---------- desktop layouts (≥1000px wide) ---------- */
const DESK = () => innerWidth >= 1000;
const fullDay = d => ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][parseD(d).getDay()];

function nextWeekdayFrom(dow){ const t = today(); let n = (dow - parseD(t).getDay() + 7) % 7; if (n === 0) n = 7; return addDays(t, n); }
function openDatePop(id, anchor){
  const t = S.items[id]; if (!t) return;
  S.dp = {id, month:(t.due || today()).slice(0, 7), anchor:anchor.getBoundingClientRect()};
  drawDatePop();
}
// a date field for forms: a hidden input plus a button that opens the same picker as tasks
const dfLabel = v => v ? `${dayLabel(v, true)}${/^(Today|Tomorrow|Yesterday)$/.test(dayLabel(v, true)) ? ` · ${parseD(v).getDate()} ${MON[parseD(v).getMonth()]}` : /,/.test(dayLabel(v)) ? '' : ` · ${parseD(v).getDate()} ${MON[parseD(v).getMonth()]}`}` : 'No date';
function dateField(id, value, quick = 'task'){
  return `<input type="hidden" id="${id}" value="${value || ''}"><button type="button" class="dfield" data-act="dfOpen" data-for="${id}" data-q="${quick}">${I('cal', 15)}<span>${dfLabel(value)}</span>${I('chevd', 14)}</button>`;
}
function openDateField(btn){
  const id = btn.dataset.for, v = $('#' + id).value;
  if (S.dp && S.dp.field === id) return closeDatePop();
  S.dp = {field:id, btn, q:btn.dataset.q, month:(v || today()).slice(0, 7), anchor:btn.getBoundingClientRect()};
  drawDatePop();
}
function drawDatePop(){
  const dp = S.dp; if (!dp) return;
  const t = dp.field ? {due:$('#' + dp.field)?.value || null} : S.items[dp.id], td = today(), [y, m] = dp.month.split('-').map(Number);
  const first = new Date(y, m - 1, 1), lead = (first.getDay() + 6) % 7, days = new Date(y, m, 0).getDate();
  const sat = parseD(td).getDay() === 6 ? td : nextWeekdayFrom(6);
  const quick = dp.q === 'paid' ? [[I('sun', 15), 'Today', td], [I('repeat', 15), 'Yesterday', addDays(td, -1)]]
    : [[I('sun', 15), 'Today', td], [I('arrow', 15), 'Tomorrow', addDays(td, 1)], [I('coffee', 15), 'This weekend', sat], [I('cal', 15), 'Next week', nextWeekdayFrom(1)], ...(dp.q === 'req' ? [] : [[I('x', 15), 'No date', '']])];
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<i></i>';
  for (let n = 1; n <= days; n++){
    const ds = `${y}-${pad(m)}-${pad(n)}`;
    cells += `<button class="${ds === t.due ? 'sel' : ''} ${ds === td ? 'now' : ''} ${ds < td && dp.q !== 'paid' ? 'past' : ''} ${[0, 6].includes(new Date(y, m - 1, n).getDay()) ? 'wkend' : ''}" data-act="dpPick" data-d="${ds}">${n}</button>`;
  }
  let el = $('#datepop');
  if (!el){ el = document.createElement('div'); el.id = 'datepop'; el.className = 'datepop'; document.body.appendChild(el); }
  el.innerHTML = `<div class="dpq">${quick.map(([e, l, ds]) => `<button class="${(ds || null) === (t.due || null) ? 'on' : ''}" data-act="dpPick" data-d="${ds}"><span>${e}</span>${l}<em>${ds ? WD[parseD(ds).getDay()] + (ds === td || ds === addDays(td, 1) || ds === addDays(td, -1) ? '' : ' ' + parseD(ds).getDate()) : ''}</em></button>`).join('')}</div>
    <div class="dpm"><div class="dph"><button data-act="dpNav" data-n="-1" aria-label="Previous month">‹</button><b>${['January','February','March','April','May','June','July','August','September','October','November','December'][m - 1]} ${y}</b><button data-act="dpNav" data-n="1" aria-label="Next month">›</button></div>
    <div class="dpw">${['Mo','Tu','We','Th','Fr','Sa','Su'].map((x, i) => `<span class="${i > 4 ? 'wkend' : ''}">${x}</span>`).join('')}</div><div class="dpg">${cells}</div></div>`;
  const a = dp.anchor, W = 300, H = el.offsetHeight || 380;
  let left = Math.min(a.right - W, innerWidth - W - 12), top = a.bottom + 6;
  if (top + H > innerHeight - 12) top = Math.max(12, a.top - H - 6);
  el.style.left = Math.max(12, left) + 'px'; el.style.top = top + 'px';
}
function closeDatePop(){ $('#datepop')?.remove(); S.dp = null; }
document.addEventListener('mousedown', e => { if (S.dp && !e.target.closest('#datepop') && !e.target.closest('[data-act=qDate]')) closeDatePop(); });
addEventListener('scroll', () => { if (S.dp) closeDatePop(); }, true);

const WIDGET_BODY = "\n// ---------- shared with the app ----------\nconst uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);\nconst pad = n => String(n).padStart(2, '0');\nconst ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;\nconst today = () => ymd(new Date());\nconst sleep = ms => new Promise(r => setTimeout(r, ms));\nconst clone = o => JSON.parse(JSON.stringify(o));\nconst parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };\nconst addDays = (s, n) => { const d = parseD(s); return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };\nconst daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);\nfunction addMonths(s, n, day){ const [y, m, d] = s.split('-').map(Number); const f = new Date(y, m - 1 + n, 1), last = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate(); return ymd(new Date(f.getFullYear(), f.getMonth(), Math.min(day || d, last))); }\nconst WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];\nfunction dayLabel(s, long){\n  const n = daysBetween(today(), s), d = parseD(s);\n  if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday';\n  if (n > 1 && n < 7) return long ? `${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d.getDay()]}` : WD[d.getDay()];\n  return `${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;\n}\nconst timeLabel = t => t ? t.replace(/^0/, '') : '';\n/* ---------- dates for tasks ---------- */\nfunction remindAtOf(t){\n  if (t.done || !t.due || t.remind == null || t.remind === 'none') return null;\n  const [h, m] = (t.time || settings().allDayTime || '09:00').split(':').map(Number);\n  const d = parseD(t.due); d.setHours(h, m, 0, 0);\n  const before = t.remind === 'at' ? 0 : +t.remind || 0;\n  return new Date(d.getTime() - before * 60000).toISOString();\n}\nfunction nextDue(t, fromDate){\n  const r = t.repeat; if (!r) return null;\n  const base = r.from === 'done' ? (fromDate || today()) : (t.due || today()), every = Math.max(1, r.every || 1);\n  if (r.unit === 'day') return addDays(base, every);\n  if (r.unit === 'week'){\n    const days = (r.days && r.days.length) ? [...r.days].sort() : null;\n    if (!days) return addDays(base, 7 * every);\n    const bd = parseD(base).getDay();\n    for (let k = 1; k <= 7; k++){ const wd = (bd + k) % 7; if (days.includes(wd)){ const jump = (bd + k) >= 7 && every > 1 ? 7 * (every - 1) : 0; return addDays(base, k + jump); } }\n  }\n  if (r.unit === 'month') return addMonths(base, every, r.day || +((t.due || base).slice(8)));\n  if (r.unit === 'year') return addMonths(base, 12 * every);\n  return addDays(base, 1);\n}\nfunction repeatLabel(r){\n  if (!r) return '';\n  const e = r.every || 1;\n  if (r.unit === 'day') return e === 1 ? 'Every day' : `Every ${e} days`;\n  if (r.unit === 'week'){\n    if (r.days?.length === 5 && [1,2,3,4,5].every(d => r.days.includes(d))) return 'Every weekday';\n    const ds = r.days?.length ? ' on ' + [...r.days].sort().map(d => WD[d]).join(', ') : '';\n    return (e === 1 ? 'Every week' : `Every ${e} weeks`) + ds;\n  }\n  if (r.unit === 'month') return (e === 1 ? 'Every month' : `Every ${e} months`) + (r.day ? ` on the ${r.day}${[,'st','nd','rd'][r.day % 10 > 3 || Math.floor(r.day / 10) === 1 ? 0 : r.day % 10] || 'th'}` : '');\n  if (r.unit === 'year') return e === 1 ? 'Every year' : `Every ${e} years`;\n  return 'Repeats';\n}\n\n/* ---------- quick add: understands English and Indonesian ---------- */\nconst DAYS_EN = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'], DAYS_ID = ['minggu','senin','selasa','rabu','kamis','jumat','sabtu'];\nconst DAY_RE = '(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|minggu|senin|selasa|rabu|kamis|jum\\'?at|sabtu)';\nconst MON_RE = '(jan(?:uari|uary)?|feb(?:ruari|ruary)?|mar(?:et|ch)?|apr(?:il)?|mei|may|jun(?:i|e)?|jul(?:i|y)?|agu(?:stus)?|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|nov(?:ember)?|des(?:ember)?|dec(?:ember)?)';\nfunction dayIdx(w){ w = w.toLowerCase().replace(\"'\", ''); let i = DAYS_ID.indexOf(w); if (i >= 0) return i; return DAYS_EN.findIndex(d => d.startsWith(w.slice(0, 3))); }\nfunction monIdx(w){ w = w.toLowerCase(); const map = {jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11}; return map[w.slice(0, 3)]; }\nfunction nextWeekday(i, includeToday = true){ const d = new Date().getDay(); let k = (i - d + 7) % 7; if (k === 0 && !includeToday) k = 7; return addDays(today(), k); }\nfunction parseQuick(text){\n  let s = ' ' + text + ' ';\n  const out = {title:'', due:null, time:null, repeat:null, prio:0, tags:[], list:null};\n  const take = (re, fn) => { s = s.replace(re, (...m) => { const r = fn(...m); return r === false ? m[0] : ' '; }); };\n  // priority\n  take(/\\s(!{1,3}|p[123])(?=\\s)/i, (m, p) => { const v = p.toLowerCase(); out.prio = v === '!!!' || v === 'p1' || v === '!1' ? 3 : v === '!!' || v === 'p2' ? 2 : v === '!' ? 3 : 1; });\n  take(/\\s!([123])(?=\\s)/, (m, n) => { out.prio = 4 - +n; });\n  // tags and list\n  take(/\\s#([\\p{L}\\p{N}_-]+)/gu, (m, t) => { out.tags.push(t.toLowerCase()); });\n  take(/\\s@([\\p{L}\\p{N}_-]+)/u, (m, n) => { const l = lists().find(x => x.name.toLowerCase().replace(/\\s+/g, '').startsWith(n.toLowerCase())); if (!l) return false; out.list = l.id; });\n  // repeat\n  take(/\\s(?:every\\s+week|weekly|setiap\\s+minggu|tiap\\s+minggu|mingguan)(?=\\s)/i, () => { out.repeat = {unit:'week', every:1, days:[]}; });\n  take(new RegExp(`\\\\s(?:every|setiap|tiap)\\\\s+(?:hari\\\\s+)?${DAY_RE}((?:\\\\s*(?:,|and|dan|&)\\\\s*${DAY_RE})*)(?=\\\\s)`, 'i'), (m, d1, rest) => {\n    const ds = [d1, ...(rest || '').split(/\\s*(?:,|and|dan|&)\\s*/).filter(Boolean)].map(dayIdx).filter(i => i >= 0);\n    out.repeat = {unit:'week', every:1, days:[...new Set(ds)]};\n    const wd = new Date().getDay(), nearest = [...ds].sort((a, b) => ((a - wd + 7) % 7) - ((b - wd + 7) % 7))[0];\n    if (!out.due) out.due = nextWeekday(nearest);\n  });\n  take(/\\s(?:every\\s+weekday|weekdays|setiap\\s+hari\\s+kerja|tiap\\s+hari\\s+kerja|hari\\s+kerja)(?=\\s)/i, () => { out.repeat = {unit:'week', every:1, days:[1,2,3,4,5]}; });\n  take(/\\s(?:every|setiap|tiap)\\s+(\\d+)\\s+(days?|hari|weeks?|minggu|months?|bulan|years?|tahun)(?=\\s)/i, (m, n, u) => { out.repeat = {unit:/^d|^h/i.test(u) ? 'day' : /^w|^mi/i.test(u) ? 'week' : /^mo|^b/i.test(u) ? 'month' : 'year', every:+n}; });\n  take(/\\s(?:every\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?|setiap\\s+tanggal\\s+(\\d{1,2})|tiap\\s+tanggal\\s+(\\d{1,2}))(?=\\s)/i, (m, a, b, c) => { const d = +(a || b || c); if (d < 1 || d > 31) return false; out.repeat = {unit:'month', every:1, day:d}; const t = today(); const cand = `${t.slice(0, 8)}${pad(Math.min(d, new Date(+t.slice(0, 4), +t.slice(5, 7), 0).getDate()))}`; out.due = cand >= t ? cand : addMonths(t, 1, d); });\n  take(/\\s(?:every\\s+day|everyday|daily|setiap\\s+hari|tiap\\s+hari)(?=\\s)/i, () => { out.repeat = {unit:'day', every:1}; });\n  take(/\\s(?:every\\s+month|monthly|setiap\\s+bulan|tiap\\s+bulan|bulanan)(?=\\s)/i, () => { out.repeat = {unit:'month', every:1}; });\n  take(/\\s(?:every\\s+year|yearly|annually|setiap\\s+tahun|tiap\\s+tahun|tahunan)(?=\\s)/i, () => { out.repeat = {unit:'year', every:1}; });\n  // time\n  const setTime = (h, m, ap) => { h = +h; m = +(m || 0); if (ap){ ap = ap.toLowerCase(); if (ap.startsWith('p') && h < 12) h += 12; if (ap.startsWith('a') && h === 12) h = 0; } if (h > 23 || m > 59) return false; out.time = `${pad(h)}:${pad(m)}`; };\n  take(/\\s(?:at\\s+|jam\\s+|pukul\\s+|pk\\.?\\s*)?(\\d{1,2})(?:[:.](\\d{2}))?\\s?(am|pm|a\\.m\\.|p\\.m\\.)(?=\\s)/i, (m, h, mi, ap) => setTime(h, mi, ap));\n  take(/\\s(?:at\\s+|jam\\s+|pukul\\s+|pk\\.?\\s*)?(\\d{1,2})[:.](\\d{2})(?=\\s)/i, (m, h, mi) => setTime(h, mi));\n  take(/\\s(?:jam|pukul|pk\\.?)\\s*(\\d{1,2})(?:\\s+(pagi|siang|sore|malam))?(?=\\s)/i, (m, h, p) => { h = +h; if (p && /sore|malam/i.test(p) && h < 12) h += 12; if (p && /siang/i.test(p) && h < 6) h += 12; return setTime(h, 0); });\n  take(/\\s(?:noon|siang\\s+ini)(?=\\s)/i, () => { out.time = '12:00'; });\n  take(/\\s(?:tonight|nanti\\s+malam|malam\\s+ini)(?=\\s)/i, () => { out.time = out.time || '19:00'; out.due = out.due || today(); });\n  take(/\\s(?:this\\s+morning|pagi\\s+ini)(?=\\s)/i, () => { out.time = out.time || '08:00'; out.due = out.due || today(); });\n  // dates\n  take(/\\s(?:today|hari\\s+ini|hr\\s+ini|tdy)(?=\\s)/i, () => { out.due = today(); });\n  take(/\\s(?:day\\s+after\\s+tomorrow|lusa)(?=\\s)/i, () => { out.due = addDays(today(), 2); });\n  take(/\\s(?:tomorrow|tmr|tmrw|besok|bsk)(?=\\s)/i, () => { out.due = addDays(today(), 1); });\n  take(/\\s(?:next\\s+week|minggu\\s+depan)(?=\\s)/i, () => { out.due = nextWeekday(1, false); });\n  take(/\\s(?:next\\s+month|bulan\\s+depan)(?=\\s)/i, () => { out.due = addMonths(today().slice(0, 8) + '01', 1); });\n  take(/\\s(?:this\\s+weekend|weekend|akhir\\s+pekan|weekend\\s+ini)(?=\\s)/i, () => { out.due = nextWeekday(6); });\n  take(/\\s(?:end\\s+of\\s+(?:the\\s+)?month|akhir\\s+bulan)(?=\\s)/i, () => { const t = today(); out.due = ymd(new Date(+t.slice(0, 4), +t.slice(5, 7), 0)); });\n  take(/\\s(?:in\\s+(\\d+)\\s+(days?|weeks?)|(\\d+)\\s+(hari|minggu)\\s+lagi)(?=\\s)/i, (m, a, u, b, u2) => { const n = +(a || b), w = /^w|^mi/i.test(u || u2); out.due = addDays(today(), n * (w ? 7 : 1)); });\n  take(/\\s(?:in\\s+(\\d+)\\s+(hours?|minutes?|mins?)|(\\d+)\\s+(jam|menit)\\s+lagi)(?=\\s)/i, (m, a, u, b, u2) => { const n = +(a || b), hrs = /^h|^j/i.test(u || u2); const d = new Date(Date.now() + n * (hrs ? 3600e3 : 60e3)); out.due = ymd(d); out.time = `${pad(d.getHours())}:${pad(d.getMinutes())}`; });\n  take(new RegExp(`\\\\s(?:next\\\\s+|on\\\\s+|hari\\\\s+)?${DAY_RE}(?:\\\\s+depan)?(?=\\\\s)`, 'i'), (m, d) => { const i = dayIdx(d); if (i < 0) return false; out.due = nextWeekday(i, !/next|depan/i.test(m)); });\n  take(new RegExp(`\\\\s(?:on\\\\s+|tgl\\\\s+|tanggal\\\\s+)?(\\\\d{1,2})\\\\s+${MON_RE}(?:\\\\s+(\\\\d{4}))?(?=\\\\s)`, 'i'), (m, d, mo, y) => { const mi = monIdx(mo); if (mi == null) return false; const t = today(); let yy = +(y || t.slice(0, 4)); let c = `${yy}-${pad(mi + 1)}-${pad(+d)}`; if (!y && c < t) c = `${yy + 1}-${pad(mi + 1)}-${pad(+d)}`; out.due = c; });\n  take(new RegExp(`\\\\s${MON_RE}\\\\s+(\\\\d{1,2})(?:,?\\\\s+(\\\\d{4}))?(?=\\\\s)`, 'i'), (m, mo, d, y) => { const mi = monIdx(mo); if (mi == null || +d > 31) return false; const t = today(); let yy = +(y || t.slice(0, 4)); let c = `${yy}-${pad(mi + 1)}-${pad(+d)}`; if (!y && c < t) c = `${yy + 1}-${pad(mi + 1)}-${pad(+d)}`; out.due = c; });\n  take(/\\s(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{2,4}))?(?=\\s)/, (m, d, mo, y) => { if (+mo > 12 || +d > 31) return false; const t = today(); let yy = y ? (y.length === 2 ? 2000 + +y : +y) : +t.slice(0, 4); let c = `${yy}-${pad(+mo)}-${pad(+d)}`; if (!y && c < t) c = `${yy + 1}-${pad(+mo)}-${pad(+d)}`; out.due = c; });\n  if (out.time && !out.due) out.due = today();\n  if (out.repeat && !out.due) out.due = today();\n  out.title = s.replace(/\\s+/g, ' ').trim();\n  return out;\n}\n\n// ---------- nothing to edit below ----------\nconst BLUE1 = new Color(\"#1a45b8\"), BLUE2 = new Color(\"#0d2a7a\"), WHITE = Color.white();\nconst SOFT = new Color(\"#ffffff\", 0.75), FAINT = new Color(\"#ffffff\", 0.35), CHIP = new Color(\"#ffffff\", 0.14);\nconst AMBER = new Color(\"#fde68a\"), PINK = new Color(\"#fecaca\"), INK = new Color(\"#1238a0\");\nconst RUN = URLScheme.forRunningScript();\nconst act = (a, id) => `${RUN}${RUN.includes(\"?\") ? \"&\" : \"?\"}act=${a}${id ? \"&id=\" + encodeURIComponent(id) : \"\"}`;\nconst CACHE = (() => { try { const fm = FileManager.local(); return fm.joinPath(fm.documentsDirectory(), \"beres-widget-cache.json\"); } catch (e) { return null; } })();\n\n// ---------- data ----------\nlet ITEMS = {}, OFFLINE = false, LOADED_AT = null;\nconst items = (k) => Object.values(ITEMS).filter((x) => x && x.kind === k && !x.del);\nconst settings = () => ITEMS.settings || { allDayTime: \"09:00\" };\nconst lists = () => [{ id: \"inbox\", kind: \"list\", name: \"Inbox\", emoji: \"\ud83d\udce5\" }, ...items(\"list\")];\nconst listOf = (id) => lists().find((l) => l.id === id) || lists()[0];\n\nasync function rpc(fn, body) {\n  const req = new Request(SUPABASE_URL + \"/rest/v1/rpc/\" + fn);\n  req.method = \"POST\";\n  req.headers = { apikey: API_KEY, \"Content-Type\": \"application/json\" };\n  if (!API_KEY.startsWith(\"sb_\")) req.headers[\"Authorization\"] = \"Bearer \" + API_KEY;\n  req.body = JSON.stringify(body);\n  req.timeoutInterval = 15;\n  const d = await req.loadJSON();\n  if (d && !Array.isArray(d) && typeof d === \"object\" && (d.code || d.message)) throw new Error(d.message || \"Error\");\n  return d;\n}\nasync function load() {\n  try {\n    const rows = await rpc(\"beres_widget_get\", { p_token: TOKEN });\n    if (rows === null) throw new Error(\"KEY\");\n    ITEMS = {}; for (const r of rows) ITEMS[r.id] = r;\n    LOADED_AT = Date.now();\n    try { if (CACHE) FileManager.local().writeString(CACHE, JSON.stringify({ at: LOADED_AT, items: ITEMS })); } catch (e) {}\n  } catch (e) {\n    if (String(e.message) === \"KEY\") throw e;\n    const fm = CACHE && FileManager.local();\n    if (!fm || !fm.fileExists(CACHE)) throw e;\n    const c = JSON.parse(fm.readString(CACHE)); ITEMS = c.items || {}; LOADED_AT = c.at; OFFLINE = true;\n  }\n}\nasync function save(rows) {\n  for (const o of rows) { o.updated = Date.now(); ITEMS[o.id] = o; }\n  await rpc(\"beres_widget_put\", { p_token: TOKEN, p_rows: rows });\n  try { if (CACHE) FileManager.local().writeString(CACHE, JSON.stringify({ at: Date.now(), items: ITEMS })); } catch (e) {}\n}\n\n// ---------- the same rules as the app ----------\nconst sortTasks = (a, b) => (a.due || \"9999\").localeCompare(b.due || \"9999\") || (a.time || \"99:99\").localeCompare(b.time || \"99:99\") || (b.prio || 0) - (a.prio || 0) || (a.order || 0) - (b.order || 0);\nfunction todayOpen() { const t = today(); return items(\"task\").filter((x) => !x.done && x.due && x.due <= t).sort((a, b) => ((a.due < t) - (b.due < t)) * -1 || sortTasks(a, b)); }\nfunction doneToday() {\n  const t = today();\n  return items(\"task\").filter((x) => (x.done && x.doneAt && ymd(new Date(x.doneAt)) === t) || (x.repeat && (x.log || []).includes(t)));\n}\nconst habitCount = (h, d) => (ITEMS[`hl:${h.id}:${d}`] || {}).n || 0;\nfunction habitDueOn(h, d) { const days = h.days && h.days.length ? h.days : [0, 1, 2, 3, 4, 5, 6]; return days.includes(parseD(d).getDay()); }\nconst habitsToday = () => items(\"habit\").filter((h) => !h.archived && habitDueOn(h, today())).sort((a, b) => (a.order || 0) - (b.order || 0));\n\nfunction completeTask(t) {\n  if (t.repeat) {\n    const nd = nextDue(t, today());\n    const n = { ...t, due: nd, log: [...(t.log || []), today()].slice(-200), subs: (t.subs || []).map((s) => ({ ...s, done: false })), lastDone: Date.now() };\n    n.remindAt = remindAtOf(n); return n;\n  }\n  return { ...t, done: true, doneAt: Date.now(), remindAt: null };\n}\nfunction reopenTask(t) { const n = { ...t, done: false, doneAt: null }; n.remindAt = remindAtOf(n); return n; }\nfunction newTask(p) {\n  const t = { id: uid(), kind: \"task\", title: p.title || \"Untitled\", notes: \"\", list: p.list || \"inbox\", due: p.due || null, time: p.time || null,\n    remind: p.time ? (settings().remindDefault === \"none\" ? null : settings().remindDefault || \"at\") : null, repeat: p.repeat || null, prio: p.prio || 0,\n    tags: p.tags || [], subs: [], done: false, doneAt: null, created: Date.now(), order: Date.now(), log: [] };\n  t.remindAt = remindAtOf(t); return t;\n}\nconst rel = (d) => { const l = dayLabel(d, true); return /^(Today|Tomorrow|Yesterday)$/.test(l) ? l.toLowerCase() : l; };\nfunction whenText(t) {\n  const bits = [];\n  if (t.due && t.due < today()) bits.push(dayLabel(t.due));\n  if (t.time) bits.push(timeLabel(t.time));\n  return bits.join(\" \");\n}\nfunction sub(t) {\n  const b = [];\n  if (t.due && t.due < today()) b.push(\"\u26a0\ufe0f \" + dayLabel(t.due));\n  if (t.time) b.push(\"\ud83d\udd58 \" + timeLabel(t.time));\n  if (t.repeat) b.push(\"\ud83d\udd01 \" + repeatLabel(t.repeat));\n  if ((t.subs || []).length) b.push(`\u2611\ufe0f ${t.subs.filter((s) => s.done).length}/${t.subs.length}`);\n  if (t.list && t.list !== \"inbox\") { const l = listOf(t.list); b.push(`${l.emoji || \"\ud83d\udccb\"} ${l.name}`); }\n  return b.join(\"  \u00b7  \");\n}\n\n// ---------- the widget ----------\nconst sym = (name, size, color) => { const s = SFSymbol.named(name); s.applyFont(Font.systemFont(size)); const i = s.image; return { i, color, size }; };\nfunction img(stack, s) { const w = stack.addImage(s.i); w.tintColor = s.color; w.imageSize = new Size(s.size, s.size); return w; }\nfunction text(stack, str, size, color, weight) {\n  const t = stack.addText(str);\n  t.font = weight === \"bold\" ? Font.boldRoundedSystemFont(size) : weight === \"semi\" ? Font.semiboldRoundedSystemFont(size) : Font.regularRoundedSystemFont(size);\n  t.textColor = color || WHITE; t.lineLimit = 1; t.minimumScaleFactor = 0.75;\n  return t;\n}\nfunction background(w) {\n  const g = new LinearGradient(); g.colors = [BLUE1, BLUE2]; g.locations = [0, 1];\n  g.startPoint = new Point(0, 0); g.endPoint = new Point(1, 1); w.backgroundGradient = g;\n}\nfunction header(w, open, done, fam) {\n  const h = w.addStack(); h.centerAlignContent();\n  img(h, sym(\"checkmark.circle.fill\", 13, WHITE)); h.addSpacer(4);\n  text(h, fam === \"small\" ? \"Beres\" : `Beres \u00b7 ${WD[new Date().getDay()]} ${new Date().getDate()} ${MON[new Date().getMonth()]}`, 12, SOFT, \"semi\");\n  h.addSpacer();\n  const tot = open + done;\n  if (tot) text(h, `${done}/${tot}`, 12, SOFT, \"semi\");\n  if (fam !== \"small\") {\n    h.addSpacer(8);\n    const add = h.addStack(); add.url = act(\"add\");\n    img(add, sym(\"plus.circle.fill\", 20, WHITE));\n  }\n}\nfunction taskRow(w, t, size) {\n  const r = w.addStack(); r.centerAlignContent(); r.url = act(\"done\", t.id);\n  const over = t.due && t.due < today();\n  img(r, sym(\"circle\", size + 2, t.prio === 3 ? PINK : over ? AMBER : FAINT));\n  r.addSpacer(7);\n  text(r, t.title, size, WHITE, \"semi\");\n  r.addSpacer();\n  const wt = whenText(t);\n  if (wt) text(r, (t.repeat ? \"\ud83d\udd01 \" : \"\") + wt, size - 2, over ? AMBER : SOFT);\n  return r;\n}\nfunction habitStrip(w, hs, max) {\n  const s = w.addStack(); s.centerAlignContent();\n  for (const h of hs.slice(0, max)) {\n    const n = habitCount(h, today()), tgt = h.target || 1, ok = n >= tgt;\n    const c = s.addStack(); c.centerAlignContent(); c.backgroundColor = ok ? new Color(\"#ffffff\", 0.9) : CHIP; c.cornerRadius = 9; c.setPadding(3, 7, 3, 7);\n    c.url = act(\"habit\", h.id);\n    text(c, (ok ? \"\u2713 \" : \"\") + (h.emoji || \"\u2728\") + (tgt > 1 ? ` ${n}/${tgt}` : \"\"), 11, ok ? INK : WHITE, \"semi\");\n    s.addSpacer(5);\n  }\n  if (hs.length > max) text(s, `+${hs.length - max}`, 11, SOFT);\n  s.addSpacer();\n}\nfunction footer(w, more) {\n  const f = w.addStack(); f.centerAlignContent();\n  if (more > 0) { text(f, `+${more} more`, 10, SOFT, \"semi\"); }\n  f.addSpacer();\n  if (LOADED_AT) text(f, (OFFLINE ? \"offline \u00b7 \" : \"\") + new Date(LOADED_AT).toTimeString().slice(0, 5), 9, FAINT);\n}\nfunction build() {\n  const fam = config.widgetFamily || \"medium\";\n  const open = todayOpen(), done = doneToday().length, hs = habitsToday();\n  const w = new ListWidget();\n  w.url = RUN;\n  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);\n\n  if (fam === \"accessoryInline\") { w.addText(open.length ? `\u2713 ${open.length} left \u00b7 ${open[0].title}` : \"\u2713 All done today\"); return w; }\n  if (fam === \"accessoryCircular\") {\n    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();\n    text(s, open.length ? String(open.length) : \"\u2713\", 18, null, \"bold\"); text(s, open.length ? \"left\" : \"done\", 9);\n    return w;\n  }\n  if (fam === \"accessoryRectangular\") {\n    text(w, `\u2713 Beres \u00b7 ${open.length ? open.length + \" left\" : \"all done\"}`, 12, null, \"semi\");\n    for (const t of open.slice(0, 2)) text(w, `${t.time ? timeLabel(t.time) + \" \" : \"\u25cb \"}${t.title}`, 12);\n    if (!open.length) text(w, hs.length ? `${hs.filter((h) => habitCount(h, today()) >= (h.target || 1)).length}/${hs.length} habits` : \"Nothing left \ud83c\udf89\", 12);\n    return w;\n  }\n\n  background(w);\n  w.setPadding(13, 14, 11, 14);\n  header(w, open.length, done, fam);\n\n  if (fam === \"small\") {\n    w.addSpacer(6);\n    text(w, open.length ? String(open.length) : \"\u2713\", 30, null, \"bold\");\n    text(w, open.length ? (open.length === 1 ? \"task left\" : \"tasks left\") : \"all done today\", 11, SOFT);\n    w.addSpacer();\n    if (open[0]) { text(w, open[0].title, 13, null, \"semi\"); const wt = whenText(open[0]); if (wt) text(w, wt, 11, SOFT); }\n    else if (hs.length) text(w, `${hs.filter((h) => habitCount(h, today()) >= (h.target || 1)).length}/${hs.length} habits`, 12, SOFT, \"semi\");\n    return w;\n  }\n\n  w.addSpacer(fam === \"large\" ? 10 : 7);\n  const size = fam === \"large\" ? 15 : 13;\n  let maxRows = fam === \"large\" ? 9 : (hs.length ? 3 : 4);\n  if (!open.length) {\n    w.addSpacer();\n    text(w, \"All clear \u2728\", fam === \"large\" ? 20 : 16, null, \"bold\");\n    text(w, done ? `${done} done today. Nice.` : \"Nothing due today. Tap + to add one.\", 12, SOFT);\n    w.addSpacer();\n  } else {\n    const shown = open.slice(0, maxRows);\n    shown.forEach((t, i) => { taskRow(w, t, size); if (i < shown.length - 1) w.addSpacer(fam === \"large\" ? 9 : 6); });\n    w.addSpacer();\n  }\n  if (fam === \"large\") {\n    const tmr = items(\"task\").filter((x) => !x.done && x.due === addDays(today(), 1)).sort(sortTasks);\n    if (tmr.length && open.length < 7) {\n      text(w, \"TOMORROW\", 10, FAINT, \"bold\"); w.addSpacer(4);\n      for (const t of tmr.slice(0, 7 - Math.max(open.length, 2))) { text(w, `${t.time ? timeLabel(t.time) + \"  \" : \"\u25cb  \"}${t.title}`, 12, SOFT); w.addSpacer(3); }\n      w.addSpacer();\n    }\n  }\n  if (hs.length) { habitStrip(w, hs, fam === \"large\" ? 6 : 5); w.addSpacer(4); }\n  footer(w, open.length - Math.min(open.length, maxRows));\n  return w;\n}\nfunction errorWidget(msg) {\n  const w = new ListWidget(); background(w); w.setPadding(14, 14, 14, 14);\n  text(w, \"\u2713 Beres\", 13, null, \"bold\"); w.addSpacer(6);\n  const t = text(w, msg, 12, SOFT); t.lineLimit = 4;\n  w.url = APP_URL; return w;\n}\n\n// ---------- inside Scriptable: a quick checklist ----------\nlet NOTE = null; // {text, undo}\nasync function quickAdd(textIn) {\n  let txt = textIn;\n  if (!txt) {\n    const a = new Alert(); a.title = \"New task\";\n    a.message = \"Type naturally: besok jam 9, every monday, #tag, @list, !1\";\n    a.addTextField(\"Bayar listrik besok jam 9\", \"\");\n    a.addAction(\"Add\"); a.addAction(\"Add another\"); a.addCancelAction(\"Cancel\");\n    const r = await a.presentAlert(); if (r < 0) return false;\n    txt = a.textFieldValue(0).trim(); if (!txt) return false;\n    const p = parseQuick(txt); if (!p.due && !p.repeat) p.due = today();\n    const t = newTask(p); await save([t]);\n    NOTE = { text: `\u2795 ${t.title}${t.due ? \" \u00b7 \" + rel(t.due) : \"\"}${t.time ? \" \" + timeLabel(t.time) : \"\"}` };\n    if (r === 1) return quickAdd();\n    return true;\n  }\n  const p = parseQuick(txt); if (!p.due && !p.repeat) p.due = today();\n  const t = newTask(p); await save([t]); return t;\n}\nasync function doDone(id) {\n  const t = ITEMS[id]; if (!t) return;\n  if (t.done) { await save([reopenTask(t)]); NOTE = { text: `\u21a9\ufe0f Reopened ${t.title}` }; return; }\n  const before = JSON.parse(JSON.stringify(t));\n  const n = completeTask(t); await save([n]);\n  NOTE = { text: t.repeat ? `\ud83d\udd01 ${t.title} \u00b7 next ${rel(n.due)}` : `\u2705 ${t.title}`, undo: before };\n}\nasync function doHabit(id, toggle) {\n  const h = ITEMS[id]; if (!h) return;\n  const d = today(), key = `hl:${h.id}:${d}`, cur = habitCount(h, d), tgt = h.target || 1;\n  if (cur >= tgt) { if (!toggle) { NOTE = { text: `${h.emoji || \"\u2728\"} ${h.name} is already done today` }; return; } await save([{ id: key, kind: \"hlog\", habit: h.id, date: d, n: 0 }]); NOTE = { text: `${h.emoji || \"\u2728\"} Check-in removed` }; return; }\n  await save([{ id: key, kind: \"hlog\", habit: h.id, date: d, n: cur + 1 }]);\n  NOTE = { text: cur + 1 >= tgt ? `${h.emoji || \"\u2728\"} ${h.name} done \ud83d\udd25` : `${h.emoji || \"\u2728\"} ${h.name} ${cur + 1}/${tgt}`, undo: ITEMS[key] && { id: key, kind: \"hlog\", habit: h.id, date: d, n: cur } };\n}\n\nfunction row(table, title, subtitle, opts = {}) {\n  const r = new UITableRow(); r.dismissOnSelect = false; r.height = opts.height || (subtitle ? 58 : 46);\n  if (opts.header) { r.isHeader = true; r.height = 34; }\n  if (opts.bg) r.backgroundColor = opts.bg;\n  if (opts.icon !== undefined) { const c = r.addText(opts.icon); c.widthWeight = 9; c.titleFont = Font.systemFont(20); c.titleColor = opts.iconColor || INK; }\n  const c = r.addText(title, subtitle || null); c.widthWeight = opts.right ? 66 : 91;\n  c.titleFont = opts.header ? Font.boldRoundedSystemFont(13) : Font.semiboldRoundedSystemFont(16);\n  if (opts.header) c.titleColor = INK;\n  if (opts.muted) c.titleColor = Color.gray();\n  if (subtitle) { c.subtitleFont = Font.regularRoundedSystemFont(12); c.subtitleColor = Color.gray(); }\n  if (opts.right) { const rc = r.addText(opts.right); rc.widthWeight = 25; rc.rightAligned(); rc.titleFont = Font.semiboldRoundedSystemFont(13); rc.titleColor = opts.rightColor || Color.gray(); }\n  if (opts.onSelect) r.onSelect = opts.onSelect;\n  table.addRow(r); return r;\n}\nasync function checklist() {\n  const table = new UITable(); table.showSeparators = true;\n  const busy = async (fn) => { try { await fn(); } catch (e) { NOTE = { text: \"\u26a0\ufe0f \" + (e.message || e) }; } draw(); };\n  function draw() {\n    table.removeAllRows();\n    const open = todayOpen(), done = doneToday(), hs = habitsToday(), t = today();\n    row(table, `Today \u00b7 ${WD[new Date().getDay()]} ${new Date().getDate()} ${MON[new Date().getMonth()]}`, `${done.length} done \u00b7 ${open.length} left${OFFLINE ? \" \u00b7 offline copy\" : \"\"}`, { icon: \"\u2713\", height: 64 });\n    if (NOTE) row(table, NOTE.text, NOTE.undo ? \"Tap to undo\" : null, { bg: new Color(\"#e8eefc\"), icon: \"\", onSelect: NOTE.undo ? () => busy(async () => { const u = NOTE.undo; NOTE = null; await save([u]); NOTE = { text: \"\u21a9\ufe0f Undone\" }; }) : null });\n    row(table, \"Add a task\", \"besok jam 9 \u00b7 every monday \u00b7 #tag \u00b7 !1\", { icon: \"\uff0b\", onSelect: () => busy(() => quickAdd()) });\n    const over = open.filter((x) => x.due < t), tod = open.filter((x) => x.due === t);\n    if (over.length) { row(table, `OVERDUE \u00b7 ${over.length}`, null, { header: true }); over.forEach((x) => row(table, x.title, sub(x), { icon: \"\u25cb\", iconColor: new Color(\"#d98a0b\"), onSelect: () => busy(() => doDone(x.id)) })); }\n    row(table, `TODAY \u00b7 ${tod.length}`, null, { header: true });\n    if (!tod.length) row(table, over.length ? \"Nothing else for today\" : \"All clear \u2728\", null, { muted: true });\n    tod.forEach((x) => row(table, x.title, sub(x) || null, { icon: \"\u25cb\", iconColor: x.prio === 3 ? new Color(\"#d1453b\") : INK, onSelect: () => busy(() => doDone(x.id)) }));\n    if (hs.length) {\n      row(table, \"HABITS\", null, { header: true });\n      hs.forEach((h) => { const n = habitCount(h, t), tgt = h.target || 1, ok = n >= tgt;\n        row(table, `${h.emoji || \"\u2728\"}  ${h.name}`, null, { right: ok ? \"Done \u2713\" : tgt > 1 ? `${n}/${tgt}` : \"Tap\", rightColor: ok ? INK : Color.gray(), onSelect: () => busy(() => doHabit(h.id, true)) }); });\n    }\n    const tmr = items(\"task\").filter((x) => !x.done && x.due === addDays(t, 1)).sort(sortTasks);\n    if (tmr.length) { row(table, `TOMORROW \u00b7 ${tmr.length}`, null, { header: true }); tmr.slice(0, 6).forEach((x) => row(table, x.title, sub(x) || null, { icon: \"\u25cb\", iconColor: Color.gray(), muted: true, onSelect: () => busy(() => doDone(x.id)) })); }\n    if (done.length) { row(table, `DONE TODAY \u00b7 ${done.length}`, null, { header: true }); done.forEach((x) => row(table, x.title, x.repeat ? \"\ud83d\udd01 next \" + rel(x.due) : \"Tap to reopen\", { icon: \"\u2713\", muted: true, onSelect: x.repeat ? null : () => busy(() => doDone(x.id)) })); }\n    row(table, \"Open Beres\", null, { icon: \"\u2197\ufe0e\", onSelect: () => Safari.open(APP_URL) });\n    table.reload();\n  }\n  draw();\n  await table.present(false);\n}\n\n// ---------- run ----------\nconst qp = args.queryParameters || {};\ntry {\n  await load();\n  if (config.runsInWidget) Script.setWidget(build());\n  else if (args.shortcutParameter || config.runsWithSiri) {\n    // Shortcuts / Siri: \"Add to Beres\" with the text as input\n    const said = String(args.shortcutParameter || \"\").trim();\n    if (said) { const t = await quickAdd(said); Script.setShortcutOutput(`Added \u201c${t.title}\u201d${t.due ? \" for \" + rel(t.due) : \"\"}${t.time ? \" at \" + timeLabel(t.time) : \"\"}.`); }\n    else { const o = todayOpen(); Script.setShortcutOutput(o.length ? `${o.length} left today: ${o.slice(0, 5).map((x) => x.title).join(\", \")}.` : \"Nothing left for today.\"); }\n  } else {\n    if (qp.act === \"done\" && qp.id) await doDone(qp.id);\n    if (qp.act === \"habit\" && qp.id) await doHabit(qp.id, false);\n    if (qp.act === \"add\") await quickAdd();\n    if (config.runsInApp && !qp.preview) await checklist();\n    else if (qp.preview) await build().presentMedium();\n  }\n} catch (e) {\n  const msg = String(e.message) === \"KEY\" ? \"This widget key was disconnected. Make a new widget script in Beres \u2192 More \u2192 Home screen widget.\" : \"Can\u2019t reach Beres right now. \" + (e.message || \"\");\n  if (config.runsInWidget) Script.setWidget(errorWidget(msg));\n  else if (config.runsWithSiri || args.shortcutParameter) Script.setShortcutOutput(msg);\n  else { const a = new Alert(); a.title = \"Beres\"; a.message = msg; a.addAction(\"OK\"); await a.present(); }\n}\nScript.complete();\n";
/* ---------- Dompet link: bills & instalments from Dompet, ticked off here ---------- */
// Same Supabase project and sign-in as Dompet, so Beres can read Dompet's rows (dompet_docs) directly.
// Nothing is copied into Beres: paying here writes the payment into Dompet, exactly as Dompet's own tick does.
const DL = {
  settings:null, months:{}, ok:false, busy:null, ch:null,
  mShift(m, n){ const [y, mo] = m.split('-').map(Number), d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; },
  mIdx: m => +m.slice(0, 4) * 12 + (+m.slice(5, 7) - 1),
  // one load at a time; asking again while it runs waits for the same one
  load(){ return this.busy ||= this.fetchAll().finally(() => { this.busy = null; }); },
  async fetchAll(){
    if (Store.mode !== 'cloud' || !Store.sb) return;
    try {
      const cur = today().slice(0, 7), ids = ['settings', ...[-3, -2, -1, 0, 1].map(i => 'm-' + this.mShift(cur, i))];
      const {data, error} = await Store.sb.from('dompet_docs').select('id,data').in('id', ids);
      if (error) return;
      const set = data.find(r => r.id === 'settings');
      this.settings = set ? set.data : null; this.months = {};
      for (const r of data) if (r.id.startsWith('m-')) this.months[r.id.slice(2)] = r.data?.items || {};
      this.ok = !!this.settings; render();
      if (this.ok && !this.ch) this.ch = Store.sb.channel('beres-dompet-' + Store.uid)
        .on('postgres_changes', {event:'*', schema:'public', table:'dompet_docs', filter:'user_id=eq.' + Store.uid}, p => {
          const r = p.new; if (!r || !r.id) return;
          if (r.id === 'settings') this.settings = r.data; else if (r.id.startsWith('m-')) this.months[r.id.slice(2)] = r.data?.items || {};
          render();
        }).subscribe();
    } catch(e){}
  },
  all(){ const out = []; for (const m in this.months) for (const id in this.months[m]){ const t = this.months[m][id]; if (t && !t.del) out.push(t); } return out; },
  fmt(n){ const c = this.settings?.currency || 'IDR'; try { return new Intl.NumberFormat(c === 'IDR' ? 'id-ID' : undefined, {style:'currency', currency:c, maximumFractionDigits:c === 'IDR' ? 0 : 2, minimumFractionDigits:0}).format(n); } catch(e){ return c + ' ' + Math.round(n).toLocaleString(); } },
  emoji(catId){ return (this.settings?.categories || []).find(c => c.id === catId)?.emoji || '🧾'; },
  wallet(id){ const ws = this.settings?.wallets || []; return ws.find(w => w.id === id) || ws.find(w => /^bank$/i.test(w.name.trim())) || ws.find(w => /\bbank\b/i.test(w.name)) || ws.find(w => w.emoji === '🏦') || ws[0]; } /* Bank unless another wallet is picked, as in Dompet */,
  // what's due: unpaid bills and instalments from the last 3 months up to `until`. Auto-pay ones pay themselves, so they're left out.
  due(until, withAuto){
    if (!this.ok) return [];
    const s = this.settings, all = this.all(), t = today(), cur = t.slice(0, 7), out = [];
    const months = [-3, -2, -1, 0, 1].map(i => this.mShift(cur, i));
    for (const b of s.bills || []){
      if (b.autopay && !withAuto) continue;
      for (const m of months){
        if (b.freq === 'yearly' && +m.slice(5, 7) !== (b.month || 1)) continue;
        const period = b.freq === 'yearly' ? m.slice(0, 4) : m, y = +m.slice(0, 4), mo = +m.slice(5, 7), D = new Date(y, mo, 0).getDate();
        const due = `${m}-${pad(Math.min(b.day || 1, D))}`;
        if (due < (b.start || '0000') || due < (b.created || '0000') || due > until || (b.skip || []).includes(period)) continue;
        if (all.some(x => x.bill === b.id && x.billPeriod === period)) continue;
        out.push({key:'b:' + b.id + ':' + period, kind:'bill', id:b.id, name:b.name, emoji:this.emoji(b.catId), amount:b.amount || 0, varies:!!b.varies, due, period, catId:b.catId, walletId:b.walletId, dir:'out', autopay:!!b.autopay, sub:this.isSub(b), freq:b.freq || 'monthly'});
      }
    }
    for (const d of s.debts || []){
      if (d.autopay && d.dir !== 'lent' && !withAuto) continue;
      if (d.closed || !d.monthly || !d.start) continue;
      const pays = all.filter(x => x.debt === d.id), paid = (d.paidBefore || 0) * d.monthly + pays.reduce((a, x) => a + (+x.amount || 0), 0);
      const total = d.tenor ? d.monthly * d.tenor : (d.principal || 0); let left = Math.max(0, total - paid);
      for (const m of months){
        const k = this.mIdx(m) - this.mIdx(d.start) + 1;
        if (k < 1 || (d.tenor && k > d.tenor) || k <= (d.paidBefore || 0) || left <= 0) continue;
        const D = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), due = `${m}-${pad(Math.min(d.day || 1, D))}`;
        if (due < (d.created || '0000') || due > until || pays.some(x => x.debtPeriod === m)) continue;
        const amount = d.tenor ? d.monthly : Math.min(d.monthly, left); left -= amount;
        out.push({key:'d:' + d.id + ':' + m, kind:'debt', id:d.id, name:d.name + (d.platform ? ' · ' + d.platform : ''), emoji:d.dir === 'lent' ? '🤝' : '💳', amount, varies:false, due, period:m, catId:d.catId, walletId:d.walletId, dir:d.dir === 'lent' ? 'in' : 'out', k, tenor:d.tenor, autopay:!!d.autopay && d.dir !== 'lent'});
      }
    }
    return out.sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
  },
  // a month's income and spending (transfers left out); n months from now, null when Dompet has nothing for it
  monthSums(n = 0){
    if (!this.ok) return null;
    const m = this.months[this.mShift(today().slice(0, 7), n)]; if (n && !m) return null;
    const items = m || {}; let inc = 0, exp = 0;
    for (const id in items){ const t = items[id]; if (!t || t.del) continue; if (t.type === 'income') inc += +t.amount || 0; else if (t.type === 'expense') exp += +t.amount || 0; }
    return {inc, exp};
  },
  short(n){ n = Math.round(n || 0); const a = Math.abs(n); if ((this.settings?.currency || 'IDR') !== 'IDR') return this.fmt(n); return a >= 1e6 ? 'Rp ' + (Math.round(a / 1e5) / 10).toLocaleString('id-ID') + ' jt' : a >= 1e3 ? 'Rp ' + Math.round(a / 1e3) + ' rb' : 'Rp ' + a; },
  find(key){ return this.due('9999-12-31', true).find(o => o.key === key); },
  isSub(b){ const c = (this.settings?.categories || []).find(x => x.id === b.catId); return /subscri|langganan/i.test(c?.name || '') || /\b(netflix|spotify|youtube|icloud|google one|disney|vidio|chatgpt|claude|canva|capcut|notion|adobe|apple|prime|premium)\b/i.test(b.name || ''); },
  label(o){ return o.kind === 'debt' ? (o.dir === 'in' ? 'Money back' : 'Instalment') + (o.tenor ? ` ${o.k}/${o.tenor}` : '') : o.sub ? 'Subscription' : 'Bill'; },
  // what everything costs a month: bills (yearly ones spread out) plus running instalments
  monthly(){
    if (!this.ok) return {bills:0, subs:0, debts:0, n:0};
    let bills = 0, subs = 0, debts = 0, n = 0;
    for (const b of this.settings.bills || []){ if (b.end && b.end < today()) continue; const m = b.freq === 'yearly' ? (b.amount || 0) / 12 : (b.amount || 0); n++; if (this.isSub(b)) subs += m; else bills += m; }
    for (const d of this.settings.debts || []){ if (d.closed || d.dir === 'lent' || !d.monthly) continue; n++; debts += d.monthly; }
    return {bills, subs, debts, n};
  },
  row(o, opts = {}){
    const t = today(), over = o.due < t;
    const meta = [`<span class="m">${o.varies ? 'Amount varies' : (o.dir === 'in' ? '+' : '') + this.fmt(o.amount)}</span>`, `<span class="m dpt">👛 Dompet · ${this.label(o)}</span>`];
    if (!opts.noDate) meta.unshift(`<span class="m ${over ? 'od' : o.due === t ? 'td' : ''}">📅 ${over ? 'Overdue · ' : ''}${dayLabel(o.due)}</span>`);
    return `<div class="trow dbill"><button class="ck" data-act="dlTick" data-k="${o.key}" aria-label="Mark ${esc(o.name)} paid in Dompet"></button>
      <button class="tb" data-act="dlOpen" data-k="${o.key}"><span class="tt">${o.emoji} ${esc(o.name)}</span><span class="meta">${meta.join('')}</span></button></div>`;
  },
  list(arr, opts){ return arr.length ? `<div class="list">${arr.map(o => this.row(o, opts)).join('')}</div>` : ''; },
  kan(o){ return `<div class="kt dbill"><button class="ck" data-act="dlTick" data-k="${o.key}" aria-label="Mark paid"></button><button class="tb" data-act="dlOpen" data-k="${o.key}"><span class="tt">${o.emoji} ${esc(o.name)}</span><span class="km" style="white-space:nowrap">👛 ${o.varies ? 'varies' : this.fmt(o.amount)}</span></button></div>`; },
  // Beres today: overdue + due today + the next 2 days (long overdue lists fold up)
  todayList(){ return this.due(addDays(today(), 2)); },
  todayHTML(){
    const b = this.todayList(); if (!b.length) return '';
    const over = b.filter(o => o.due < today()), rest = b.filter(o => o.due >= today()), cap = 3, showAll = S.ui.dlAll || over.length <= cap + 1;
    const shown = showAll ? over : over.slice(0, cap);
    return `<h2>Bills · from Dompet <span class="muted" style="font-weight:600;text-transform:none;letter-spacing:0">${b.length}</span></h2><div class="list">${[...shown, ...rest].map(o => this.row(o)).join('')}${showAll ? '' : `<button class="row dlmore" data-act="dlAll"><span class="mid"><b>Show ${over.length - cap} more overdue</b></span></button>`}</div>`;
  },
  overRow(){ const n = this.due(addDays(today(), -1)).length; return n ? `<div class="list"><button class="row dlmore" data-act="tab" data-tab="today"><span class="mid"><b>⚠️ ${n} overdue bill${n === 1 ? '' : 's'} from Dompet</b><small>Tick them off on Today</small></span></button></div>` : ''; },
  overKan(){ const n = this.due(addDays(today(), -1)).length; return n ? `<button class="kt dbill dlmore" data-act="tab" data-tab="today"><span class="tt">⚠️ ${n} overdue bill${n === 1 ? '' : 's'}</span><span class="km">👛 see Today</span></button>` : ''; },
  txFor(o, amount, date, walletId){
    const w = this.wallet(walletId || o.walletId);
    const t = {id:'bz' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), type:o.dir === 'in' ? 'income' : 'expense', amount:+amount, catId:o.catId ?? null, walletId:w?.id, toWalletId:null,
      date, note:o.name, createdAt:Date.now(), rec:null, labels:[], photo:null, bill:null, billPeriod:null, debt:null, debtPeriod:null, src:'beres'};
    if (o.kind === 'bill'){ t.bill = o.id; t.billPeriod = o.period; } else { t.debt = o.id; t.debtPeriod = o.period; }
    return t;
  },
  async write(t){
    const m = t.date.slice(0, 7);
    if (!Demo.on){
      const {error} = await Store.sb.rpc('dompet_put_items', {p_doc:'m-' + m, p_items:{[t.id]:t}});
      if (error) throw error;
    }
    (this.months[m] ||= {})[t.id] = t;
  },
  async pay(o, amount, date = today(), walletId){
    if (!(amount > 0)) return toast('Enter the amount');
    const t = this.txFor(o, amount, date, walletId);
    try { await this.write(t); } catch(e){ return toast(isNetErr(e) ? 'You’re offline. Pay it once you’re back online' : 'Couldn’t save to Dompet'); }
    render(); celebrate(null, 10); 
    toast(`${o.name} paid · ${this.fmt(amount)}`, {label:'Undo', fn:async () => { try { await this.write({...t, del:true}); } catch(e){} render(); }});
  },
  sheet(o){
    S.dl = o.key; const ws = this.settings?.wallets || [], w = this.wallet(o.walletId);
    openSheet(`<div class="shead"><h3>${esc(o.name)}</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
      <p class="muted" style="margin:0 2px 10px">${this.label(o)} from Dompet · due ${dayLabel(o.due)}. Saving records the payment in Dompet.</p>
      <div class="field"><label>Amount</label><input id="dlAmt" inputmode="numeric" value="${o.varies ? '' : Math.round(o.amount)}" placeholder="How much?"></div>
      <div class="field"><label>${o.dir === 'in' ? 'Into' : 'From'}</label><select id="dlWal">${ws.map(x => `<option value="${x.id}" ${x.id === w?.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Date paid</label>${dateField('dlDate', today(), 'paid')}</div>
      <div class="btnrow"><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="dlSave">Mark paid</button></div>`);
  }
};

