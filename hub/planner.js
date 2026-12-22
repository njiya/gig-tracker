/* Habits from "My 2027" (planner/). The planner keeps one row per doc in public.planner_docs
   (Beres/Dompet project), owned by surat_owner(): `core` holds the habits, `log` holds check-ins
   as hlog[YYYY-MM-DD][habitId] = 1 (done) or 'L' (light version). Home reads and ticks those,
   so a check-in here shows up in the planner and the other way round.
   The five prayers are `log`.salat[YYYY-MM-DD][s|z|a|m|i] = 1 (on time) or 2 (late); here they act as one habit of five. */
const PRAYERS = [['s', 'Subuh'], ['z', 'Dzuhur'], ['a', 'Ashar'], ['m', 'Maghrib'], ['i', 'Isya']];
const PL = {
  ok:false, owner:null, core:null, log:null, busy:false, at:0, saving:0, queue:Promise.resolve(),
  async load(force){
    if (Store.mode !== 'cloud' || !Store.sb || this.busy || this.saving) return;
    if (!force && Date.now() - this.at < 20000) return;
    this.busy = true;
    try {
      if (!this.owner){ const {data, error} = await Store.sb.rpc('surat_owner'); this.owner = (!error && data) || Store.uid; }
      const {data, error} = await Store.sb.from('planner_docs').select('id,data').eq('user_id', this.owner).in('id', ['core', 'log']);
      if (error || this.saving) return; // a tick made meanwhile is newer than this answer
      const core = data.find(r => r.id === 'core'), log = data.find(r => r.id === 'log');
      this.core = core ? core.data : null; this.log = log ? log.data : {hlog:{}};
      if (!this.log.hlog) this.log.hlog = {};
      this.ok = !!(this.core && Array.isArray(this.core.habits));
      this.at = Date.now();
      try { localStorage.setItem('hub.plannerCache', JSON.stringify({core:{habits:this.core?.habits, goals:(this.core?.goals || []).map(g => ({id:g.id, area:g.area, pri:g.pri, title:g.title, type:g.type, cfg:g.cfg, ms:g.ms, val:g.val, log:g.log})), areas:this.core?.areas}, hlog:this.log.hlog, salat:this.log.salat})); } catch(e){}
      render();
    } catch(e){} finally { this.busy = false; }
  },
  cached(){
    try { const c = JSON.parse(localStorage.getItem('hub.plannerCache') || 'null'); if (c && c.core && Array.isArray(c.core.habits) && !this.ok){ this.core = c.core; this.log = {hlog:c.hlog || {}, salat:c.salat || {}}; this.ok = true; } } catch(e){}
  },
  color(goalId){
    const g = (this.core?.goals || []).find(x => x.id === goalId), a = g && (this.core?.areas || []).find(x => x.id === g.area);
    return a?.c || 'var(--acc2)';
  },
  goalName(goalId){ return (this.core?.goals || []).find(x => x.id === goalId)?.title || ''; },
  first(){ const ks = Object.keys(this.log?.hlog || {}).sort(); return ks[0] || today(); },
  habits(){
    if (!this.ok) return [];
    const first = parseD(this.first()).getTime();
    const pray = Object.keys(this.log?.salat || {}).sort()[0] || today();
    return [{id:'ph-salat', pid:'salat', kind:'habit', plan:true, salat:true, name:'Five prayers', emoji:'', color:'var(--acc2)', goal:'', low:'', days:[], target:5, unit:'prayers', created:parseD(pray).getTime(), order:-1}].concat(this.core.habits.map((h, i) => ({id:'ph-' + h.id, pid:h.id, kind:'habit', plan:true, name:h.t || 'Habit', emoji:'', color:this.color(h.goal),
      goal:this.goalName(h.goal), low:h.low || '', days:(h.days || []).length === 7 ? [] : (h.days || []), target:1, created:first, order:i})));
  },
  byId(id){ return this.habits().find(h => h.id === id); },
  v(d, pid){ return (this.log?.hlog?.[d] || {})[pid]; },
  pray(d, k){ return (this.log?.salat?.[d] || {})[k]; },
  prayed(d){ return PRAYERS.filter(([k]) => this.pray(d, k)).length; },
  subuhStreak(){ let n = 0, d = today(); if (this.pray(d, 's') !== 1) d = addDays(d, -1); while (this.pray(d, 's') === 1){ n++; d = addDays(d, -1); } return n; },
  // val: 1 = on time, 2 = late, null = clear
  setPray(d, k, val){
    return this.save(doc => { const sl = doc.salat = doc.salat || {}, o = sl[d] = sl[d] || {}; if (val) o[k] = val; else delete o[k]; if (!Object.keys(o).length) delete sl[d]; });
  },
  // val: 1 = done, 'L' = light version, null = clear
  set(h, d, val){
    return this.save(doc => { const hl = doc.hlog = doc.hlog || {}; hl[d] = hl[d] || {}; if (val) hl[d][h.pid] = val; else { delete hl[d][h.pid]; if (!Object.keys(hl[d]).length) delete hl[d]; } });
  },
  // Shows the change at once, then saves one change at a time so quick taps don't overwrite each other.
  save(apply){
    apply(this.log); render();
    if (Demo.on) return Promise.resolve();
    this.saving++;
    return this.queue = this.queue.then(() => this.push(apply));
  },
  async push(apply){
    let failed = null;
    try {
      if (!this.owner){ const {data, error} = await Store.sb.rpc('surat_owner'); if (error) throw error; this.owner = data || Store.uid; }
      // fetch the newest log first so ticks made in the planner aren't lost
      const {data, error} = await Store.sb.from('planner_docs').select('data').eq('user_id', this.owner).eq('id', 'log').maybeSingle();
      if (error) throw error;
      const doc = data?.data || {done:{}, hlog:{}, energy:{}, focus:{}, salat:{}};
      apply(doc);
      const {error:e2} = await Store.sb.from('planner_docs').upsert({user_id:this.owner, id:'log', data:doc, updated_at:new Date().toISOString()}, {onConflict:'user_id,id'});
      if (e2) throw e2;
      if (this.saving === 1){ if (!doc.hlog) doc.hlog = {}; this.log = doc; }
    } catch(e){ failed = e; }
    this.saving--;
    if (failed){ const e = failed; toast(isNetErr(e) ? 'You’re offline. Tick it again once you’re back online' : 'Couldn’t save to My 2027'); this.at = 0; this.load(true); }
  },
  // the goals marked Priority 1-3 in My 2027, with a rough progress where the planner tracks one
  priorities(){
    if (!this.core) return [];
    const sum = a => a.reduce((x, y) => x + (+y || 0), 0), cl = v => Math.max(0, Math.min(1, v));
    const prog = g => { const c = g.cfg || {};
      switch (g.type){
        case 'debt': return cl(sum((g.log || []).map(x => x.v)) / (c.start || 1));
        case 'savings': return cl(sum((g.log || []).map(x => x.v)) / (c.target || 1));
        case 'counter': return cl((g.val || 0) / (c.target || 1));
        case 'stages': return cl((g.val || []).length / ((c.stages || []).length || 1));
        case 'milestones': case undefined: { const m = g.ms || []; return m.length ? m.filter(x => x.done).length / m.length : null; }
        default: return null;
      } };
    return (this.core.goals || []).filter(g => g.pri >= 1 && g.pri <= 3).sort((a, b) => a.pri - b.pri).slice(0, 3)
      .map(g => ({pri:g.pri, title:g.title || 'Goal', color:this.color(g.id), p:prog(g)}));
  },
  edit(){ location.href = HUB_CONFIG.links.planner + '#habits'; }
};
