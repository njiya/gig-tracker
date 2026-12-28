// Studio: the overview page. A short greeting, the posting week, a to-do list, a small calendar and what the posts are about.
import { $, $$, esc, toast, modal, uid } from './ui.js';
import { S, STAGES, stageOf, setStage, isPosted, checksFor, newProject, touch, save } from './store.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monday = d => addDays(d, -((d.getDay() + 6) % 7));
const fromYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const long = (d, o) => d.toLocaleDateString('en-GB', o);
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const word = n => words[n] || String(n);

/** When a video goes or went out. A posted one counts on its planned day, unless it went out before that. */
export function postDate(p) {
  const plan = p.scheduledDate ? new Date(p.scheduledDate) : null, ok = plan && !isNaN(plan);
  if (!isPosted(p)) return ok ? plan : null;
  if (ok && plan <= new Date()) return plan;
  return p.postedAt ? new Date(p.postedAt) : null;
}
const timeOf = p => /T\d/.test(p.scheduledDate || '') ? `${pad(new Date(p.scheduledDate).getHours())}.${pad(new Date(p.scheduledDate).getMinutes())}` : '';
const epOf = p => ((p.title || '').match(/^EP\s*\d+/i) || [])[0];
const nameOf = p => { const t = epOf(p) || p.title || 'Untitled'; return t.length > 30 ? t.slice(0, 28).trimEnd() + '…' : t; };

/* A video's topic: the one you picked, the one of the idea it came from, or a guess from its title */
const GUESS = [
  ['food', /\b(cafes?|coffee|kopi|foods?|eat|eating|ate|lunch|dinner|breakfast|brunch|makan|kuliner|resto|restaurants?|snacks?|recipes?|cook(ing)?|dessert|bakery|matcha)\b/i],
  ['trips', /\b(trips?|escapes?|travel(l?ing)?|staycation|getaway|hotels?|flights?|bogor|bandung|bali|jogja|yogyakarta|puncak|singapore|japan|beach)\b/i],
  ['style', /\b(fits?|outfits?|ootd|wear(ing)?|wardrobe|bags?|shoes|styles?|styling|thrift(ing)?|skincare|makeup|hair)\b/i],
  ['daily', /^ep\s*\d|\b(day|days|daily|routine|morning|evening|office|wfo|wfh|work|desk|payday|commute|weekday|jakarta)\b|9\s*(to|-|–)\s*5/i],
];
export function topicOfVideo(p, TOPICS) {
  const known = t => t !== 'mine' && TOPICS.some(x => x.id === t);
  if (known(p.topic)) return p.topic;
  const idea = p.ideaId && S.ideas.find(i => i.id === p.ideaId);
  if (idea && known(idea.topic)) return idea.topic;
  return (GUESS.find(([, re]) => re.test(p.title || '')) || ['more'])[0];
}

/* What a video still needs in the stage it is in */
function tasksOf(p) {
  const st = stageOf(p), shots = st === 'shoot' ? (p.shots || []) : [];
  return [
    ...shots.map(s => ({ k: 'shot:' + s.id, t: s.shot || 'Untitled shot', done: !!s.done, set: v => { s.done = v; } })),
    ...checksFor(st).map(t => { const k = st + ':' + t; return { k, t, done: !!(p.checks || {})[k], set: v => { p.checks = p.checks || {}; p.checks[k] = v; } }; }),
  ];
}
const nextStage = p => { const i = STAGES.findIndex(s => s.id === stageOf(p)); return STAGES[i + 1] || { id: 'posted', label: 'Posted' }; };

let weekAt = null, monthAt = null, more = false;   // what you're looking at; back to today when you leave
const ticked = new Set();                          // just ticked, so it stays in sight until you leave

