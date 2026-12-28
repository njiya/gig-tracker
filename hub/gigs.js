/* Side Gigs (and the Studio tile) — data from the tracker's own Supabase project.
   Same tables and keys as the old tracker, so both read and write the same gigs. */
const GIG_ORDER = c => ['working', 'assessment', 'applied', 'available', 'finished', 'paid', 'declined'].indexOf(c);
const GIG_COLS = [
  ['available', 'Available', ['']],
  ['applied', 'Applied', ['applied', 'verified']],
  ['assessment', 'Assessment', ['assessment']],
  ['working', 'Working', ['accepted', 'on progress']],
  ['finished', 'Finished', ['finished']],
  ['paid', 'Paid', ['paid']]
];
const GIG_STATUS = [['', 'Available'], ['applied', 'Applied'], ['verified', 'Verified'], ['assessment', 'Assessment'], ['accepted', 'Accepted'], ['on progress', 'On progress'], ['finished', 'Finished'], ['paid', 'Paid'], ['declined', 'Declined']];
const GIG_PLATFORMS = ['OneForma','TELUS Digital AI','Mercor','ATLAS Capture','Meridial AI','OpenTrain AI','SME Career','RWS','Turing','Alignerr','AfterQuery','Ceipal','BabelAudio','Pila8','micro1','AttaPoll','ViewPoints by Meta','Tee Public','KLED','Outlier AI','Voices','Wellfound','Perle'];
const GIG_PAYMENTS = ['PayPal','Payoneer','Wise','Bank transfer','Direct deposit','Crypto','Gift card','Cheque'];
const STUDIO_STAGES = [['ideate', 'Ideas'], ['script', 'Script'], ['shoot', 'Shoot'], ['edit', 'Edit'], ['publish', 'Publish']];

