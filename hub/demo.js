/* ?demo — the hub with made-up data, nothing is saved or sent anywhere. */
const Demo = {
  on:false,
  cats:() => [['Transport','🚆','#eab308'], ['Food','🍽️','#f59e0b'], ['Snack','🍪','#60a5fa'], ['Eating Out','🍜','#14b8a6'], ['Drink','🍹','#0ea5e9'], ['Paylater','⚡','#3b82f6'], ['Rent','🏠','#2563eb'], ['Laundry','🧺','#0891b2'], ['Groceries','🥐','#c2410c'], ['Travel','✈️','#ec4899'], ['Food Delivery','🛵','#db2777'], ['Internet','🌐','#64748b'], ['Subscription','💸','#10b981'], ['Healthcare','🏥','#e11d48'], ['Family & Personal','👤','#3b82f6'], ['Beauty and Fashion','🌸','#7c3aed'], ['Education','🎓','#1d4ed8'], ['Salary','💼','#10b981','income'], ['Bonus','🎉','#14b8a6','income'], ['Business','📈','#3b82f6','income'], ['Gifts','🎁','#f59e0b','income']].map(([name, emoji, color, type = 'expense'], i) => ({id:'c' + i, name, emoji, color, type})),
  start(){
    const t = today(), d = n => addDays(t, n), now = Date.now();
    const L = (id, name, color, order) => ({id, kind:'list', name, emoji:'', color, order});
    const T = (id, title, o = {}) => ({id, kind:'task', title, notes:'', list:'inbox', due:null, time:null, repeat:null, prio:0, tags:[], subs:[], done:false, doneAt:null, created:now, order:now, log:[], ...o});
    const H = (id, name, o = {}) => ({id, kind:'habit', name, emoji:'', color:'#7c5cff', days:[], target:1, unit:'', created:now - 90 * 864e5, order:o.order || 0, ...o});
    const its = [
      L('lmain', 'Main job', '#7c5cff', 1), L('lside', 'Side job', '#0d9488', 2), L('lcont', 'Content', '#db2777', 3), L('lpers', 'Personal', '#f59e0b', 4),
      T('t1', 'Send weekly report to Bu Rina', {list:'lmain', due:t, time:'09:30', prio:3}),
      T('t2', 'Review OneForma guidelines', {list:'lside', due:t, time:'13:00', subs:[{id:'s1', t:'Read update', done:true}, {id:'s2', t:'Take quiz', done:false}]}),
      T('t3', 'Film dance cover · part 2', {list:'lcont', due:t, time:'19:30', tags:['reels']}),
      T('t4', 'Pay BPJS', {list:'lpers', due:t}),
      T('t5', 'Reply to Mercor recruiter', {list:'lside', due:d(-1), prio:2}),
      T('t6', 'Book dance class for Thursday', {list:'lpers', due:d(1), time:'08:00'}),
      T('t7', 'Edit cafe reels pack', {list:'lcont', due:d(2), time:'20:00'}),
      T('t8', 'Q1 planning deck', {list:'lmain', due:d(3), prio:3}),
      T('t9', 'Renew passport photos', {list:'lpers', due:d(5)}),
      T('t10', 'Japan trip: compare flights', {list:'lpers'}),
      T('t11', 'Clean up Drive B-roll folder', {list:'lcont', due:d(4)}),
      T('t12', 'Morning stand-up notes', {list:'lmain', due:t, time:'08:15', done:true, doneAt:now - 3600e3}),
      T('t13', 'Water the plants', {list:'lpers', due:t, repeat:{unit:'day', every:3}, done:false}),
      H('h1', 'Drink water', {target:8, unit:'glasses', order:1}), H('h2', 'Dance practice', {days:[1, 4, 5, 0], order:2}),
      H('h3', 'Read 10 pages', {order:3}), H('h4', 'Japanese, 15 min', {order:4}), H('h5', 'Stretch', {order:5}), H('h6', 'No phone after 11', {order:6})
    ];
    const items = {}; its.forEach(x => items[x.id] = x);
    // habit history
    let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (const h of its.filter(x => x.kind === 'habit')) for (let i = 1; i < 182; i++){ const dd = d(-i); if (!habitDueOn(h, dd)) continue; if (rnd() < (h.id === 'h6' ? .45 : .75)) items[`hl:${h.id}:${dd}`] = {id:`hl:${h.id}:${dd}`, kind:'hlog', habit:h.id, date:dd, n:h.target || 1}; }
    items['hl:h1:' + t] = {id:'hl:h1:' + t, kind:'hlog', habit:'h1', date:t, n:5}; items['hl:h3:' + t] = {id:'hl:h3:' + t, kind:'hlog', habit:'h3', date:t, n:1}; items['hl:h5:' + t] = {id:'hl:h5:' + t, kind:'hlog', habit:'h5', date:t, n:1};
    // focus history
    [[0, 50], [0, 25], [-1, 75], [-2, 40], [-3, 100], [-4, 25], [-5, 60]].forEach(([n, m], i) => { const st = new Date(parseD(d(n)).getTime() + (9 + i) * 3600e3).toISOString(); items['fx' + i] = {id:'fx' + i, kind:'focus', type:'work', min:m, spent:m, task:i % 2 ? 't8' : 't2', start:st, end:st, done:true}; });
    items.settings = {kind:'settings', id:'settings', focus:{work:25, brk:5, goal:120}, plan:{on:true, time:'07:30'}, days:[{id:'sd1', kind:'birthday', name:'Mama’s birthday', date:'1968-' + d(2).slice(5), yearly:true}, {id:'sd2', kind:'note', name:'Dance class showcase', date:d(5), yearly:false}]};
    S.items = items;
    Store.mode = 'demo'; Store.email = 'enji@example.com'; Store.name = 'Enji'; Store.pic = '';
    DL.ok = true; DL.settings = {currency:'IDR', bills:[{id:'b1', name:'Internet · IndiHome', amount:385000, day:+d(1).slice(8), start:d(-1)}, {id:'b2', name:'Kos rent', amount:2500000, day:+d(4).slice(8), start:d(-1)}, {id:'b3', name:'Spotify', amount:54990, day:+t.slice(8), start:t}, {id:'b4', name:'Electricity · PLN', amount:420000, varies:true, day:+d(-2).slice(8), start:d(-2)}, {id:'b5', name:'iCloud+', amount:15000, autopay:true, day:+d(9).slice(8), start:d(9)}, {id:'b6', name:'Netflix', amount:65000, autopay:true, day:+d(15).slice(8), start:d(15)}, {id:'b7', name:'ChatGPT Plus', amount:330000, day:+d(20).slice(8), start:d(20)}], debts:[{id:'dbt1', name:'Laptop', platform:'Akulaku', monthly:850000, tenor:12, start:DL.mShift(t.slice(0, 7), -3), day:+d(6).slice(8), paidBefore:0}], wallets:[{id:'w1', name:'Bank'}, {id:'w2', name:'Cash'}, {id:'w3', name:'GoPay'}], categories:Demo.cats()};
    // habits come from My 2027 (planner)
    Demo.on = true; PL.ok = true;
    PL.core = {areas:[{id:'body', c:'#ff7a9c'}, {id:'growth', c:'#a07cf0'}, {id:'spirit', c:'#3fb7c2'}, {id:'career', c:'#f5a524'}],
      goals:[{id:'g1', area:'body', title:'Dance 3x a week'}, {id:'g2', area:'growth', pri:2, title:'Japan & Korea trip, fully saved', type:'savings', cfg:{target:22000000}, log:[{v:6500000}]}, {id:'g3', area:'spirit', title:'Pray consistently'}, {id:'g4', area:'career', pri:1, title:'Land a remote job', type:'milestones', ms:[{done:true}, {done:false}, {done:false}, {done:false}]}, {id:'g5', area:'body', pri:3, title:'Post 3 videos a week', type:'counter', cfg:{target:150}, val:18}],
      habits:[{id:'sleep', t:'Lights out by 11', goal:'g1', days:[0,1,2,3,4,5,6], low:'In bed within an hour'}, {id:'move', t:'Move for 20 minutes', goal:'g1', days:[0,1,2,3,4,5,6], low:'5 minute walk'},
        {id:'jp', t:'Japanese, 15 min', goal:'g2', days:[1,2,3,4,5], low:'One Duolingo lesson'}, {id:'quran', t:'Qur’an time', goal:'g3', days:[0,1,2,3,4,5,6], low:'One page'}, {id:'apply', t:'Send one application', goal:'g4', days:[1,3,6], low:'Save one job post'}, {id:'dance', t:'Dance drills', goal:'g1', days:[1,4,5,0], low:'One song run-through'}]};
    PL.log = {hlog:{}, salat:{}};
    { let q = 7; const r3 = () => (q = (q * 9301 + 49297) % 233280) / 233280; for (let i = 1; i < 60; i++) for (const [k] of PRAYERS){ const x = r3(); if (x < .93 || i < 4) (PL.log.salat[d(-i)] ||= {})[k] = x < (k === 's' ? .3 : .12) && i > 3 ? 2 : 1; } PL.log.salat[t] = {s:1, z:2}; }
    { let sd = 11; const r2 = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
      for (let i = 1; i < 182; i++){ const dd = d(-i), w = parseD(dd).getDay(); for (const h of PL.core.habits){ if (!h.days.includes(w)) continue; const x = r2(); if (x < .72) (PL.log.hlog[dd] ||= {})[h.id] = x < .08 ? 'L' : 1; } }
      PL.log.hlog[t] = {sleep:1, quran:1, jp:'L'}; }
    DL.months = {[t.slice(0, 7)]:{x1:{type:'income', amount:9500000}, x2:{type:'income', amount:1450000}, x3:{type:'expense', amount:2500000}, x4:{type:'expense', amount:3120000}, x5:{type:'expense', amount:1876000}, x6:{type:'transfer', amount:500000}}, [DL.mShift(t.slice(0, 7), -1)]:{y1:{type:'income', amount:9500000}, y2:{type:'expense', amount:6800000}}};
    Mail.threads = () => [['Bu Rina', 'Re: weekly report', 1, 12], ['OneForma', 'New project available', 1, 55], ['Tokopedia', 'Your order is on the way', 0, 180], ['Mercor', 'Interview slot', 1, 400], ['Kak Dita', 'Photos from Sunday', 0, 1500]].map(([from, subject, unread, m], i) => ({key:'m' + i, from, subject, unread:!!unread, date:now - m * 60000, labelIds:['INBOX']}));
    Gigs.state = 'ready'; Gigs.email = 'enji@example.com';
    Gigs.jobs = [
      {id:'j1', job:'AI data annotation · Indonesian', platform:'OneForma', pay:'$14/hr', status:'on progress', deadline:d(2) + 'T17:00'},
      {id:'j2', job:'Voice recording batch 3', platform:'Voices', pay:'$120', status:'finished', statusAt:new Date().toISOString()},
      {id:'j3', job:'Generalist evaluator', platform:'Mercor', pay:'$25/hr', status:'assessment', deadline:d(1) + 'T12:00'},
      {id:'j4', job:'Search quality rater', platform:'TELUS Digital AI', pay:'$12/hr', status:'applied'},
      {id:'j5', job:'Image captions · ID', platform:'Outlier AI', pay:'$16/hr', status:'applied'},
      {id:'j6', job:'Prompt writing sprint', platform:'Alignerr', pay:'$30/hr', status:''},
      {id:'j7', job:'Translation QA', platform:'RWS', pay:'Rp 1,5 jt', status:'paid', statusAt:new Date().toISOString()},
      {id:'j8', job:'Survey panel', platform:'AttaPoll', pay:'$5', status:'paid', statusAt:new Date().toISOString()},
      {id:'j9', job:'Audio transcription', platform:'BabelAudio', pay:'$10/hr', status:'declined'}
    ];
    Gigs.cs = {projects:[['ideate', 'Day in my life: WFO edition'], ['ideate', 'Dance class vlog'], ['script', 'Japan trip budget breakdown'], ['shoot', 'K-pop cover · part 2'], ['edit', 'Cafe hopping Blok M'], ['edit', 'Desk setup 2027'], ['publish', '5 AI side gigs that pay'], ['posted', 'Morning routine']].map(([stage, title]) => ({stage, title}))};
    Auth.ready(); afterLoad();
    const h = new URLSearchParams(location.search).get('demo') || location.hash.slice(1); if (h){ const [tab, sub] = h.split('/'); S.ui.tab = tab; if (sub) S.ui.tv = sub === 'week' ? 'week' : 'list'; if (sub) { if (tab === 'tasks' && sub !== 'week') { S.ui.mlist = sub; S.ui.list = sub === 'lists' ? 'lmain' : sub; } } render(); }
  }
};