export function overviewPage(main, { frameHTML, TOPICS, search }) {
  const now = new Date(), today = ymd(now);
  weekAt = weekAt || monday(now); monthAt = monthAt || new Date(now.getFullYear(), now.getMonth(), 1);
  const live = () => S.projects.filter(p => !isPosted(p));
  const onDay = () => { const m = {}; S.projects.forEach(p => { const d = postDate(p); if (d) (m[ymd(d)] = m[ymd(d)] || []).push(p); }); Object.values(m).forEach(a => a.sort((x, y) => postDate(x) - postDate(y))); return m; };

  main.innerHTML = `<div class="ov">
    <div class="ov-hi"><div><p class="hi"></p><h1 class="say" id="ovSay"></h1></div>
      <div class="acts"><button class="btn" id="hSearch"><i class="fa-solid fa-magnifying-glass"></i>Search<kbd>/</kbd></button><button class="btn p" id="ovNew"><i class="fa-solid fa-plus"></i>New video<kbd>N</kbd></button></div></div>
    <section class="ov-week" id="ovWeek" aria-label="Posting week"></section>
    <div class="ov-low"><section class="card ov-todo" id="ovTodo" aria-label="To-do list"></section>
      <section class="card ov-cal" id="ovCal" aria-label="Calendar"></section>
      <section class="card ov-mix" id="ovMix" aria-label="Topics"></section></div></div>`;
  const h = now.getHours();
  $('.ov .hi').textContent = `good ${h < 4 ? 'night' : h < 11 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}, enji`;

  /* ---- one or two short sentences ---- */
  function drawSay() {
    const plan = live().filter(p => postDate(p)).sort((a, b) => postDate(a) - postDate(b));
    const late = plan.filter(p => ymd(postDate(p)) < today).pop(), next = plan.find(p => ymd(postDate(p)) >= today);
    const link = (p, i) => `<a href="#/v/${esc(p.id)}" class="m${i}">${esc(nameOf(p))}</a>`;
    const when = p => { const d = postDate(p), n = Math.round((fromYmd(ymd(d)) - fromYmd(today)) / 864e5), t = timeOf(p) ? ` at ${timeOf(p)}` : ''; return (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 7 ? 'on ' + long(d, { weekday: 'long' }) : 'on ' + long(d, { day: 'numeric', month: 'long' })) + t; };
    let s;
    if (late) { const n = Math.round((fromYmd(today) - fromYmd(ymd(postDate(late)))) / 864e5); s = `${link(late, 2)} was planned for ${n === 1 ? 'yesterday' : long(postDate(late), n < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' })}. Is it out yet?`; }
    else if (next) {
      const left = tasksOf(next).filter(t => !t.done).length, st = stageOf(next);
      const how = { ideate: ' and is still an idea', script: ' and is still a script', shoot: ' and still needs filming', edit: ' and is still in the edit' }[st] || (left ? `, ${word(left)} thing${left === 1 ? '' : 's'} left` : ' and is ready to go');
      s = `${link(next, 1)} goes out ${when(next)}${how}.`;
    } else s = live().length ? 'No post is planned yet.' : 'Nothing on the board yet.';
    const m = onDay(), sun = addDays(monday(now), 6); let free = 0;
    for (let d = fromYmd(today); d <= sun; d = addDays(d, 1)) if (!m[ymd(d)]) free++;
    $('#ovSay').innerHTML = `${s} <span class="q">${free ? `${word(free)[0].toUpperCase() + word(free).slice(1)} free day${free === 1 ? '' : 's'} left this week.` : 'This week is full.'}</span>`;
  }

  /* ---- the week ---- */
  function drawWeek() {
    const m = onDay(), end = addDays(weekAt, 6), cur = ymd(weekAt) === ymd(monday(now));
    const range = weekAt.getMonth() === end.getMonth() ? `${weekAt.getDate()} to ${long(end, { day: 'numeric', month: 'short' })}` : `${long(weekAt, { day: 'numeric', month: 'short' })} to ${long(end, { day: 'numeric', month: 'short' })}`;
    const post = p => {
      const out = isPosted(p), left = tasksOf(p).filter(t => !t.done).length;
      const note = out ? '<i class="fa-solid fa-circle-check"></i>Posted' : stageOf(p) === 'publish' && !left ? 'Ready to go' : stageOf(p) === 'publish' ? `${left} thing${left === 1 ? '' : 's'} left` : STAGES.find(s => s.id === stageOf(p)).label;
      return `<a class="wp${out ? ' out' : ''}" href="#/v/${esc(p.id)}" data-id="${esc(p.id)}" draggable="${!out}" title="${esc(p.title || 'Untitled')}">${frameHTML(p)}<span class="wt"><b>${esc((p.title || 'Untitled').replace(/^EP\s*\d+\s*·\s*/i, ''))}</b><span>${[timeOf(p), note].filter(Boolean).join(' · ')}</span></span></a>`;
    };
    $('#ovWeek').innerHTML = `<div class="h2r"><h2>${cur ? 'This week' : 'Week of ' + long(weekAt, { day: 'numeric', month: 'long' })}<span class="hand">${range.toLowerCase()}</span></h2>
      <div class="wkn">${cur ? '' : '<button class="btn sm" data-wk="0">Today</button>'}<button class="btn sm icon" data-wk="-1" aria-label="Previous week"><i class="fa-solid fa-chevron-left"></i></button><button class="btn sm icon" data-wk="1" aria-label="Next week"><i class="fa-solid fa-chevron-right"></i></button></div></div>
      <div class="wk">${DAYS.map((n, i) => {
        const d = addDays(weekAt, i), k = ymd(d), list = m[k] || [], past = k < today;
        return `<div class="wd${k === today ? ' now' : ''}${past ? ' past' : ''}${list.length ? '' : ' free'}" data-day="${k}"><span class="dh"><b>${d.getDate()}</b><span>${k === today ? 'Today' : n}</span></span><div class="dl">${list.map(post).join('')}${
          list.length ? (past ? '' : `<button class="wadd" data-plan="${k}" aria-label="Another post on ${long(d, { weekday: 'long' })}"><i class="fa-solid fa-plus"></i>Another post</button>`) : past ? '<span class="gap none">No post</span>' : `<button class="gap" data-plan="${k}"><i class="fa-solid fa-plus"></i>Plan a post</button>`}</div></div>`;
      }).join('')}</div>`;
    // drag a planned post to another day; it keeps its time
    let id = null;
    $$('.wp[draggable=true]').forEach(a => { a.ondragstart = e => { id = a.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); a.classList.add('dragging'); }; a.ondragend = () => a.classList.remove('dragging'); });
    $$('.wd:not(.past)').forEach(c => {
      c.ondragover = e => { if (id) { e.preventDefault(); c.classList.add('drop'); } };
      c.ondragleave = e => { if (!c.contains(e.relatedTarget)) c.classList.remove('drop'); };
      c.ondrop = e => { e.preventDefault(); c.classList.remove('drop'); const p = S.projects.find(x => x.id === id); id = null; if (!p || ymd(postDate(p)) === c.dataset.day) return; plan(p, c.dataset.day, (timeOf(p) || usual()).replace('.', ':')); };
    });
  }
  const usual = () => { const l = S.projects.filter(p => timeOf(p)).sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate))[0]; return l ? timeOf(l) : '19.00'; };
  function plan(p, day, time) { p.scheduledDate = `${day}T${time}`; touch(p); save(); drawAll(); toast(`${nameOf(p)} is planned for ${long(fromYmd(day), { weekday: 'long', day: 'numeric', month: 'short' })}`); }

  function planBox(day) {
    const loose = live().filter(p => !postDate(p)).sort((a, b) => STAGES.findIndex(s => s.id === stageOf(b)) - STAGES.findIndex(s => s.id === stageOf(a)) || (b.updatedAt || 0) - (a.updatedAt || 0));
    const mix = counts(), open = S.ideas.filter(i => !i.posted && !i.videoId), least = TOPICS.filter(t => t.id !== 'mine').sort((a, b) => (mix[a.id] || 0) - (mix[b.id] || 0));
    const ideas = [...open.filter(i => !i.topic || i.topic === 'mine').slice(0, 1), ...least.map(t => open.find(i => i.topic === t.id)).filter(Boolean)].slice(0, 3);
    const s = modal({ title: long(fromYmd(day), { weekday: 'long', day: 'numeric', month: 'long' }), body: `
      <div class="pl-top"><div class="field"><label for="plT">New video</label><input id="plT" placeholder="Title, then Enter" autocomplete="off"></div><div class="field"><label for="plH">Time</label><input id="plH" type="time" value="${usual().replace('.', ':')}"></div></div>
      ${loose.length ? `<div class="pl-s"><h4>Videos without a date</h4><div class="pl-l">${loose.map(p => `<button class="pl-r" data-pv="${esc(p.id)}">${frameHTML(p)}<span><b>${esc(p.title || 'Untitled')}</b><small>${STAGES.find(x => x.id === stageOf(p)).label}</small></span><i class="fa-solid fa-plus"></i></button>`).join('')}</div></div>` : ''}
      ${ideas.length ? `<div class="pl-s"><h4>Or start from an idea</h4><div class="pl-l">${ideas.map(i => { const t = TOPICS.find(x => x.id === i.topic) || TOPICS[0]; return `<button class="pl-r" data-pi="${esc(i.id)}"><span class="pl-i" style="background:${t.c}"><i class="fa-solid ${t.icon}"></i></span><span><b>${esc(i.idea)}</b><small>${t.tab}</small></span><i class="fa-solid fa-plus"></i></button>`; }).join('')}</div></div>` : ''}` });
    const time = () => $('#plH', s).value || '19:00', done = p => { const t = time(); s.close(); plan(p, day, t); };
    $('#plT', s).onkeydown = e => { const t = e.target.value.trim(); if (e.key === 'Enter' && t) done(newProject({ title: t })); };
    s.onclick = e => {
      let b;
      if ((b = e.target.closest('[data-pv]'))) done(S.projects.find(p => p.id === b.dataset.pv));
      else if ((b = e.target.closest('[data-pi]'))) { const i = S.ideas.find(x => x.id === b.dataset.pi); const p = newProject({ title: i.idea, ideaId: i.id, hook: (i.hooks || [])[0] || '', desc: i.notes || '', inspo: [...(i.inspo || [])] }); i.videoId = p.id; i.status = 'ideating'; done(p); }
    };
  }
  function newBox() {
    const s = modal({ title: 'New video', body: '<div class="field"><label for="nvT">Title</label><input id="nvT" placeholder="What is it about?" autocomplete="off"></div>', foot: '<button class="btn" data-x>Cancel</button><button class="btn p" id="nvGo">Add</button>' });
    const go = () => { const t = $('#nvT', s).value.trim(); if (!t) return $('#nvT', s).focus(); const p = newProject({ title: t }); s.close(); location.hash = '#/v/' + p.id; };
    $('#nvGo', s).onclick = go; $('#nvT', s).onkeydown = e => { if (e.key === 'Enter') go(); };
  }

  /* ---- to-do list: what your next videos need, plus your own notes ---- */
  const own = () => S.studio.todos || [];
  function groups() {
    const at = p => STAGES.findIndex(s => s.id === stageOf(p));
    return live().filter(p => stageOf(p) !== 'ideate' || postDate(p))
      .sort((a, b) => (postDate(a) || 8e15) - (postDate(b) || 8e15) || at(b) - at(a) || (b.updatedAt || 0) - (a.updatedAt || 0));
  }
  function drawTodo() {
    const all = groups(), show = more ? all : all.slice(0, 2);
    const grp = p => {
      const ts = tasksOf(p), left = ts.filter(t => !t.done), seen = ts.filter(t => !t.done || ticked.has(p.id + t.k)), cut = seen.slice(0, 4), d = postDate(p), nx = nextStage(p);
      return `<div class="tdg" data-g="${esc(p.id)}"><a class="tdh" href="#/v/${esc(p.id)}">${frameHTML(p)}<span><b>${esc(p.title || 'Untitled')}</b><small>${STAGES.find(s => s.id === stageOf(p)).label}${d ? ` · ${ymd(d) < today ? 'was ' : ''}${ymd(d) === today ? 'today' : long(d, { weekday: 'short', day: 'numeric', month: 'short' })}` : ''}</small></span></a>
        ${cut.map(t => `<label class="check${t.done ? ' done' : ''}"><input type="checkbox" data-tk="${esc(t.k)}" ${t.done ? 'checked' : ''}><span>${esc(t.t)}</span></label>`).join('')}
        ${seen.length > cut.length ? `<a class="quiet" href="#/v/${esc(p.id)}">${seen.length - cut.length} more</a>` : ''}
        ${left.length ? '' : `<button class="btn sm" data-mv="${esc(p.id)}">${nx.id === 'posted' ? 'Mark posted' : 'Move to ' + nx.label}<i class="fa-solid fa-arrow-right"></i></button>`}</div>`;
    };
    $('#ovTodo').innerHTML = `<div class="h2r"><h2>To-do list</h2>${all.length > 2 ? `<button class="lk" id="tdMore">${more ? 'Show less' : `${all.length - 2} more video${all.length === 3 ? '' : 's'}`}</button>` : ''}</div>
      ${show.length ? `<div class="tdgs">${show.map(grp).join('')}</div>` : '<p class="muted small" style="margin:0">Checklists of the videos you are making show up here.</p>'}
      <div class="tdo">${own().map(t => `<div class="tdr"><label class="check${t.done ? ' done' : ''}"><input type="checkbox" data-own="${esc(t.id)}" ${t.done ? 'checked' : ''}><span>${esc(t.t)}</span></label><button class="rm" data-ox="${esc(t.id)}" aria-label="Remove ${esc(t.t)}"><i class="fa-solid fa-xmark"></i></button></div>`).join('')}
        <label class="tda"><i class="fa-solid fa-plus"></i><input id="tdIn" placeholder="Add your own task" autocomplete="off" aria-label="Add your own task"></label></div>`;
    $('#tdIn').onkeydown = e => {
      if (e.key === 'Escape') return e.target.blur();
      const t = e.target.value.trim(); if (e.key !== 'Enter' || !t) return;
      S.studio.todos = [...own(), { id: uid('t'), t, done: false }]; save(); drawTodo(); $('#tdIn').focus();
    };
  }

  /* ---- small calendar ---- */
  function drawCal() {
    const m = onDay(), first = monthAt, last = new Date(first.getFullYear(), first.getMonth() + 1, 0), lead = (first.getDay() + 6) % 7, w0 = ymd(weekAt), w1 = ymd(addDays(weekAt, 6));
    let out = 0, plan = 0;
    const cells = Array.from({ length: last.getDate() }, (_, i) => {
      const k = ymd(addDays(first, i)), l = m[k] || [], o = l.filter(isPosted).length; out += o; plan += l.length - o;
      const c = [l.length && (o === l.length ? 'p' : 's'), k === today && 'n', k >= w0 && k <= w1 && 'w', k === w0 && 'a', k === w1 && 'z'].filter(Boolean).join(' ');
      const say = [long(addDays(first, i), { weekday: 'long', day: 'numeric', month: 'long' }), o && `${o} posted`, l.length - o && `${l.length - o} planned`].filter(Boolean).join(', ');
      return `<button class="${c}" data-go="${k}" aria-label="${say}" title="${esc(l.map(p => p.title).join('\n'))}"><span>${i + 1}</span></button>`;
    }).join('');
    $('#ovCal').innerHTML = `<div class="h2r"><h2>${long(first, { month: 'long' })}${first.getFullYear() === now.getFullYear() ? '' : ' ' + first.getFullYear()}</h2><div class="wkn"><button class="btn sm icon ghost" data-mo="-1" aria-label="Previous month"><i class="fa-solid fa-chevron-left"></i></button><button class="btn sm icon ghost" data-mo="1" aria-label="Next month"><i class="fa-solid fa-chevron-right"></i></button></div></div>
      <div class="cal">${DAYS.map(d => `<em>${d[0]}</em>`).join('')}${'<i></i>'.repeat(lead)}${cells}</div>
      <div class="key"><span><i class="p"></i>${out} posted</span><span><i class="s"></i>${plan} planned</span></div>`;
  }

  /* ---- what the posts are about: planned ones, filled up to nine with the latest that went out ---- */
  function mixSet() {
    const plan = live().filter(p => postDate(p)), t = p => +(postDate(p) || 0) || p.updatedAt || 0;
    return [...plan, ...S.projects.filter(isPosted).sort((a, b) => t(b) - t(a)).slice(0, Math.max(0, 9 - plan.length))];
  }
  const counts = () => mixSet().reduce((c, p) => { const t = topicOfVideo(p, TOPICS); c[t] = (c[t] || 0) + 1; return c; }, {});
  function drawMix() {
    const n = mixSet().length, c = counts(), ts = TOPICS.filter(t => t.id !== 'mine');
    $('#ovMix').innerHTML = `<div class="h2r"><h2>${n === 1 ? 'What this post is about' : n ? `What these ${n} posts are about` : 'What your posts are about'}</h2></div>
      <div class="mixb">${n ? ts.filter(t => c[t.id]).map(t => `<i style="--c:${t.c};flex:${c[t.id]}" title="${t.tab}: ${c[t.id]}"></i>`).join('') : ''}</div>
      <div class="mixl">${ts.map(t => `<button data-tp="${t.id}" class="${c[t.id] ? '' : 'z'}" title="Ideas for ${t.tab}"><i style="background:${t.c}"></i><span>${t.tab}</span><b>${c[t.id] || 0}</b></button>`).join('')}</div>
      <p class="small muted">${n ? 'Planned posts and the latest ones that went out. Pick a topic to see its ideas.' : 'Plan or post a video and its topic shows up here.'}</p>`;
  }
  const drawAll = () => { drawSay(); drawWeek(); drawTodo(); drawCal(); drawMix(); };
  drawAll();

  $('#hSearch').onclick = search; $('#ovNew').onclick = newBox;
  main.onclick = e => {
    let b;
    if ((b = e.target.closest('[data-plan]'))) planBox(b.dataset.plan);
    else if ((b = e.target.closest('[data-wk]'))) { const n = +b.dataset.wk; weekAt = n ? addDays(weekAt, n * 7) : monday(now); const f = n ? weekAt : now; monthAt = new Date(f.getFullYear(), f.getMonth(), 1); drawWeek(); drawCal(); $(n ? `[data-wk="${n}"]` : '[data-wk="-1"]').focus({ preventScroll: true }); }
    else if ((b = e.target.closest('[data-mo]'))) { monthAt = new Date(monthAt.getFullYear(), monthAt.getMonth() + +b.dataset.mo, 1); drawCal(); $(`[data-mo="${b.dataset.mo}"]`).focus({ preventScroll: true }); }
    else if ((b = e.target.closest('[data-go]'))) { const k = b.dataset.go; weekAt = monday(fromYmd(k)); drawWeek(); drawCal(); $(`[data-go="${k}"]`).focus({ preventScroll: true }); if ($('#ovWeek').getBoundingClientRect().top < 0) $(`[data-day="${k}"]`).scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    else if (e.target.closest('#tdMore')) { more = !more; drawTodo(); $('#tdMore').focus({ preventScroll: true }); }
    else if ((b = e.target.closest('[data-mv]'))) { const p = S.projects.find(x => x.id === b.dataset.mv), n = nextStage(p); setStage(p, n.id); save(); drawAll(); toast(n.id === 'posted' ? 'Marked posted' : `Moved to ${n.label}`); }
    else if ((b = e.target.closest('[data-ox]'))) { S.studio.todos = own().filter(t => t.id !== b.dataset.ox); save(); drawTodo(); }
    else if ((b = e.target.closest('[data-tp]'))) location.hash = '#/ideas/' + b.dataset.tp;
  };
  main.onchange = e => {
    const c = e.target; let t;
    if (c.dataset.tk) {
      const p = S.projects.find(x => x.id === c.closest('[data-g]').dataset.g); t = tasksOf(p).find(x => x.k === c.dataset.tk); if (!t) return;
      t.set(c.checked); if (c.checked) ticked.add(p.id + t.k); touch(p);
      const k = c.dataset.tk; save(); drawTodo(); drawSay(); drawWeek(); $$(`[data-g="${p.id}"] input`).find(i => i.dataset.tk === k)?.focus({ preventScroll: true });
    } else if (c.dataset.own) { t = own().find(x => x.id === c.dataset.own); t.done = c.checked; c.closest('.check').classList.toggle('done', c.checked); save(); }
  };
  const key = e => {
    if (e.target.closest('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey || $('#modal').classList.contains('on')) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newBox(); }
    if (e.key === '/') { e.preventDefault(); search(); }
  };
  document.addEventListener('keydown', key);
  return () => {
    document.removeEventListener('keydown', key); main.onclick = main.onchange = null;
    if (/^#\/(?!overview)./.test(location.hash)) {
      weekAt = monthAt = null; more = false; ticked.clear();
      if (own().some(t => t.done)) { S.studio.todos = own().filter(t => !t.done); setTimeout(save); }   // finished tasks of your own are cleared when you leave
    }
  };
}