const Gigs = {
  sb:null, email:null, hash:null, home:false, owner:null, state:'off', jobs:[], cs:null, todos:[], q:'', col:null,
  client(){
    if (this.sb) return this.sb;
    const C = window.HUB_CONFIG.tracker;
    if (!window.supabase || !C?.supabaseAnonKey) return null;
    this.sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:/access_token=/.test(location.hash)}});
    return this.sb;
  },
  // Since the move, gigs, Studio and old To-Dos live in Home's own account (table tracker_docs),
  // so one Home sign-in covers everything. The tracker's old account is only used once, to copy them across.
  moved(){ try { return localStorage.getItem('hub.trackerMoved') === '1'; } catch(e){ return false; } },
  // runs at page start: finishes the one-time "bring your gigs over" sign-in, and old Studio sign-ins
  async early(){
    const back_ = /access_token=|error=/.test(location.hash) || /[?&]error=/.test(location.search);
    let back = null; try { back = localStorage.getItem('return_to'); } catch(e){}
    const studio = back && /\/studio\//.test(back) && back.startsWith(location.origin);
    if (this.moved() && !back_) return;          // Studio goes back after Home's sign-in instead (Store.start)
    const sb = this.client(); if (!sb) return;
    let session = null;
    try { ({data:{session}} = await sb.auth.getSession()); } catch(e){}
    if (studio && !this.moved()){
      if (session){ try { localStorage.removeItem('return_to'); } catch(e){} location.replace(back); return 'leaving'; }
      if (!back_){ this.signIn(); return 'leaving'; }
    }
    if (back_){
      let h = ''; try { h = sessionStorage.getItem('hub.gigsBack') || ''; sessionStorage.removeItem('hub.gigsBack'); } catch(e){}
      history.replaceState(null, '', location.pathname + location.search.replace(/[?&](error|error_code|error_description)=[^&]*/g, '').replace(/^&/, '?') + h);
    }
    this.session = session;
  },
  boot(){ return this.booting = this.start(); },
  async start(){
    if (Store.mode === 'cloud' && Store.sb && (await this.bootHome()) !== 'legacy') return;
    return this.bootLegacy();
  },
  async ownerId(){
    if (!this.owner){ const {data, error} = await Store.sb.rpc('surat_owner'); this.owner = (!error && data) || Store.uid; }
    return this.owner;
  },
  async bootHome(){
    this.cacheLoad();
    if (this.moved()){ this.home = true; this.email = Store.email; this.state = this.jobs.length ? 'ready' : 'loading'; render(); }
    let rows;
    try {
      await this.ownerId();
      const {data, error} = await Store.sb.from('tracker_docs').select('id,data');
      if (error) throw error;
      rows = data || [];
    } catch(e){
      const msg = (e.code || '') + ' ' + (e.message || String(e));
      // the table isn't there yet (SQL not run): keep using the tracker's old account
      if (/42P01|PGRST205|tracker_docs|schema cache|does not exist/i.test(msg)){ try { localStorage.removeItem('hub.trackerMoved'); } catch(_){} this.home = false; return 'legacy'; }
      if (!this.home) return 'legacy';
      this.state = this.jobs.length ? 'ready' : 'error'; this.err = e.message || String(e); render(); return;
    }
    this.home = true; this.email = Store.email;
    if (!rows.length){
      this.state = 'loading'; render();
      rows = await this.migrate();
      if (!rows){ this.state = 'move'; render(); return; }
    }
    this.apply(rows);
    try { localStorage.setItem('hub.trackerMoved', '1'); } catch(e){}
    this.state = 'ready'; this.cacheSave(); render();
  },
  apply(rows){
    const parse = v => typeof v === 'string' ? JSON.parse(v) : v;
    for (const r of rows){
      const d = parse(r.data);
      if (r.id === 'gigs' && Array.isArray(d)) this.jobs = d;
      if (r.id === 'cs' && d && typeof d === 'object'){ this.cs = d; try { localStorage.setItem('content_studio_cache', JSON.stringify(d)); } catch(e){} }
      if (r.id === 'todos' && Array.isArray(d)) this.todos = d;
    }
  },
  async put(id, data){
    return Store.sb.from('tracker_docs').upsert({user_id:await this.ownerId(), id, data, updated_at:new Date().toISOString()});
  },
  // copy gigs, Studio and To-Dos from the tracker's old account (needs that account's sign-in on this device)
  async migrate(){
    const sb = this.client(); let session = this.session;
    if (!session && sb){ try { ({data:{session}} = await sb.auth.getSession()); } catch(e){} }
    if (!session) return null;
    let code = ''; try { code = localStorage.getItem('sidegig_sync_code') || ''; } catch(e){}
    const hash = code ? await this.sha(code) : session.user.id;
    try {
      const got = await Promise.all(['gig_data_v2', 'cs_data', 'todo_data'].map(tb => sb.from(tb).select('data').eq('pass_hash', hash).maybeSingle()));
      for (const r of got) if (r.error) throw r.error;
      const parse = v => typeof v === 'string' ? JSON.parse(v) : v;
      const rows = [['gigs', parse(got[0].data?.data) || []], ['cs', parse(got[1].data?.data) || {}], ['todos', parse(got[2].data?.data) || []]].map(([id, data]) => ({id, data}));
      for (const r of rows){ const {error} = await this.put(r.id, r.data); if (error) throw error; }
      toast('Gigs, Studio and To-Dos moved to your Home account');
      return rows;
    } catch(e){ this.err = e.message || String(e); toast('Couldn’t move your gigs · ' + this.err); return null; }
  },
  // nothing to bring over: start Home's gigs empty
  async fresh(){
    for (const [id, data] of [['gigs', []], ['cs', this.cs || {}], ['todos', []]]){ const {error} = await this.put(id, data); if (error) return toast('Couldn’t save · ' + error.message); }
    this.jobs = this.jobs || []; try { localStorage.setItem('hub.trackerMoved', '1'); } catch(e){}
    this.state = 'ready'; render();
  },
  async bootLegacy(){
    const sb = this.client(); if (!sb){ this.state = 'off'; return; }
    let session = this.session;
    if (session === undefined){ try { ({data:{session}} = await sb.auth.getSession()); } catch(e){} }
    if (!session){ this.state = 'out'; this.cacheLoad(); render(); return; }
    this.email = session.user.email;
    let code = ''; try { code = localStorage.getItem('sidegig_sync_code') || ''; } catch(e){}
    this.hash = code ? await this.sha(code) : session.user.id;
    this.state = 'loading'; this.cacheLoad(); render();
    try {
      const [g, c, t] = await Promise.all(['gig_data_v2', 'cs_data', 'todo_data'].map(tb => sb.from(tb).select('data').eq('pass_hash', this.hash).maybeSingle()));
      for (const r of [g, c, t]) if (r.error) throw r.error;
      const parse = v => typeof v === 'string' ? JSON.parse(v) : v;
      this.jobs = Array.isArray(parse(g.data?.data)) ? parse(g.data.data) : this.jobs;
      this.cs = parse(c.data?.data) || this.cs;
      this.todos = Array.isArray(parse(t.data?.data)) ? parse(t.data.data) : this.todos;
      this.state = 'ready'; this.cacheSave();
    } catch(e){ this.state = this.jobs.length ? 'ready' : 'error'; this.err = e.message || String(e); }
    render();
  },
  async sha(s){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); },
  cacheLoad(){ try { const j = JSON.parse(localStorage.getItem('sidegig_cloud_cache') || 'null'); if (Array.isArray(j) && !this.jobs.length) this.jobs = j; const c = JSON.parse(localStorage.getItem('content_studio_cache') || 'null'); if (c && !this.cs) this.cs = c; } catch(e){} },
  cacheSave(){ try { localStorage.setItem('sidegig_cloud_cache', JSON.stringify(this.jobs)); } catch(e){} },
  async save(){
    this.cacheSave();
    if (Demo.on) return;
    if (this.home){ const {error} = await this.put('gigs', this.jobs); if (error) toast('Couldn’t save · ' + error.message); return; }
    if (!this.hash) return toast('Connect Side Gigs to save');
    const {error} = await this.sb.from('gig_data_v2').upsert({pass_hash:this.hash, data:this.jobs, updated_at:new Date().toISOString()});
    if (error) toast('Couldn’t save · ' + error.message);
  },
  // add one gig. All gigs live in one row, so start from its newest copy: a gig added on the phone a moment ago stays.
  async add(j){
    if (this.booting) await this.booting;
    let jobs = this.jobs;
    if (this.home && !Demo.on){
      const {data, error} = await Store.sb.from('tracker_docs').select('data').eq('id', 'gigs').maybeSingle();
      if (error) throw error;
      const d = typeof data?.data === 'string' ? JSON.parse(data.data) : data?.data;
      if (Array.isArray(d)) jobs = d;
    }
    j = {...j, id:j.id || 'j_' + uid(), added:j.added || new Date().toISOString(), statusAt:j.statusAt || new Date().toISOString(), attachments:[]};
    jobs = [j, ...jobs.filter(x => x.id !== j.id)];
    if (this.home && !Demo.on){ const {error} = await this.put('gigs', jobs); if (error) throw error; this.jobs = jobs; this.cacheSave(); }
    else { this.jobs = jobs; await this.save(); }
    return j;
  },
  // the tracker's old Google sign-in: only needed once, to bring gigs over (or while the SQL isn't run)
  async signIn(){
    try { localStorage.setItem('hub.oauth', 'gigs'); } catch(e){}
    const sb = this.client(); if (!sb) return toast('Side Gigs isn’t set up');
    const em = Store.email || Store.lastUser()?.email || '';
    try { if (!/access_token|error=/.test(location.hash)) sessionStorage.setItem('hub.gigsBack', location.hash); } catch(e){}
    await sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:location.origin + location.pathname, queryParams:em ? {prompt:'select_account', login_hint:em} : {prompt:'select_account'}}});
  },
  async signOut(){ await this.sb?.auth.signOut({scope:'local'}); this.email = null; this.hash = null; this.jobs = []; this.state = 'out'; render(); },

  /* ---------- helpers ---------- */
  colOf(j){ if (j.status === 'declined') return 'declined'; return (GIG_COLS.find(c => c[2].includes(j.status || '')) || GIG_COLS[0])[0]; },
  label(s){ return (GIG_STATUS.find(x => x[0] === (s || '')) || GIG_STATUS[0])[1]; },
  dl(j){
    if (!j.deadline) return '';
    const d = j.deadline.slice(0, 10), t = today(), n = daysBetween(t, d);
    return `<span class="${n < 0 ? 'red' : n <= 2 ? 'soon' : ''}">${I('clock', 12)}${n < 0 ? 'Overdue · ' : 'Due '}${dayLabel(d)}${j.deadline.length > 10 && j.deadline.slice(11, 16) !== '00:00' ? ' ' + j.deadline.slice(11, 16) : ''}</span>`;
  },
  card(j){
    const hot = (j.status === 'finished') || (j.deadline && daysBetween(today(), j.deadline.slice(0, 10)) <= 1 && !['paid', 'finished', 'declined'].includes(j.status));
    return `<button class="gc ${hot ? 'hot' : ''}" data-act="gigOpen" data-id="${esc(j.id)}" draggable="true" data-gdrag="${esc(j.id)}">
      <span class="gt">${esc(j.job || j.platform || 'Untitled gig')}</span>
      <span class="gm"><span class="plat">${esc(j.platform || 'Direct')}</span>${j.pay ? `<b>${esc(j.pay)}</b>` : ''}</span>
      ${j.deadline || j.status === 'finished' ? `<span class="gm">${j.status === 'finished' ? `${I('wallet', 12)}Waiting for payment` : this.dl(j)}</span>` : ''}</button>`;
  },

  /* ---------- tiles on Home ---------- */
  homeTile(){
    if (this.state === 'move') return `${th('brief', 'Side gigs', arrowTo('tab', 'data-tab="gigs"'))}<div class="dm" style="margin:8px 0 12px">One last step: bring your gigs over to your Home account.</div><button class="newb sm" data-act="tab" data-tab="gigs">${I('move', 13, 2)}Bring them over</button>`;
    if (this.state === 'off' || this.state === 'out') return `${th('brief', 'Side gigs')}<div class="dm" style="margin:8px 0 12px">Connect your tracker account to see your gigs here.</div><button class="newb sm" data-act="gigsSignIn">${I('link', 13, 2)}Connect</button>`;
    const by = c => this.jobs.filter(j => this.colOf(j) === c);
    const work = [...by('working'), ...by('finished')];
    const next = this.jobs.filter(j => j.deadline && !['paid', 'finished', 'declined'].includes(j.status)).sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
    return `${th('brief', 'Side gigs', arrowTo('tab', 'data-tab="gigs"'))}
      <div class="gnums"><div><b class="num">${by('applied').length + by('assessment').length}</b><small>applied</small></div><div><b class="num">${by('working').length}</b><small>working</small></div><div><b class="num">${by('finished').length}</b><small>unpaid</small></div></div>
      <div class="sl">${(work.length ? work : this.jobs.filter(j => this.colOf(j) === 'available')).slice(0, 2).map((j, i) => `<div>${logo(j.platform || j.job || j.platform, i)}<b>${esc(j.job || j.platform || 'Gig')}</b><span>${esc(j.status === 'finished' ? 'to be paid' : j.pay || this.label(j.status))}</span></div>`).join('') || '<div class="muted sm">No gigs yet.</div>'}</div>
      ${next ? `<div class="gnext">${this.dl(next)} · ${esc(next.job || '')}</div>` : ''}`;
  },
  studioTile(){
    const ps = (this.cs?.projects || []).filter(p => !p.archived);
    const stageOf = p => { if (p.stage) return p.stage; const s = String(p.status || '').toLowerCase(); return s === 'filming' ? 'shoot' : s === 'editing' ? 'edit' : s === 'schedule upload' ? 'publish' : /posted|done|published/.test(s) ? 'posted' : 'ideate'; };
    const n = k => ps.filter(p => stageOf(p) === k).length;
    const live = ps.filter(p => stageOf(p) !== 'posted');
    return `${th('clap', 'Studio', `<span class="ar">${I('ext', 13)}</span>`)}
      <div class="stg">${STUDIO_STAGES.map(([k, l]) => `<div><b class="num">${n(k)}</b><small>${l}</small></div>`).join('')}</div>
      <div class="sl">${live.slice(0, 5).map((p, i) => `<div>${logo(STUDIO_STAGES.find(s => s[0] === stageOf(p))?.[1] || 'I', i + 2)}<b>${esc(p.title || p.name || p.hook || 'Untitled video')}</b><span>${(STUDIO_STAGES.find(s => s[0] === stageOf(p)) || ['', 'Posted'])[1]}</span></div>`).join('') || (this.email ? '<div class="muted sm">No videos in the works.</div>' : '<div class="muted sm">Connect Side Gigs on the Gigs page to see your videos here.</div>')}</div>
      <div class="big num sm3" style="padding-top:12px">${live.length}<small>video${live.length === 1 ? '' : 's'} in the works</small></div>`;
  },

  /* ---------- the Gigs page ---------- */
  view(){
    const desk = innerWidth >= 760;
    const head = desk ? `<div class="ph"><div><h1>Side Gigs</h1><p>${this.sub()}</p></div><div class="r">${this.email && this.state !== 'move' ? `<div class="srch sm"><span>${I('search', 15)}</span><input id="gigSearch" placeholder="Search gigs" value="${esc(this.q)}" autocomplete="off"></div><button class="newb" data-act="gigNew">${I('plus', 16, 2.4)}Add gig</button>` : ''}</div></div>`
      : `<div class="ptop"><h1>Gigs</h1>${this.email && this.state !== 'move' ? `<button class="circ" data-act="gigNew" aria-label="Add gig">${I('plus', 17, 2.2)}</button>` : ''}</div><p class="psub">${this.sub()}</p>`;
    if (this.state === 'off' || this.state === 'out') return `<div id="banner"></div>${head}<div class="tile connect">${I('brief', 28)}<h3>Connect your Side Gigs</h3><p class="muted">Your gigs, Studio videos and old To-Dos live in the tracker’s own account. Sign in with the Google account you used there.</p><button class="newb lg" data-act="gigsSignIn">${I('link', 15, 2)}Connect with Google</button></div>`;
    if (this.state === 'move') return `<div id="banner"></div>${head}<div class="tile connect">${I('move', 28)}<h3>Bring your gigs over</h3><p class="muted">Gigs, Studio videos and old To-Dos now live in your Home account, so you only sign in once. Connect the tracker’s old account one last time to copy them across.</p><button class="newb lg" data-act="gigsSignIn">${I('link', 15, 2)}Connect old account</button><button class="chip" style="margin-top:10px" data-act="gigsFresh">Start with no gigs</button></div>`;
    if (this.state === 'error') return `<div id="banner"></div>${head}<div class="tile connect"><h3>Couldn’t load your gigs</h3><p class="muted">${esc(this.err || '')}</p><button class="newb" data-act="reload">Try again</button></div>`;
    const q = this.q.trim().toLowerCase();
    const js = this.jobs.filter(j => !q || [j.job, j.platform, j.pay, j.notes, j.payment].join(' ').toLowerCase().includes(q));
    const by = c => js.filter(j => this.colOf(j) === c).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
    const all = c => this.jobs.filter(j => this.colOf(j) === c);
    const mon = today().slice(0, 7), paidM = this.jobs.filter(j => j.status === 'paid' && String(j.statusAt || '').slice(0, 7) === mon);
    const decided = this.jobs.filter(j => ['accepted', 'on progress', 'finished', 'paid', 'declined'].includes(j.status)), won = decided.filter(j => j.status !== 'declined');
    const stats = `<div class="gstats">
      <div class="tile acc">${th('brief', 'Working now')}<div class="big num">${all('working').length}<small>gig${all('working').length === 1 ? '' : 's'}</small></div></div>
      <div class="tile dark">${th('wallet', 'Waiting for payment')}<div class="big num">${all('finished').length}<small>${all('finished').map(j => j.pay).filter(Boolean).slice(0, 2).map(esc).join(' · ')}</small></div></div>
      <div class="tile">${th('check', `Paid in ${MON[+mon.slice(5) - 1]}`)}<div class="big num">${paidM.length}<small>${paidM.map(j => j.pay).filter(Boolean).slice(0, 2).map(esc).join(' · ')}</small></div></div>
      <div class="tile">${th('star', 'Win rate')}<div class="big num">${decided.length ? Math.round(won.length / decided.length * 100) + '%' : '–'}<small>${won.length} of ${decided.length} decided</small></div></div></div>`;
    const decl = by('declined');
    if (!desk){
      const c = this.col || 'working';
      return `<div id="banner"></div>${head}<div class="pgrid">${stats.replace('<div class="gstats">', '').replace(/<\/div>$/, '')}</div>
        <div class="pseg scroll">${[...GIG_COLS, ['declined', 'Declined']].map(([k, l]) => `<button class="${c === k ? 'on' : ''}" data-act="gigCol" data-c="${k}">${l} <b>${by(k).length || ''}</b></button>`).join('')}</div>
        <div class="glist">${by(c).map(j => this.card(j)).join('') || empty('Nothing here.', 'brief')}</div>`;
    }
    const gv = this.gv(), seg = `<div class="seg gv">${[['board', 'board', 'Board'], ['table', 'grid', 'Table'], ['list', 'list', 'List'], ['timeline', 'cal', 'Timeline']].map(([k, ic, l]) => `<button class="${gv === k ? 'on' : ''}" data-act="gigView" data-v="${k}">${I(ic, 15)}${l}</button>`).join('')}</div>`;
    if (gv !== 'board') return `<div id="banner"></div>${head}${stats}${seg}${gv === 'table' ? this.table(js) : gv === 'list' ? this.listView(js, by) : this.timeline(js)}`;
    return `<div id="banner"></div>${head}${stats}${seg}
      <div class="kb">${GIG_COLS.map(([k, l]) => `<div class="kc gdrop" data-gdrop="${k}"><div class="kh">${l}<b>${by(k).length}</b></div>${by(k).map(j => this.card(j)).join('')}${k === 'available' ? `<button class="addc" data-act="gigNew">${I('plus', 14)}Add</button>` : ''}</div>`).join('')}</div>
      ${decl.length ? `<button class="gh tog" data-act="gigDecl">${I(this.showDecl ? 'chevd' : 'chev', 14)} Declined <span>${decl.length}</span></button>${this.showDecl ? `<div class="glist row">${decl.map(j => this.card(j)).join('')}</div>` : ''}` : ''}`;
  },
  gv(){ try { return localStorage.getItem('hub.gigView') || 'board'; } catch(e){ return 'board'; } },
  pill(j){ const c = this.colOf(j); return `<span class="gpill c-${c}">${esc(this.label(j.status))}</span>`; },
  table(js){
    const rows = [...js].sort((a, b) => GIG_ORDER(this.colOf(a)) - GIG_ORDER(this.colOf(b)) || (a.deadline || '9999').localeCompare(b.deadline || '9999'));
    if (!rows.length) return `<div class="tile">${empty('No gigs match.', 'brief')}</div>`;
    return `<div class="tile gtable"><table><thead><tr><th>Gig</th><th>Platform</th><th>Status</th><th>Pay</th><th>Deadline</th><th></th></tr></thead><tbody>
      ${rows.map(j => `<tr data-act="gigOpen" data-id="${j.id}"><td><b>${esc(j.job || j.platform || 'Untitled gig')}</b></td><td>${logo(j.platform || j.job, 0)}${esc(j.platform || '–')}</td><td>${this.pill(j)}</td><td class="num">${esc(j.pay || '–')}</td><td>${this.dl(j) || '<span class="muted">–</span>'}</td><td>${j.url ? `<a class="lnk" href="${esc(j.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${I('ext', 13)}</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  },
  listView(js, by){
    const cols = [...GIG_COLS, ['declined', 'Declined']].filter(([k]) => by(k).length);
    if (!cols.length) return `<div class="tile">${empty('No gigs match.', 'brief')}</div>`;
    return `<div class="tile glistv">${cols.map(([k, l]) => `<div class="gh">${l} <span>${by(k).length}</span></div>${by(k).map(j => `<button class="glrow" data-act="gigOpen" data-id="${j.id}">${logo(j.platform || j.job, 0)}<span class="gn"><b>${esc(j.job || j.platform || 'Untitled gig')}</b><small>${esc(j.platform || '')}${j.pay ? ' · ' + esc(j.pay) : ''}</small></span>${this.dl(j)}${this.pill(j)}</button>`).join('')}`).join('')}</div>`;
  },
  timeline(js){
    const w = js.filter(j => j.deadline).sort((a, b) => a.deadline.localeCompare(b.deadline)), no = js.filter(j => !j.deadline), t = today();
    const days = [...new Set(w.map(j => j.deadline.slice(0, 10)))];
    const item = j => `<button class="tli ${j.deadline && j.deadline.slice(0, 10) < t && !['finished', 'paid', 'declined'].includes(j.status) ? 'over' : ''}" data-act="gigOpen" data-id="${j.id}"><i class="dot"></i><span class="gn"><small>${esc(j.platform || '–')}${j.deadline && j.deadline.length > 10 ? ' · ' + j.deadline.slice(11, 16) : ''}</small><b>${esc(j.job || j.platform || 'Untitled gig')}</b></span>${j.pay ? `<em class="num">${esc(j.pay)}</em>` : ''}${this.pill(j)}</button>`;
    if (!w.length && !no.length) return `<div class="tile">${empty('No gigs match.', 'brief')}</div>`;
    return `<div class="tile gtl">${days.map(d => `<div class="tlg"><div class="tld ${d === t ? 'on' : ''}"><b>${parseD(d).getDate()}</b><span>${dayLabel(d, true)}${/^(Today|Tomorrow|Yesterday)$/.test(dayLabel(d, true)) ? '' : ''} · ${MON[parseD(d).getMonth()]}</span></div><div class="tlis">${w.filter(j => j.deadline.slice(0, 10) === d).map(item).join('')}</div></div>`).join('')}
      ${no.length ? `<div class="tlg"><div class="tld"><b>–</b><span>No deadline</span></div><div class="tlis">${no.map(item).join('')}</div></div>` : ''}</div>`;
  },
  sub(){
    if (!this.email) return 'Not connected';
    const a = this.jobs.filter(j => ['working'].includes(this.colOf(j))).length;
    const plats = [...new Set(this.jobs.map(j => j.platform).filter(Boolean))];
    return `${this.jobs.length} gig${this.jobs.length === 1 ? '' : 's'} · ${a} active${plats.length ? ' · ' + esc(plats.slice(0, 3).join(', ')) + (plats.length > 3 ? ` +${plats.length - 3}` : '') : ''}`;
  },
  afterRender(){
    const s = $('#gigSearch');
    if (s) s.addEventListener('input', () => { this.q = s.value; const p = s.selectionStart; render(); const n = $('#gigSearch'); n.focus(); n.setSelectionRange(p, p); });
  },

  /* ---------- add / edit sheet ---------- */
  sheet(id, typed){
    const j = id ? clone(this.jobs.find(x => x.id === id) || {}) : {id:'', job:'', platform:'', pay:'', payment:'', status:'', deadline:'', url:'', notes:'', ...typed};
    S.gig = j;
    openSheet(`<div class="shead"><h3>${id ? 'Edit gig' : 'New gig'}</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
      <div class="field"><label>Gig</label><input id="gJob" value="${esc(j.job)}" placeholder="What’s the job?" autocomplete="off"></div>
      <div class="field"><label>Platform</label><input id="gPlat" list="gPlats" value="${esc(j.platform)}" placeholder="OneForma, Mercor, Direct…" autocomplete="off"><datalist id="gPlats">${GIG_PLATFORMS.map(p => `<option value="${esc(p)}">`).join('')}</datalist></div>
      <div class="field"><label>Status</label><select id="gStatus">${GIG_STATUS.map(([v, l]) => `<option value="${v}" ${(j.status || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Pay</label><input id="gPay" value="${esc(j.pay)}" placeholder="$18/hr, Rp 1,5 jt…" autocomplete="off"></div>
      <div class="field"><label>Paid via</label><input id="gPayment" list="gPays" value="${esc(j.payment)}" placeholder="PayPal, Wise…" autocomplete="off"><datalist id="gPays">${GIG_PAYMENTS.map(p => `<option value="${esc(p)}">`).join('')}</datalist></div>
      <div class="field"><label>Deadline</label><div class="dtrow">${dateField('gDl', (j.deadline || '').slice(0, 10))}<input id="gDlT" type="time" value="${esc((j.deadline || '').slice(11, 16))}"></div></div>
      <div class="field"><label>Link</label><input id="gUrl" value="${esc(j.url)}" placeholder="https://" autocomplete="off">${j.url ? `<a class="circ" href="${esc(j.url)}" target="_blank" rel="noopener" aria-label="Open link">${I('ext', 14)}</a>` : ''}</div>
      <textarea class="tnotes" id="gNotes" placeholder="Notes: login, contact, what to send…">${esc(j.notes || '')}</textarea>
      ${(j.attachments || []).length ? `<div class="note">${j.attachments.length} attachment${j.attachments.length === 1 ? '' : 's'} · open the old tracker to see them</div>` : ''}
      <div class="btnrow">${id ? `<button class="btn" data-act="gigTask">${I('tasks', 15)}Make a task</button>` : ''}<button class="btn pri" data-act="gigSave">${id ? 'Save' : 'Add gig'}</button></div>
      ${id ? '<div class="btnrow"><button class="btn danger" data-act="gigDel">Delete gig</button></div>' : ''}`, 'drawer');
    if (!id) $('#gJob').focus();
  },
  read(){
    const j = S.gig; const prev = j.status;
    Object.assign(j, {job:$('#gJob').value.trim(), platform:$('#gPlat').value.trim(), status:$('#gStatus').value, pay:$('#gPay').value.trim(), payment:$('#gPayment').value.trim(), deadline:$('#gDl').value ? $('#gDl').value + ($('#gDlT').value ? 'T' + $('#gDlT').value : '') : '', url:$('#gUrl').value.trim(), notes:$('#gNotes').value});
    if (j.status !== prev || !j.statusAt) j.statusAt = new Date().toISOString();
    return j;
  },
  setStatus(id, col){
    const j = this.jobs.find(x => x.id === id); if (!j) return;
    const c = GIG_COLS.find(x => x[0] === col); if (!c || this.colOf(j) === col) return;
    j.status = c[2][c[2].length - 1]; j.statusAt = new Date().toISOString(); this.save(); render(); toast(`Moved to ${c[1]}`);
  },

  /* ---------- bring tracker To-Dos into Tasks ---------- */
  importTodos(){
    if (!this.email) return toast('Connect Side Gigs first');
    const src = this.todos.filter(t => !['archived', 'cancelled'].includes(t.status));
    const have = new Set(tasks().map(t => t.from).filter(Boolean));
    const fresh = src.filter(t => !have.has('todo:' + t.id));
    if (!fresh.length) return toast(src.length ? 'Already brought in' : 'No To-Dos found');
    const LBL = {main:'Main job', side:'Side job', social:'Content', growth:'Personal'}, COL = {main:'#7c5cff', side:'#0d9488', social:'#db2777', growth:'#f59e0b'};
    confirmSheet(`Bring in ${fresh.length} To-Do${fresh.length === 1 ? '' : 's'}?`, 'They’re copied into Tasks with a list for each area (Main job, Side job, Content, Personal). The old tracker keeps its copy.', 'Bring them in', () => {
      const lid = {};
      for (const [k, name] of Object.entries(LBL)){
        const ex = lists().find(l => l.name.toLowerCase() === name.toLowerCase());
        lid[k] = ex ? ex.id : null;
      }
      for (const t of fresh){
        const sec = LBL[t.section] ? t.section : 'main';
        if (!lid[sec]){ const l = {id:'l' + uid(), kind:'list', name:LBL[sec], emoji:'', color:COL[sec], order:Date.now() + Object.keys(lid).indexOf(sec)}; put(l); lid[sec] = l.id; }
        const n = newTask({title:t.text || 'Untitled', notes:t.note || '', list:lid[sec], due:t.due ? String(t.due).slice(0, 10) : null, prio:t.priority === 'high' ? 3 : t.priority === 'low' ? 1 : 0, subs:(t.subs || []).map(s => ({id:uid(), t:s.text || '', done:!!s.done}))});
        const done = t.done || t.status === 'completed';
        put({...n, from:'todo:' + t.id, ...(done ? {done:true, doneAt:Date.now(), remindAt:null} : {})});
      }
      render(); toast(`Brought in ${fresh.length} task${fresh.length === 1 ? '' : 's'}`);
    });
  }
};
