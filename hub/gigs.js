/* Side Gigs (and the Studio tile) — data from the tracker's own Supabase project.
   Same tables and keys as the old tracker, so both read and write the same gigs. */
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
  sb:null, email:null, hash:null, state:'off', jobs:[], cs:null, todos:[], q:'', col:null,
  client(){
    if (this.sb) return this.sb;
    const C = window.HUB_CONFIG.tracker;
    if (!window.supabase || !C?.supabaseAnonKey) return null;
    this.sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:/access_token=/.test(location.hash)}});
    return this.sb;
  },
  // runs at page start: finishes a tracker sign-in and sends Studio back where it came from
  async early(){
    const sb = this.client(); if (!sb) return;
    let session = null;
    try { ({data:{session}} = await sb.auth.getSession()); } catch(e){}
    let back = null; try { back = localStorage.getItem('return_to'); } catch(e){}
    if (back && /\/studio\//.test(back) && back.startsWith(location.origin)){
      if (session){ try { localStorage.removeItem('return_to'); } catch(e){} location.replace(back); return 'leaving'; }
      if (!/access_token|error=/.test(location.hash)){ this.signIn(); return 'leaving'; }
    }
    // a silent connect that Google couldn't finish comes back with an error: drop it and show Connect instead
    if (/access_token=|error=/.test(location.hash) || /[?&]error=/.test(location.search)){
      if (!session && /error=/.test(location.hash + location.search)) try { localStorage.setItem('hub.gigsAuto', String(Date.now() + 3 * 864e5)); } catch(e){} // wait a few days before trying quietly again
      let h = ''; try { h = sessionStorage.getItem('hub.gigsBack') || ''; sessionStorage.removeItem('hub.gigsBack'); } catch(e){}
      history.replaceState(null, '', location.pathname + location.search.replace(/[?&](error|error_code|error_description)=[^&]*/g, '').replace(/^&/, '?') + h);
    }
    this.session = session;
  },
  async boot(){
    const sb = this.client(); if (!sb){ this.state = 'off'; return; }
    let session = this.session;
    if (session === undefined){ try { ({data:{session}} = await sb.auth.getSession()); } catch(e){} }
    if (!session){
      this.state = 'out'; this.cacheLoad(); render();
      // Gigs and Studio live in the tracker's own account. Connect it once, quietly, with the Google
      // account Home is signed in with; after that the session is kept, so pages switch without a sign-in.
      let last = 0; try { last = +localStorage.getItem('hub.gigsAuto') || 0; } catch(e){}
      if (Store.mode === 'cloud' && Store.email && navigator.onLine && Date.now() - last > 6 * 3600e3){
        try { localStorage.setItem('hub.gigsAuto', String(Date.now())); } catch(e){}
        this.signIn(true);
      }
      return;
    }
    try { localStorage.removeItem('hub.gigsAuto'); } catch(e){}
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
    if (!this.hash) return toast('Connect Side Gigs to save');
    const {error} = await this.sb.from('gig_data_v2').upsert({pass_hash:this.hash, data:this.jobs, updated_at:new Date().toISOString()});
    if (error) toast('Couldn’t save · ' + error.message);
  },
  async signIn(silent){
    try { localStorage.setItem('hub.oauth', 'gigs'); } catch(e){}
    const sb = this.client(); if (!sb) return toast('Side Gigs isn’t set up');
    // silent: no account picker, Google answers straight away when this account was used here before
    const q = silent === true && Store.email ? {prompt:'none', login_hint:Store.email} : Store.email ? {prompt:'select_account', login_hint:Store.email} : {prompt:'select_account'};
    try { sessionStorage.setItem('hub.gigsBack', /access_token|error=/.test(location.hash) ? '' : location.hash); } catch(e){}
    await sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:location.origin + location.pathname, queryParams:q}});
  },
  async signOut(){ await this.sb?.auth.signOut(); this.email = null; this.hash = null; this.jobs = []; this.state = 'out'; render(); },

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
    const head = desk ? `<div class="ph"><div><h1>Side Gigs</h1><p>${this.sub()}</p></div><div class="r">${this.email ? `<div class="srch sm"><span>${I('search', 15)}</span><input id="gigSearch" placeholder="Search gigs" value="${esc(this.q)}" autocomplete="off"></div><button class="newb" data-act="gigNew">${I('plus', 16, 2.4)}Add gig</button>` : ''}</div></div>`
      : `<div class="ptop"><h1>Gigs</h1>${this.email ? `<button class="circ" data-act="gigNew" aria-label="Add gig">${I('plus', 17, 2.2)}</button>` : ''}</div><p class="psub">${this.sub()}</p>`;
    if (this.state === 'off' || this.state === 'out') return `<div id="banner"></div>${head}<div class="tile connect">${I('brief', 28)}<h3>Connect your Side Gigs</h3><p class="muted">Your gigs, Studio videos and old To-Dos live in the tracker’s own account. Sign in with the Google account you used there.</p><button class="newb lg" data-act="gigsSignIn">${I('link', 15, 2)}Connect with Google</button></div>`;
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
    return `<div id="banner"></div>${head}${stats}
      <div class="kb">${GIG_COLS.map(([k, l]) => `<div class="kc gdrop" data-gdrop="${k}"><div class="kh">${l}<b>${by(k).length}</b></div>${by(k).map(j => this.card(j)).join('')}${k === 'available' ? `<button class="addc" data-act="gigNew">${I('plus', 14)}Add</button>` : ''}</div>`).join('')}</div>
      ${decl.length ? `<button class="gh tog" data-act="gigDecl">${I(this.showDecl ? 'chevd' : 'chev', 14)} Declined <span>${decl.length}</span></button>${this.showDecl ? `<div class="glist row">${decl.map(j => this.card(j)).join('')}</div>` : ''}` : ''}`;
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
  sheet(id){
    const j = id ? clone(this.jobs.find(x => x.id === id) || {}) : {id:'', job:'', platform:'', pay:'', payment:'', status:'', deadline:'', url:'', notes:''};
    S.gig = j;
    openSheet(`<div class="shead"><h3>${id ? 'Edit gig' : 'New gig'}</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
      <div class="field"><label>Gig</label><input id="gJob" value="${esc(j.job)}" placeholder="What’s the job?" autocomplete="off"></div>
      <div class="field"><label>Platform</label><input id="gPlat" list="gPlats" value="${esc(j.platform)}" placeholder="OneForma, Mercor, Direct…" autocomplete="off"><datalist id="gPlats">${GIG_PLATFORMS.map(p => `<option value="${esc(p)}">`).join('')}</datalist></div>
      <div class="field"><label>Status</label><select id="gStatus">${GIG_STATUS.map(([v, l]) => `<option value="${v}" ${(j.status || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Pay</label><input id="gPay" value="${esc(j.pay)}" placeholder="$18/hr, Rp 1,5 jt…" autocomplete="off"></div>
      <div class="field"><label>Paid via</label><input id="gPayment" list="gPays" value="${esc(j.payment)}" placeholder="PayPal, Wise…" autocomplete="off"><datalist id="gPays">${GIG_PAYMENTS.map(p => `<option value="${esc(p)}">`).join('')}</datalist></div>
      <div class="field"><label>Deadline</label><input id="gDl" type="datetime-local" value="${esc(j.deadline || '')}"></div>
      <div class="field"><label>Link</label><input id="gUrl" value="${esc(j.url)}" placeholder="https://" autocomplete="off">${j.url ? `<a class="circ" href="${esc(j.url)}" target="_blank" rel="noopener" aria-label="Open link">${I('ext', 14)}</a>` : ''}</div>
      <textarea class="tnotes" id="gNotes" placeholder="Notes: login, contact, what to send…">${esc(j.notes || '')}</textarea>
      ${(j.attachments || []).length ? `<div class="note">${j.attachments.length} attachment${j.attachments.length === 1 ? '' : 's'} · open the old tracker to see them</div>` : ''}
      <div class="btnrow">${id ? `<button class="btn" data-act="gigTask">${I('tasks', 15)}Make a task</button>` : ''}<button class="btn pri" data-act="gigSave">${id ? 'Save' : 'Add gig'}</button></div>
      ${id ? '<div class="btnrow"><button class="btn danger" data-act="gigDel">Delete gig</button></div>' : ''}`, 'drawer');
    if (!id) $('#gJob').focus();
  },
  read(){
    const j = S.gig; const prev = j.status;
    Object.assign(j, {job:$('#gJob').value.trim(), platform:$('#gPlat').value.trim(), status:$('#gStatus').value, pay:$('#gPay').value.trim(), payment:$('#gPayment').value.trim(), deadline:$('#gDl').value, url:$('#gUrl').value.trim(), notes:$('#gNotes').value});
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
