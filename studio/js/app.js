// Studio: router, pipeline board, video workspace, ideas, idea bank, brand, helper settings.
import { $, $$, esc, toast, modal, confirmBox, platIcon, fmtDate, PLAT, uid, cap } from './ui.js';
import { S, DEMO, user, boot, addIdeaPack, signIn, signOut, save, onChange, STAGES, stageOf, setStage, isPosted, progressOf, checksFor, newProject, touch, DEFAULT_CHECKS } from './store.js';
import { helper } from './helper.js';
import { overviewPage, topicOfVideo } from './overview.js';
import { mediaList } from './db.js';
import { BRAND_FONTS, FONT_EXTRA } from './render.js';

const main = $('#main');
let route = { page: 'overview', args: [] };
let cleanup = null;
const pages = {};

/* ================= boot ================= */
(async function start() {
  try {
    const ok = await boot();
    if (!ok) { document.documentElement.classList.remove('booting'); $('#gIn').onclick = () => signIn().catch(e => $('#gErr').textContent = e.message); return; }
  } catch (e) {
    document.documentElement.classList.remove('booting'); $('#gErr').textContent = e.message || String(e);
    $('#gIn').onclick = () => signIn().catch(er => $('#gErr').textContent = er.message); return;
  }
  try { await addIdeaPack(); } catch (e) { console.error(e); }
  document.documentElement.classList.add('ready');
  document.documentElement.classList.remove('booting');
  window.addEventListener('hashchange', go);
  onChange(() => { if (['overview', 'home', 'ideas'].includes(route.page) && !document.activeElement?.closest('.main input,.main textarea')) render(); });
  helper.watch(on => { const h = $('#hdot'); h.classList.toggle('on', on); h.textContent = on ? 'on' : 'off'; });
  addEventListener('resize', () => { drawTools(); moveTape(false); });
  go();
})();

function go() {
  const h = (location.hash || '#/overview').slice(2).split('/').map(decodeURIComponent);
  route = { page: h[0] || 'overview', args: h.slice(1) };
  render();
}
async function render() {
  if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
  const railKey = route.page === 'v' ? 'home' : route.page === 'bank' ? 'ideas' : route.page === 'organize' ? 'broll' : route.page;
  $$('.rail a.ri').forEach(a => a.classList.toggle('on', a.dataset.r === railKey));
  const tool = !!$('#toolsList .ri.on'); if (tool && !wasTool) toolsOpen = true; wasTool = tool; toolsUp = false; drawTools();
  moveTape(true);
  navCounts();
  main.className = 'main';
  const fn = pages[route.page] || pages.home;
  const out = await fn(...route.args);
  if (typeof out === 'function') cleanup = out;
}
/* Sidebar: the makers sit together under Tools. On a computer the group folds open in place and stays the way you left it,
   on a phone it opens as a sheet above the bar. While it is closed, the Tools row is marked for the tool you're in */
const phone = () => matchMedia('(max-width:820px)').matches;
let toolsOpen = localStorage.getItem('studio_tools') === '1', toolsUp = false, wasTool = false;
function drawTools() {
  const b = $('#toolsBtn'), on = phone() ? toolsUp : toolsOpen;
  $('#toolsList').classList.toggle('open', on); b.setAttribute('aria-expanded', on); b.classList.toggle('on', !!$('#toolsList .ri.on') && (phone() || !toolsOpen));
}
$('#toolsBtn').onclick = () => { if (phone()) toolsUp = !toolsUp; else { toolsOpen = !toolsOpen; localStorage.setItem('studio_tools', toolsOpen ? '1' : '0'); } drawTools(); moveTape(true); };
document.addEventListener('pointerdown', e => { if (toolsUp && !e.target.closest('#toolsList,#toolsBtn')) { toolsUp = false; drawTools(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && toolsUp) { toolsUp = false; drawTools(); $('#toolsBtn').focus(); } });
/* A strip of washi tape slides to the page you're on */
const TAPES = { overview: '#FFF3C4', home: '#C4DAFF', ideas: '#FFF3C4', edit: '#FFDDDD', broll: '#C4DAFF', thumbs: '#FFF3C4', carousel: '#FFDDDD', food: '#FFF3C4', cartoon: '#C4DAFF', assets: '#FFDDDD', brand: '#C4DAFF', accounts: '#FFF3C4', settings: '#FFF3C4' };
let tapeReady = false;
function moveTape(animate) {
  const tape = $('#tape'), on = $('#toolsBtn.on') || $('.rail a.ri.on');
  if (!tape) return;
  const inList = on && tape.parentElement.contains(on);
  tape.classList.toggle('gone', !inList);
  if (!inList) return;
  const small = phone(), x = small ? on.offsetLeft + on.offsetWidth / 2 : 0, y = small ? 0 : on.offsetTop;
  if (small && animate) { const nv = on.parentElement; const l = on.offsetLeft - nv.scrollLeft; if (l < 0 || l + on.offsetWidth > nv.clientWidth) nv.scrollTo({ left: on.offsetLeft - (nv.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' }); }
  tape.style.setProperty('--tc', TAPES[($('.rail a.ri.on') || on).dataset.r] || '#C4DAFF');
  if (!animate || !tapeReady || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    tape.classList.add('still'); tape.style.transform = `translate(${x}px,${y}px)`; void tape.offsetWidth; tape.classList.remove('still');
    tapeReady = true; return;
  }
  if (tape.style.transform === `translate(${x}px, ${y}px)`) return;
  tape.style.transform = `translate(${x}px,${y}px)`;
  tape.classList.remove('stick'); void tape.offsetWidth; tape.classList.add('stick');
}
async function navCounts() {
  const set = (k, n) => { const el = document.querySelector(`[data-c=${k}]`); if (el) el.textContent = n ? n : ''; };
  set('home', S.projects.filter(p => !isPosted(p)).length);
  set('ideas', (S.ideas || []).length);
  set('carousel', (S.studio.carousels || []).length);
  set('cartoon', (S.studio.cartoons || []).length);
  set('accounts', (S.studio.accounts || []).length);
  try { set('broll', (await mediaList()).filter(m => !m.asset).length); } catch (e) {}
}

export const nav = h => { if (location.hash === h) render(); else location.hash = h; };

/* ================= helpers ================= */
const PLAT_OPTS = [['instagram & tiktok', 'TikTok + Reels'], ['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['youtube', 'YouTube']];
function coverHTML(p, w = 44, h = 78) {
  const fills = ['#C4DAFF', '#FFF3C4', '#FFDDDD', '#2E3440', '#C4DAFF', '#FFF3C4'];
  const f = fills[[...(p.id || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % fills.length];
  const short = (p.title || '').replace(/^EP\s*\d+\s*·\s*/i, '').split(' ').slice(0, 3).join(' ');
  return `<div class="cover${f === '#2E3440' ? ' dk' : ''}" style="width:${w}px;height:${h}px;--g:${f}">${p.cover ? `<img src="${esc(p.cover)}" alt="">` : `<div class="ct">${esc(short)}</div>`}<span class="pf"><i class="${platIcon(p.platform)}"></i></span></div>`;
}
function subline(p) {
  const bits = [];
  const st = stageOf(p);
  if (p.scheduledDate) bits.push(fmtDate(p.scheduledDate, true));
  else bits.push((PLAT_OPTS.find(o => o[0] === p.platform) || [0, cap(p.platform || '')])[1]);
  if (st === 'shoot' && (p.shots || []).length) bits.push(`${p.shots.filter(s => s.done).length}/${p.shots.length} shots`);
  return bits.filter(Boolean).join(' · ');
}
function head(title, sub, acts = '', serif = false) {
  return `<div class="head"><div><h1${serif ? ' class="serif"' : ''}>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="acts">${acts}</div></div>`;
}
const findP = id => S.projects.find(p => p.id === id);

/* ================= OVERVIEW ================= */
pages.overview = () => overviewPage(main, { frameHTML, TOPICS, search: searchBox });

/* ================= HOME: pipeline board ================= */
let homeFocus = localStorage.getItem('studio_focus') || '';
pages.home = () => {
  const by = Object.fromEntries(STAGES.map(s => [s.id, []]));
  const posted = [];
  S.projects.forEach(p => { const st = stageOf(p); (st === 'posted' ? posted : (by[st] || by.ideate)).push(p); });
  Object.values(by).forEach(a => a.sort((x, y) => (x.scheduledDate || '9') .localeCompare(y.scheduledDate || '9') || (y.updatedAt || 0) - (x.updatedAt || 0)));
  const active = S.projects.length - posted.length;
  const nextUp = S.projects.filter(p => p.scheduledDate && !isPosted(p)).sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))[0];
  const phoneStage = homeFocus || 'ideate';
  const month = new Date().toLocaleString('en-GB', { month: 'long' }).toLowerCase();
  main.innerHTML = `<div class="head home-h"><div><h1>The storyboard<span class="hand">${month}</span></h1><div class="sub">${active} video${active === 1 ? '' : 's'} on the board${nextUp ? ` · next post ${esc(fmtDate(nextUp.scheduledDate, true))}` : ''}</div></div>
    <div class="acts"><button class="btn" id="hSearch"><i class="fa-solid fa-magnifying-glass"></i>Search<kbd>/</kbd></button><button class="btn p" id="hNew"><i class="fa-solid fa-plus"></i>New video<kbd>N</kbd></button></div></div>` +
    `<div class="stages">${STAGES.map(s => `<button class="stg${s.id === phoneStage ? ' on' : ''}" data-stage="${s.id}">${s.label}<span class="n">${by[s.id].length}</span></button>`).join('')}</div>
    <div class="board">${STAGES.map((s, si) => `<div class="col${homeFocus && homeFocus !== s.id ? ' dim' : ''}${s.id === phoneStage ? ' show' : ''}" data-col="${s.id}" style="--tape:${COL_TAPE[si]}">
      <button class="ch${homeFocus === s.id ? ' on' : ''}" data-stage="${s.id}" title="Focus on ${s.label}"><b>${s.label}</b><span class="n">${by[s.id].length}</span></button>
      ${by[s.id].map(cardHTML).join('')}
      ${s.id === 'ideate' ? `<button class="col-add" data-add="ideate"><i class="fa-solid fa-plus"></i>Pin an idea</button>` : ''}
      ${s.id === 'publish' && posted.length ? `<button class="posted-link" id="hPosted"><i class="fa-solid fa-circle-check"></i>Posted · ${posted.length}</button>` : ''}
    </div>`).join('')}</div>
    <label class="qa" id="qa"><i class="fa-solid fa-plus"></i><input id="qaIn" placeholder="New video title, then Enter" autocomplete="off"><button class="btn ink sm" id="qaGo">Add</button></label>`;
  if (!S.projects.length) $('.board').insertAdjacentHTML('beforebegin', `<div class="card empty"><i class="fa-solid fa-clapperboard big"></i><b>No videos yet</b><span>Type a title in the bar below, or turn an idea into a video from Ideas.</span></div>`);

  main.onclick = e => {
    const st = e.target.closest('[data-stage]');
    if (st) { homeFocus = homeFocus === st.dataset.stage && innerWidth > 820 ? '' : st.dataset.stage; localStorage.setItem('studio_focus', homeFocus); render(); return; }
    if (e.target.closest('[data-add]')) { $('#qaIn').focus(); return; }
    if (e.target.closest('#hPosted')) { postedList(posted); return; }
  };
  $('#hNew').onclick = () => $('#qaIn').focus();
  $('#hSearch').onclick = searchBox;
  const add = () => { const t = $('#qaIn').value.trim(); if (!t) return $('#qaIn').focus(); const p = newProject({ title: t, stage: homeFocus || 'ideate' }); $('#qaIn').value = ''; toast(`Added to ${STAGES.find(s => s.id === stageOf(p)).label}`); render(); };
  $('#qaGo').onclick = e => { e.preventDefault(); add(); };
  $('#qaIn').onkeydown = e => { if (e.key === 'Enter') add(); if (e.key === 'Escape') e.target.blur(); };

  // drag cards between stages
  let dragId = null;
  $$('.vc').forEach(c => {
    c.addEventListener('dragstart', e => { dragId = c.dataset.id; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    c.addEventListener('dragend', () => c.classList.remove('dragging'));
  });
  $$('.col').forEach(col => {
    col.addEventListener('dragover', e => { if (!dragId) return; e.preventDefault(); col.classList.add('drop'); });
    col.addEventListener('dragleave', () => col.classList.remove('drop'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('drop'); const p = findP(dragId); dragId = null; if (!p) return; if (stageOf(p) !== col.dataset.col) { setStage(p, col.dataset.col); save(); render(); } });
  });
  const key = e => {
    if (e.target.closest('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); $('#qaIn').focus(); }
    if (e.key === '/') { e.preventDefault(); searchBox(); }
  };
  document.addEventListener('keydown', key);
  return () => { document.removeEventListener('keydown', key); main.onclick = null; };
};
const COL_TAPE = ['#C4DAFF', '#FFF3C4', '#FFDDDD', '#C4DAFF', '#FFF3C4'];
const TILT = [-.4, .5, -.2, .3, -.5, .2];
function frameHTML(p) {
  const fills = ['#C4DAFF', '#FFF3C4', '#FFDDDD', '#2E3440', '#C4DAFF', '#FFF3C4'];
  const f = fills[[...(p.id || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % fills.length];
  const ep = ((p.title || '').match(/^EP\s*(\d+)/i) || [])[1];
  const short = (p.title || 'Untitled').replace(/^EP\s*\d+\s*·\s*/i, '');
  return `<div class="frame">${p.cover ? `<img src="${esc(p.cover)}" alt="">` : `<div class="cov${f === '#2E3440' ? ' dk' : ''}" style="background:${f}">${ep ? `<span class="ep">ep. ${esc(ep.padStart(2, '0'))}</span>` : ''}<span class="tt">${esc(short)}</span></div>`}</div>`;
}
function cardHTML(p, i) {
  const pr = progressOf(p), st = stageOf(p);
  const due = p.scheduledDate && st === 'publish';
  const n = Math.round(pr * 5);
  const hook = (st === 'ideate' || st === 'script') && p.hook ? `<div class="hk">“${esc(p.hook)}”</div>` : '';
  return `<a class="vc" draggable="true" data-id="${p.id}" href="#/v/${p.id}" style="--tilt:${TILT[i % TILT.length]}deg">${st !== 'ideate' || p.cover ? frameHTML(p) : ''}<b>${esc(p.title || 'Untitled')}</b>${hook}
    <div class="m"><i class="${platIcon(p.platform)}"></i><span>${esc(subline(p))}</span>${due ? `<span class="sched" title="Scheduled"><span class="dot"></span></span>` : `<span class="dots" title="${Math.round(pr * 100)}% of this stage done">${[0, 1, 2, 3, 4].map(k => `<span${k < n ? ' class="d"' : ''}></span>`).join('')}</span>`}</div></a>`;
}
function postedList(list) {
  const s = modal({ title: `Posted · ${list.length}`, wide: true, body: `<div class="list card">${list.map(p => `<a class="li" href="#/v/${p.id}" style="text-decoration:none">${coverHTML(p, 32, 56)}<div class="grow"><b>${esc(p.title)}</b><span class="small muted">${Object.keys(p.posted || {}).filter(k => p.posted[k]).map(k => PLAT[k]?.label || k).join(', ') || 'Posted'}</span></div></a>`).join('')}</div>` });
  s.onclick = e => { if (e.target.closest('a')) s.close(); };
}
function searchBox() {
  const s = modal({ title: 'Search', body: `<input class="in" id="sq" placeholder="Videos, ideas, inspo" autocomplete="off"><div id="sr" class="list"></div>` });
  const run = () => {
    const q = $('#sq', s).value.trim().toLowerCase();
    const hit = t => (t || '').toLowerCase().includes(q);
    const rows = !q ? [] : [
      ...S.projects.filter(p => hit(p.title) || hit(p.script) || hit(p.caption)).map(p => `<a class="li" href="#/v/${p.id}"><i class="fa-solid fa-film muted"></i><div class="grow"><b>${esc(p.title)}</b><span class="small muted">${STAGES.find(x => x.id === stageOf(p))?.label || 'Posted'}</span></div></a>`),
      ...S.ideas.filter(i => hit(i.idea)).map(i => `<a class="li" href="#/ideas" data-idea="${i.id}"><i class="fa-solid fa-lightbulb muted"></i><div class="grow"><b>${esc(i.idea)}</b><span class="small muted">Idea</span></div></a>`),
      ...S.ideaBank.filter(b => hit(b.title) || hit(b.note) || hit(b.url)).map(b => `<a class="li" href="#/bank"><i class="${platIcon(b.platform)} muted"></i><div class="grow"><b>${esc(b.title || b.url)}</b><span class="small muted">Idea Bank</span></div></a>`),
    ].slice(0, 30);
    $('#sr', s).innerHTML = rows.join('') || (q ? '<p class="muted small" style="margin:8px 0">Nothing found</p>' : '');
  };
  $('#sq', s).oninput = run;
  s.onclick = e => { const l = e.target.closest('a'); if (!l) return; if (l.dataset.idea) { ideaSel = l.dataset.idea; ideaOpen = true; ideaTopic = 'all'; ideaQ = ''; if (route.page === 'ideas') setTimeout(render); } s.close(); };
}

/* ================= VIDEO WORKSPACE ================= */
pages.v = (id, tab) => {
  const p = findP(id);
  if (!p) { main.innerHTML = `<div class="card empty"><b>That video isn't here</b><a class="btn" href="#/home">Back to the storyboard</a></div>`; return; }
  const st = stageOf(p);
  tab = tab || (st === 'posted' ? 'publish' : st);
  const stIdx = STAGES.findIndex(s => s.id === st);
  main.innerHTML = `<div><a class="quiet" href="#/home"><i class="fa-solid fa-arrow-left"></i> Storyboard</a></div>
  <div class="card ws">
    <div class="wsh">${coverHTML(p)}<div style="flex:1;min-width:0"><input class="title" id="wTitle" value="${esc(p.title)}" placeholder="Video title" aria-label="Title">
      <div class="sub t2 small" id="wSub">${esc([PLAT_OPTS.find(o => o[0] === p.platform)?.[1], p.form, p.scheduledDate && 'posts ' + fmtDate(p.scheduledDate, true)].filter(Boolean).join(' · '))}</div></div>
      <div class="acts row" style="gap:8px">
        ${tab === 'edit' ? '' : `<a class="btn" href="#/edit/${p.id}"><i class="fa-solid fa-film"></i>Open in editor</a>`}
        ${st === 'posted' ? '' : `<button class="btn ink" id="wNext">${stIdx < STAGES.length - 1 ? `Move to ${STAGES[stIdx + 1].label}` : 'Mark posted'}<i class="fa-solid fa-arrow-right"></i></button>`}
        <button class="btn ghost icon" id="wMore" title="Delete video"><i class="fa-solid fa-trash"></i></button>
      </div></div>
    <nav class="steps">${STAGES.map((s, i) => `<a href="#/v/${p.id}/${s.id}" class="${tab === s.id ? 'on' : ''}${st === s.id ? ' cur' : ''}">${i < stIdx || st === 'posted' ? '<i class="fa-solid fa-check ck"></i>' : `<i class="fa-solid ${s.icon}"></i>`}${s.label}</a>`).join('')}</nav>
    <div class="wsb" id="wBody"></div>
  </div>`;
  $('#wTitle').oninput = e => { p.title = e.target.value; touch(p); save(); };
  $('#wMore').onclick = async () => { if (await confirmBox(`Delete "${p.title || 'this video'}"?`)) { S.projects = S.projects.filter(x => x !== p); save(); nav('#/home'); toast('Deleted'); } };
  const nb = $('#wNext'); if (nb) nb.onclick = () => {
    const next = stIdx < STAGES.length - 1 ? STAGES[stIdx + 1].id : 'posted';
    setStage(p, next); save(); toast(next === 'posted' ? 'Marked posted' : `Moved to ${STAGES.find(s => s.id === next).label}`);
    nav(`#/v/${p.id}/${next === 'posted' ? 'publish' : next}`);
  };
  (WS[tab] || WS.ideate)(p, $('#wBody'));
};

const checklist = (p, stage) => {
  const items = checksFor(stage);
  if (!items.length) return '';
  return `<div class="sec"><h4>Checklist</h4>${items.map(t => { const k = stage + ':' + t, on = !!(p.checks || {})[k];
    return `<label class="check${on ? ' done' : ''}"><input type="checkbox" data-ck="${esc(k)}" ${on ? 'checked' : ''}><span>${esc(t)}</span></label>`; }).join('')}
    <a class="quiet small" href="#/settings">Edit checklists</a></div>`;
};
function bindCommon(p, el) {
  el.addEventListener('change', e => {
    const ck = e.target.closest('[data-ck]');
    if (ck) { p.checks = p.checks || {}; p.checks[ck.dataset.ck] = ck.checked; ck.closest('.check').classList.toggle('done', ck.checked); touch(p); save(); }
  });
  el.addEventListener('input', e => {
    const f = e.target.closest('[data-f]'); if (!f) return;
    p[f.dataset.f] = f.value; touch(p); save();
    if (f.dataset.f === 'caption' || f.dataset.f === 'hashtags') updCount(p);
  });
}
const chipRow = (name, opts, cur) => `<div class="chips" data-chips="${name}">${opts.map(([v, l, ic]) => `<button type="button" class="chip${v === cur ? ' on' : ''}" data-v="${esc(v)}">${ic ? `<i class="${ic}"></i>` : ''}${esc(l)}</button>`).join('')}</div>`;
function bindChips(p, el, after) {
  el.addEventListener('click', e => {
    const c = e.target.closest('[data-chips] .chip'); if (!c) return;
    const row = c.parentElement; $$('.chip', row).forEach(x => x.classList.toggle('on', x === c));
    p[row.dataset.chips] = c.dataset.v; touch(p); save(); after && after();
  });
}

const WS = {
  ideate(p, el) {
    const inspo = (p.inspo || []).map(id => S.ideaBank.find(b => b.id === id)).filter(Boolean);
    el.innerHTML = `<div class="sec" style="gap:16px">
      <div class="field"><label>Hook (the first second)</label><input data-f="hook" value="${esc(p.hook || '')}" placeholder="e.g. what 06.30 actually looks like"></div>
      <div class="field"><label>Notes</label><textarea data-f="desc" placeholder="What is this video about, who is it for">${esc(p.desc || '')}</textarea></div>
      <div class="field"><label>Platform</label>${chipRow('platform', PLAT_OPTS.map(([v, l]) => [v, l, platIcon(v)]), p.platform)}</div>
      <div class="field"><label>Format</label>${chipRow('form', [['short video', 'Short video'], ['spin-off', 'Spin-off'], ['youtube video', 'YouTube video'], ['carousel', 'Carousel'], ['story', 'Story']], p.form)}</div>
      <div class="field"><label>Topic</label>${chipRow('topic', TOPICS.filter(t => t.id !== 'mine').map(t => [t.id, t.tab, 'fa-solid ' + t.icon]), topicOfVideo(p, TOPICS))}</div>
      <div class="sec"><div class="row" style="justify-content:space-between"><h4>Inspo from the Idea Bank</h4><button class="btn sm" id="pickInspo"><i class="fa-solid fa-bookmark"></i>Add inspo</button></div>
        ${inspo.length ? `<div class="list card">${inspo.map(b => `<div class="li"><i class="${platIcon(b.platform)} muted"></i><div class="grow"><b>${esc(b.title || b.url)}</b><span class="small muted">${esc(b.note || hostOf(b.url))}</span></div><a class="btn sm ghost icon" href="${esc(b.url)}" target="_blank" rel="noopener" title="Open"><i class="fa-solid fa-arrow-up-right-from-square"></i></a><button class="btn sm ghost icon" data-unpin="${b.id}" title="Remove"><i class="fa-solid fa-xmark"></i></button></div>`).join('')}</div>` : '<p class="small muted" style="margin:0">Pin reference videos here so they are one click away while you script and shoot.</p>'}
      </div></div>
      <div class="side"><div class="field"><label>Posting date</label><input type="datetime-local" data-f="scheduledDate" value="${esc(p.scheduledDate || '')}"></div></div>`;
    bindCommon(p, el); bindChips(p, el);
    $('#pickInspo').onclick = () => pickInspo(p);
    el.addEventListener('click', e => { const u = e.target.closest('[data-unpin]'); if (u) { p.inspo = (p.inspo || []).filter(x => x !== u.dataset.unpin); touch(p); save(); WS.ideate(p, el); } });
  },
  script(p, el) {
    el.innerHTML = `<div class="sec" style="gap:16px">
      <div class="field"><label>Script or voiceover</label><textarea data-f="script" id="scTxt" style="min-height:180px" placeholder="06.30 alarm, curtains open&#10;07.40 commute POV, macet as usual&#10;09.00 lock in">${esc(p.script || '')}</textarea>
      <span class="small muted">Lines that start with a time (06.30 or 0–1s) can become shots in one click.</span></div>
      <div class="sec"><div class="row" style="justify-content:space-between"><h4>Shot list</h4><div class="row" style="gap:6px"><button class="btn sm" id="fromScript"><i class="fa-solid fa-wand-magic-sparkles"></i>Make from script</button><button class="btn sm" id="addShot"><i class="fa-solid fa-plus"></i>Shot</button></div></div>
      <div id="shotT"></div></div></div>
      <div class="side">${checklist(p, 'script')}</div>`;
    bindCommon(p, el); drawShots(p, $('#shotT'), false);
    $('#addShot').onclick = () => { (p.shots = p.shots || []).push({ id: uid('s'), t: '', shot: '', cap: '', broll: false, done: false }); touch(p); save(); drawShots(p, $('#shotT'), false, true); };
    $('#fromScript').onclick = () => {
      const lines = (p.script || '').split('\n').map(l => l.trim()).filter(Boolean);
      const add = lines.map(l => { const m = l.match(/^(\d{1,2}[.:]\d{2}|\d+\s*[–-]\s*\d+s|\d+s)\s*[-–:·]?\s*(.*)$/); return m ? { t: m[1], rest: m[2] } : { t: '', rest: l }; })
        .map(({ t, rest }) => { const [shot, capx] = rest.split(/\s*[,|]\s*(.+)/); return { id: uid('s'), t, shot: shot || rest, cap: (capx || '').trim(), broll: false, done: false }; });
      if (!add.length) return toast('Write a few lines first');
      p.shots = [...(p.shots || []), ...add]; touch(p); save(); drawShots(p, $('#shotT'), false); toast(`${add.length} shots added`);
    };
  },
  shoot(p, el) {
    const sh = p.shots || [];
    el.innerHTML = `<div class="sec" style="gap:16px">
      <div class="row" style="justify-content:space-between"><h4>Shots · ${sh.filter(s => s.done).length}/${sh.length} done</h4><button class="btn sm" id="addShot"><i class="fa-solid fa-plus"></i>Shot</button></div>
      <div id="shotT"></div>
      <div class="field"><label>Shoot notes</label><textarea data-f="shootNotes" placeholder="Where, what to wear, what to bring">${esc(p.shootNotes || '')}</textarea></div></div>
      <div class="side">${checklist(p, 'shoot')}<div class="sec"><h4>Footage</h4><p class="small muted" style="margin:0">Drop your clips in the editor or the B-roll library. They stay on this computer.</p><a class="btn sm" href="#/edit/${p.id}"><i class="fa-solid fa-film"></i>Open in editor</a></div></div>`;
    bindCommon(p, el); drawShots(p, $('#shotT'), true);
    $('#addShot').onclick = () => { (p.shots = p.shots || []).push({ id: uid('s'), t: '', shot: '', cap: '', broll: false, done: false }); touch(p); save(); drawShots(p, $('#shotT'), true, true); };
  },
  edit(p, el) {
    el.innerHTML = `<div class="sec" style="gap:16px">
      <div class="card pad row" style="gap:16px;align-items:center"><i class="fa-solid fa-film" style="font-size:22px;color:var(--t3)"></i><div class="grow" style="flex:1"><b>Edit this video</b><div class="small t2">Timeline, trim and split, text, auto-captions, music, export to MP4</div></div><a class="btn p" href="#/edit/${p.id}"><i class="fa-solid fa-film"></i>Open in editor</a></div>
      <div class="card pad row" style="gap:16px;align-items:center"><i class="fa-solid fa-image" style="font-size:22px;color:var(--t3)"></i><div style="flex:1"><b>Cover</b><div class="small t2">${p.cover ? 'Cover saved' : 'Make a cover in your brand style'}</div></div>${p.cover ? coverHTML(p, 36, 64) : ''}<a class="btn" href="#/thumbs/${p.id}"><i class="fa-solid fa-image"></i>${p.cover ? 'Change cover' : 'Make cover'}</a></div>
      <div class="field"><label>Edit notes</label><textarea data-f="editNotes" placeholder="Music, pacing, what to cut">${esc(p.editNotes || '')}</textarea></div></div>
      <div class="side">${checklist(p, 'edit')}</div>`;
    bindCommon(p, el);
  },
  publish(p, el) {
    const posted = p.posted || {};
    const plats = ['tiktok', 'instagram', 'youtube'];
    el.innerHTML = `<div class="sec" style="gap:16px">
      <div class="field"><div class="row" style="justify-content:space-between"><label for="pCap">Caption</label><span class="count" id="capCount"></span></div><textarea id="pCap" data-f="caption" style="min-height:140px" placeholder="day in my life · ep. 02&#10;first week back in the office">${esc(p.caption || '')}</textarea></div>
      <div class="field"><label>Hashtags</label><input data-f="hashtags" value="${esc(p.hashtags || '')}" placeholder="#dayinmylife #jakarta #9to5"></div>
      <div class="row" style="gap:8px"><button class="btn" id="cpy"><i class="fa-regular fa-copy"></i>Copy caption + hashtags</button></div>
      <div class="sec"><h4>Where it goes</h4>${plats.map(k => `<div class="plat"><i class="pi ${PLAT[k].icon}"></i><b style="width:84px;font-weight:500">${PLAT[k].label}</b>
        <input class="in" data-link="${k}" value="${esc((p.links || {})[k] || '')}" placeholder="Link once posted">
        <label class="check" style="white-space:nowrap"><input type="checkbox" data-posted="${k}" ${posted[k] ? 'checked' : ''}><span>Posted</span></label></div>`).join('')}</div></div>
      <div class="side"><div class="field"><label>Posting date</label><input type="datetime-local" data-f="scheduledDate" value="${esc(p.scheduledDate || '')}"></div>
        <div class="sec"><h4>Cover</h4><div class="row">${coverHTML(p, 54, 96)}<a class="btn sm" href="#/thumbs/${p.id}">${p.cover ? 'Change' : 'Make cover'}</a></div></div>
        ${checklist(p, 'publish')}</div>`;
    bindCommon(p, el); updCount(p);
    $('#cpy').onclick = () => { const t = [p.caption, p.hashtags].filter(Boolean).join('\n\n'); navigator.clipboard.writeText(t).then(() => toast('Copied')).catch(() => toast('Copy failed')); };
    el.addEventListener('input', e => { const l = e.target.closest('[data-link]'); if (l) { p.links = { ...(p.links || {}), [l.dataset.link]: l.value.trim() }; touch(p); save(); } });
    el.addEventListener('change', e => {
      const c = e.target.closest('[data-posted]'); if (!c) return;
      p.posted = { ...(p.posted || {}), [c.dataset.posted]: c.checked }; touch(p);
      const wanted = p.platform === 'youtube' ? ['youtube'] : p.platform === 'tiktok' ? ['tiktok'] : p.platform === 'instagram' ? ['instagram'] : ['tiktok', 'instagram'];
      if (wanted.every(k => p.posted[k]) && stageOf(p) !== 'posted') { setStage(p, 'posted'); toast('All posted. Moved to Posted'); }
      save();
    });
  },
};
function updCount(p) {
  const el = $('#capCount'); if (!el) return;
  const n = [p.caption, p.hashtags].filter(Boolean).join('\n\n').length;
  const lim = p.platform === 'youtube' ? 5000 : p.platform === 'tiktok' ? 4000 : 2200;
  el.textContent = `${n} / ${lim}`; el.classList.toggle('over', n > lim);
}
function hostOf(u) { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return u || ''; } }
function drawShots(p, host, shootMode, focusLast) {
  const sh = p.shots || [];
  host.innerHTML = sh.length ? `<table class="shots"><thead><tr>${shootMode ? '<th></th>' : ''}<th>Time</th><th>Shot</th><th>Caption</th><th style="text-align:center">B-roll</th><th></th></tr></thead><tbody>
    ${sh.map(s => `<tr data-s="${s.id}">${shootMode ? `<td class="x"><input type="checkbox" data-k="done" ${s.done ? 'checked' : ''} aria-label="Shot done" style="accent-color:var(--ink);width:16px;height:16px"></td>` : ''}
      <td class="t"><input type="text" data-k="t" value="${esc(s.t)}" placeholder="06.30"></td><td><input type="text" data-k="shot" value="${esc(s.shot)}" placeholder="What's in frame"></td>
      <td><input type="text" data-k="cap" value="${esc(s.cap)}" placeholder="on-screen text"></td><td class="b"><input type="checkbox" data-k="broll" ${s.broll ? 'checked' : ''} aria-label="B-roll" style="accent-color:var(--ink)"></td>
      <td class="x"><button class="rm" data-rm title="Remove"><i class="fa-solid fa-xmark"></i></button></td></tr>`).join('')}</tbody></table>`
    : `<p class="small muted" style="margin:0">No shots yet.</p>`;
  host.oninput = host.onchange = e => {
    const tr = e.target.closest('tr[data-s]'); const k = e.target.dataset.k; if (!tr || !k) return;
    const s = sh.find(x => x.id === tr.dataset.s); s[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; touch(p); save();
  };
  host.onclick = e => { const b = e.target.closest('[data-rm]'); if (!b) return; const id = b.closest('tr').dataset.s; p.shots = sh.filter(x => x.id !== id); touch(p); save(); drawShots(p, host, shootMode); };
  if (focusLast) { const ins = $$('tr:last-child input[type=text]', host); if (ins[0]) ins[0].focus(); }
}
function pickInspo(p) {
  const s = modal({ title: 'Add inspo', wide: true, body: S.ideaBank.length ? `<input class="in" id="iq" placeholder="Search the Idea Bank"><div class="list card" id="il" style="max-height:52vh;overflow:auto"></div>` : `<p class="t2" style="margin:0">Your Idea Bank is empty. Save reference videos in Ideas → Idea Bank first.</p>` });
  if (!S.ideaBank.length) return;
  const draw = () => { const q = $('#iq', s).value.toLowerCase(); $('#il', s).innerHTML = S.ideaBank.filter(b => !q || (b.title + ' ' + b.note + ' ' + b.url).toLowerCase().includes(q)).map(b => `<button class="li" data-pick="${b.id}" style="border:0;border-bottom:1px solid var(--line);background:none;width:100%;text-align:left;cursor:pointer"><i class="${platIcon(b.platform)} muted"></i><div class="grow"><b>${esc(b.title || b.url)}</b><span class="small muted">${esc(b.note || hostOf(b.url))}</span></div>${(p.inspo || []).includes(b.id) ? '<i class="fa-solid fa-check" style="color:var(--ok)"></i>' : ''}</button>`).join(''); };
  draw(); $('#iq', s).oninput = draw;
  s.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; p.inspo = [...new Set([...(p.inspo || []), b.dataset.pick])]; touch(p); save(); s.close(); render(); });
}

/* ================= IDEAS + IDEA BANK ================= */
pages.ideas = topic => {
  if (TOPICS.some(t => t.id === topic)) { ideaTopic = topic; ideaOpen = false; localStorage.setItem('studio_topic', topic); route.args = []; history.replaceState(null, '', '#/ideas'); }   // came from a topic on the overview
  return ideasPage('ideas');
};
pages.bank = () => ideasPage('bank');
let ideaQ = '';
let ideaSel = localStorage.getItem('studio_idea') || '';
const platOf = s => /youtube/.test(s) ? 'youtube' : /tiktok/.test(s) && !/insta/.test(s) ? 'tiktok' : /insta/.test(s) && !/tiktok/.test(s) ? 'instagram' : 'instagram & tiktok';
const FORM_L = { 'short videos': 'Short video', 'carousel': 'Carousel', 'youtube video': 'YouTube video', 'story': 'Story' };
const formLabel = f => (f || '').split(',').map(x => x.trim()).filter(Boolean).map(x => FORM_L[x] || cap(x)).join(', ');
const platIcons = s => ['tiktok', 'instagram', 'youtube'].filter(k => (s || '').toLowerCase().includes(k)).map(k => `<i class="${platIcon(k)}" title="${PLAT[k]?.label || k}"></i>`).join('');
const agoShort = t => { if (!t) return ''; const d = (Date.now() - t) / 864e5; return d < 1 ? 'today' : d < 7 ? `${Math.floor(d)}d` : d < 60 ? `${Math.floor(d / 7)}w` : `${Math.floor(d / 30)}mo`; };
const ideaTime = i => i.created || +(String(i.id).match(/(\d{12,})/) || [])[1] || 0;
const BANK_FILL = ['linear-gradient(180deg,#f3d9c6,#e8b9a0)', 'linear-gradient(180deg,#cfd6e2,#8a96ab)', 'linear-gradient(180deg,#2E3440,#4a5466)', 'linear-gradient(180deg,#9aa6b6,#c7cfda)', 'linear-gradient(180deg,#e9e3da,#c9b8a0)'];
const bankFill = b => BANK_FILL[[...(b.id || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % BANK_FILL.length];
const bankFrame = b => `<div class="bf" style="background:${bankFill(b)}">${b.thumbnail ? `<img src="${esc(b.thumbnail)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span class="bp"><i class="${platIcon(b.platform)}"></i></span></div>`;

/* Notebook topics: short names on the tabs, full ones on the page */
const TOPICS = [
  { id: 'mine', tab: 'Mine', name: 'My ideas', icon: 'fa-pen', c: '#ECECEF' },
  { id: 'daily', tab: 'Daily', name: 'Day in my life', icon: 'fa-sun', c: '#C4DAFF' },
  { id: 'food', tab: 'Food', name: 'Food and cafes', icon: 'fa-mug-saucer', c: '#FFF3C4' },
  { id: 'style', tab: 'Style', name: 'Office fits and style', icon: 'fa-shirt', c: '#FFDDDD' },
  { id: 'trips', tab: 'Trips', name: 'Weekend escapes', icon: 'fa-plane', c: '#D5EBDC' },
  { id: 'more', tab: 'More', name: 'Books, music and creator life', icon: 'fa-star', c: '#E3D9F7' },
];
const topicOf = i => TOPICS.some(t => t.id === i.topic) ? i.topic : 'mine';
let ideaTopic = localStorage.getItem('studio_topic') || 'all';
let ideaOpen = false;   // the sticky note is showing

function ideasPage(tab) {
  const open = S.ideas.filter(i => !i.posted && !i.videoId);
  main.innerHTML = head('Ideas', tab === 'ideas' ? 'Write it down now, shape it later, then send it to the storyboard' : 'Videos you saved to learn from',
    `<div class="seg"><button class="${tab === 'ideas' ? 'on' : ''}" data-tab="ideas">Notebook<span class="n">${open.length}</span></button><button class="${tab === 'bank' ? 'on' : ''}" data-tab="bank">Idea bank<span class="n">${S.ideaBank.length}</span></button></div>` +
    (tab === 'ideas' ? `<button class="btn p" id="iNew"><i class="fa-solid fa-plus"></i>New idea<kbd>N</kbd></button>` : `<button class="btn p" id="bNew"><i class="fa-solid fa-plus"></i>Save a link<kbd>N</kbd></button>`)) +
    `<div id="iBody"></div>`;
  $$('[data-tab]').forEach(b => b.onclick = () => nav('#/' + b.dataset.tab));

  const line = i => {
    const v = i.videoId && findP(i.videoId), done = !!(v || i.posted);
    return `<div class="nl${done ? ' done' : ''}${i.id === ideaSel ? ' on' : ''}" data-sel="${i.id}" tabindex="0"><span class="ck"></span><span class="tx">${esc(i.idea)}</span>
      ${done ? `<span class="chip sm">${v ? 'On the storyboard' : 'Posted'}</span>` : `<span class="pi">${platIcons(i.platform)}</span>${i.form ? `<span class="chip sm">${esc(formLabel(i.form))}</span>` : ''}<button class="btn sm go" data-iv="${i.id}"><i class="fa-solid fa-film"></i>Make video</button>`}</div>`;
  };
  const detail = i => {
    if (!i) return '';
    const tp = TOPICS.find(t => t.id === topicOf(i));
    const v = i.videoId && findP(i.videoId);
    const inspo = (i.inspo || []).map(id => S.ideaBank.find(b => b.id === id)).filter(Boolean);
    const t = ideaTime(i);
    return `<div class="note" style="--c:${tp.c}" role="dialog" aria-label="Idea"><button class="cl" data-close title="Close (Esc)" aria-label="Close"><i class="fa-solid fa-xmark"></i></button><div class="idp"><div class="lab">${esc(i.sub || tp.name)}${t ? ` · added ${agoShort(t) === 'today' ? 'today' : agoShort(t) + ' ago'}` : ''}</div>
      <h2>${esc(i.idea)}</h2>
      <div class="chips">${['tiktok', 'instagram', 'youtube'].filter(k => (i.platform || '').includes(k)).map(k => `<span class="chip sm"><i class="${platIcon(k)}"></i>${PLAT[k]?.label || cap(k)}</span>`).join('')}${i.form ? `<span class="chip sm">${esc(formLabel(i.form))}</span>` : ''}${!i.platform && !i.form ? `<button class="chip sm" data-ie="${i.id}"><i class="fa-solid fa-plus"></i>Platform and format</button>` : ''}</div>
      <div class="sec"><div class="lab">Hook ideas</div><div class="hooks">${(i.hooks || []).map((h, k) => `<div class="hook"><span>“${esc(h)}”</span><button class="btn sm ghost icon" data-hx="${k}" title="Remove"><i class="fa-solid fa-xmark"></i></button></div>`).join('')}
        <input class="hook-in" id="hookIn" placeholder="Add a hook, then Enter" autocomplete="off"></div></div>
      <div class="sec"><div class="lab">Notes</div><textarea class="in" id="iNotes" placeholder="Where to film, what to show, how it ends">${esc(i.notes || '')}</textarea></div>
      <div class="sec"><div class="lab">From your idea bank</div><div class="ins">${inspo.map(b => `<div class="insp">${bankFrame(b)}<span>${esc(b.title || hostOf(b.url))}</span><button class="btn sm ghost icon" data-ux="${b.id}" title="Unlink"><i class="fa-solid fa-xmark"></i></button></div>`).join('')}
        <button class="ins-add" id="linkInspo"><i class="fa-solid fa-plus"></i>Link inspo</button></div></div>
      <div class="idbar">${v ? `<a class="btn p" href="#/v/${v.id}"><i class="fa-solid fa-film"></i>Open video</a>` : `<button class="btn p" data-iv="${i.id}"><i class="fa-solid fa-film"></i>Make video</button>`}<button class="btn" data-ie="${i.id}">Edit</button>
        <button class="btn ghost icon" data-id="${i.id}" title="Delete" style="margin-left:auto"><i class="fa-solid fa-trash"></i></button></div></div></div>`;
  };
  // ideas under one topic: enji's own first, then each heading from the ready-made list
  const grouped = list => {
    const subs = [...new Set(list.map(i => i.sub || ''))].sort((x, y) => !!x - !!y);
    return subs.map(s => (s && subs.length > 1 ? `<div class="nsub">${esc(s)}</div>` : '') + list.filter(i => (i.sub || '') === s).map(line).join('')).join('');
  };

  const draw = () => {
    const q = ideaQ.toLowerCase();
    if (tab === 'ideas') {
      const list = S.ideas.filter(i => !q || [i.idea, i.notes, ...(i.hooks || [])].join(' ').toLowerCase().includes(q));
      const live = i => !i.posted && !i.videoId, sorted = l => [...l.filter(live), ...l.filter(i => !live(i))];
      const inTopic = id => list.filter(i => topicOf(i) === id), tp = TOPICS.find(t => t.id === ideaTopic);
      const shown = tp ? inTopic(tp.id) : list, left = shown.filter(live).length;
      if (!S.ideas.find(i => i.id === ideaSel)) { ideaSel = ''; ideaOpen = false; }
      const tabBtn = (id, name, icon, c, title, n) => `<button role="tab" aria-selected="${id === (tp ? tp.id : 'all')}" class="tb${id === (tp ? tp.id : 'all') ? ' on' : ''}${id === 'all' ? ' al' : ''}" style="--c:${c}" data-tp="${id}" title="${esc(title)}, ${n} idea${n === 1 ? '' : 's'}"><i class="fa-solid ${icon}"></i><span>${name}</span><em>${n}</em></button>`;
      const body = tp ? grouped(sorted(shown)) : TOPICS.map(t => { const l = inTopic(t.id); return l.length ? `<button class="sep" data-tp="${t.id}" style="--c:${t.c}" title="Open this tab"><b><i class="fa-solid ${t.icon}"></i>${esc(t.name)}</b><u></u><span>${l.filter(live).length}</span></button>${grouped(sorted(l))}` : ''; }).join('');
      $('#iBody').innerHTML = `<div class="idw${ideaOpen ? ' has' : ''}"><div class="nb"><div class="nb-t"><b>${tp ? esc(tp.name) : 'All ideas'}</b><span>${left} idea${left === 1 ? '' : 's'}${tp && tp.id === 'mine' ? ', no pressure' : ', pick one tonight'}</span><label class="nb-q"><i class="fa-solid fa-magnifying-glass"></i><input id="iq" placeholder="Search" value="${esc(ideaQ)}"></label></div>
        <label class="nl add"><span class="ck"><i class="fa-solid fa-pen"></i></span><input id="nlIn" placeholder="next idea…" autocomplete="off"></label>
        ${body}
        ${!shown.length && q ? `<div class="nl pad"><span class="tx muted">Nothing here matches “${esc(ideaQ)}”</span></div>` : ''}
        <div class="nl pad"></div></div>
        <div class="tabs" role="tablist" aria-label="Topics">${tabBtn('all', 'All', 'fa-layer-group', '#2E3440', 'All ideas', S.ideas.filter(live).length)}${TOPICS.map(t => tabBtn(t.id, t.tab, t.icon, t.c, t.name, S.ideas.filter(i => topicOf(i) === t.id && live(i)).length)).join('')}</div>
        <div id="idp">${ideaOpen ? detail(cur()) : ''}</div></div>`;
      bindDetail();
    } else {
      const list = S.ideaBank.filter(b => !q || [b.title, b.note, b.url, b.category].join(' ').toLowerCase().includes(q));
      $('#iBody').innerHTML = `<div class="toolbar"><label class="search" style="margin-left:auto"><i class="fa-solid fa-magnifying-glass"></i><input id="iq" placeholder="Search" value="${esc(ideaQ)}"></label></div>` + (list.length ? `<div class="swipe">${list.map(b => `<div class="sw-it"><a href="${esc(b.url)}" target="_blank" rel="noopener" title="Open the original">${bankFrame(b)}</a>
        <b>${esc(b.title || hostOf(b.url))}</b><small>${esc(b.note || b.category || hostOf(b.url))}</small>
        <div class="ft"><button class="btn sm" data-bv="${b.id}" title="Start a video from this"><i class="fa-solid fa-film"></i>Video</button>${helper.on ? `<button class="btn sm ghost icon" data-bdl="${b.id}" title="Save to B-roll with the PC helper"><i class="fa-solid fa-download"></i></button>` : ''}<button class="btn sm ghost icon" data-be="${b.id}" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="btn sm ghost icon" data-bd="${b.id}" title="Remove"><i class="fa-solid fa-trash"></i></button></div></div>`).join('')}</div>`
        : `<div class="card empty"><i class="fa-solid fa-bookmark big"></i><b>Nothing saved yet</b><span>Save TikTok, Reels or YouTube links you want to learn from.</span></div>`);
    }
    const iq = $('#iq'); iq.oninput = e => { ideaQ = e.target.value; const pos = e.target.selectionStart; draw(); const n = $('#iq'); n.focus(); n.setSelectionRange(pos, pos); };
    const nl = $('#nlIn');
    if (nl) nl.onkeydown = e => {
      if (e.key === 'Escape') return e.target.blur();
      if (e.key !== 'Enter') return;
      const t = nl.value.trim(); if (!t) return;
      const it = { id: 'i_' + Date.now(), idea: t, platform: '', form: '', status: '', posted: false, created: Date.now() };
      if (ideaTopic !== 'all' && ideaTopic !== 'mine') it.topic = ideaTopic;
      S.ideas.unshift(it); save(); draw(); $('#nlIn').focus();
    };
  };
  const cur = () => S.ideas.find(i => i.id === ideaSel);
  function bindDetail() {
    const i = ideaOpen && cur(); if (!i) return;
    const hi = $('#hookIn'), no = $('#iNotes');
    hi.onkeydown = e => { if (e.key === 'Enter' && hi.value.trim()) { (i.hooks = i.hooks || []).push(hi.value.trim()); save(); redrawDetail(); $('#hookIn').focus(); } };
    let nt; no.oninput = () => { clearTimeout(nt); nt = setTimeout(() => { i.notes = no.value; save(); }, 400); };
    no.onblur = () => { clearTimeout(nt); if ((i.notes || '') !== no.value) { i.notes = no.value; save(); } };
  }
  const redrawDetail = () => { $('#idp').innerHTML = ideaOpen ? detail(cur()) : ''; $('.idw').classList.toggle('has', ideaOpen); bindDetail(); };
  const closeNote = () => { if (document.activeElement?.closest('.note')) document.activeElement.blur(); const id = ideaSel; ideaOpen = false; ideaSel = ''; $$('.nl.on').forEach(n => n.classList.remove('on')); redrawDetail(); $(`.nl[data-sel="${id}"]`)?.focus({ preventScroll: true }); };
  const select = id => { ideaSel = id; localStorage.setItem('studio_idea', id); $$('.nl[data-sel]').forEach(n => n.classList.toggle('on', n.dataset.sel === id)); const was = ideaOpen; ideaOpen = true; redrawDetail(); if (!was) $('.note').classList.add('pop'); };
  const openTopic = id => { ideaTopic = id; localStorage.setItem('studio_topic', id); ideaOpen = false; ideaSel = ''; draw(); $(`.tabs [data-tp="${id}"]`).focus({ preventScroll: true }); if ($('.idw').getBoundingClientRect().top < 0) $('.idw').scrollIntoView({ block: 'start' }); };
  function pickInspoFor(i) {
    if (!S.ideaBank.length) return toast('Save a link to your idea bank first');
    const s = modal({ title: 'Link inspo', wide: true, body: `<div class="swipe sm">${S.ideaBank.map(b => `<button class="sw-it pick${(i.inspo || []).includes(b.id) ? ' on' : ''}" data-pk="${b.id}">${bankFrame(b)}<b>${esc(b.title || hostOf(b.url))}</b></button>`).join('')}</div>`, foot: `<button class="btn p" data-x>Done</button>` });
    s.onclick = e => { const b = e.target.closest('[data-pk]'); if (!b) return; const id = b.dataset.pk; i.inspo = i.inspo || []; i.inspo = i.inspo.includes(id) ? i.inspo.filter(x => x !== id) : [...i.inspo, id]; b.classList.toggle('on'); save(); redrawDetail(); };
  }
  draw();
  const nb = $('#iNew') || $('#bNew'); nb.onclick = () => tab === 'ideas' ? ($('#nlIn') ? $('#nlIn').focus() : ideaForm()) : bankForm();
  main.onclick = async e => {
    let b;
    if ((b = e.target.closest('[data-tp]'))) openTopic(b.dataset.tp);
    else if (e.target.closest('[data-close]')) closeNote();
    else if ((b = e.target.closest('[data-iv]'))) {
      const i = S.ideas.find(x => x.id === b.dataset.iv);
      const p = newProject({ title: i.idea, platform: platOf(i.platform || ''), ideaId: i.id, hook: (i.hooks || [])[0] || '', desc: i.notes || '', inspo: [...(i.inspo || [])] });
      i.videoId = p.id; i.status = 'ideating'; save(); nav('#/v/' + p.id);
    }
    else if ((b = e.target.closest('[data-ie]'))) ideaForm(S.ideas.find(x => x.id === b.dataset.ie));
    else if ((b = e.target.closest('[data-hx]'))) { const i = cur(); i.hooks.splice(+b.dataset.hx, 1); save(); redrawDetail(); }
    else if ((b = e.target.closest('[data-ux]'))) { const i = cur(); i.inspo = (i.inspo || []).filter(x => x !== b.dataset.ux); save(); redrawDetail(); }
    else if (e.target.closest('#linkInspo')) pickInspoFor(cur());
    else if ((b = e.target.closest('button[data-id]'))) { if (await confirmBox('Delete this idea?')) { S.ideas = S.ideas.filter(x => x.id !== b.dataset.id); ideaSel = ''; ideaOpen = false; save(); draw(); } }
    else if ((b = e.target.closest('[data-be]'))) bankForm(S.ideaBank.find(x => x.id === b.dataset.be));
    else if ((b = e.target.closest('[data-bd]'))) { if (await confirmBox('Remove this inspo?')) { S.ideaBank = S.ideaBank.filter(x => x.id !== b.dataset.bd); save(); draw(); } }
    else if ((b = e.target.closest('[data-bv]'))) { const x = S.ideaBank.find(y => y.id === b.dataset.bv); const p = newProject({ title: x.title || 'New video', inspo: [x.id] }); nav('#/v/' + p.id); }
    else if ((b = e.target.closest('[data-bdl]'))) { const x = S.ideaBank.find(y => y.id === b.dataset.bdl); const { importFromLink } = await import('./media.js'); importFromLink(x.url, { tags: ['inspo'], name: x.title }); }
    else if ((b = e.target.closest('.nl[data-sel]')) && !e.target.closest('button,input,a')) select(b.dataset.sel);
  };
  main.onkeydown = e => { const l = e.target.closest('.nl[data-sel]'); if (l && e.key === 'Enter' && e.target === l) select(l.dataset.sel); };
  const key = e => { if (e.key === 'Escape' && ideaOpen && tab === 'ideas' && !$('#modal').classList.contains('on')) return closeNote(); if (e.target.closest('input,textarea,select') || e.metaKey || e.ctrlKey) return; if (e.key === 'n' || e.key === 'N') { e.preventDefault(); nb.click(); } };
  document.addEventListener('keydown', key);
  return () => { document.removeEventListener('keydown', key); main.onclick = null; main.onkeydown = null; };
}
function ideaForm(it) {
  const i = it || { idea: '', platform: '', form: '', status: '', posted: false };
  const plats = [['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['youtube', 'YouTube']];
  const has = v => (i.platform || '').toLowerCase().includes(v);
  const s = modal({ title: it ? 'Edit idea' : 'New idea', body: `<div class="field"><label>Idea</label><input id="fi" value="${esc(i.idea)}" placeholder="What's the idea?"></div>
    <div class="field"><label>Topic</label><div class="chips" id="ft">${TOPICS.map(t => `<button type="button" class="chip${t.id === (it ? topicOf(it) : ideaTopic === 'all' ? 'mine' : ideaTopic) ? ' on' : ''}" data-v="${t.id}"><i class="fa-solid ${t.icon}"></i>${t.tab}</button>`).join('')}</div></div>
    <div class="field"><label>Platform</label><div class="chips" id="fp">${plats.map(([v, l]) => `<button type="button" class="chip${has(v) ? ' on' : ''}" data-v="${v}"><i class="${platIcon(v)}"></i>${l}</button>`).join('')}</div></div>
    <div class="field"><label>Format</label><div class="chips" id="ff">${[['short videos', 'Short video'], ['carousel', 'Carousel'], ['youtube video', 'YouTube video'], ['story', 'Story']].map(([v, l]) => `<button type="button" class="chip${(i.form || '').includes(v) ? ' on' : ''}" data-v="${v}">${l}</button>`).join('')}</div></div>`,
    foot: `<span class="small muted grow">Ctrl+Enter saves</span><button class="btn" data-x>Cancel</button><button class="btn p" id="fs">Save</button>` });
  s.addEventListener('click', e => { const c = e.target.closest('.chip'); if (c && c.closest('#ft')) $$('#ft .chip', s).forEach(x => x.classList.toggle('on', x === c)); else if (c) c.classList.toggle('on'); });
  const doSave = () => {
    const t = $('#fi', s).value.trim(); if (!t) return $('#fi', s).focus();
    const topic = $('#ft .chip.on', s).dataset.v;
    const data = { idea: t, topic, ...(it && topic !== topicOf(it) ? { sub: '' } : {}), platform: $$('#fp .chip.on', s).map(c => c.dataset.v).join(', '), form: $$('#ff .chip.on', s).map(c => c.dataset.v).join(', ') };
    if (it) Object.assign(it, data); else { const n = { id: 'i_' + Date.now(), status: '', posted: false, created: Date.now(), ...data }; S.ideas.unshift(n); ideaSel = n.id; localStorage.setItem('studio_idea', n.id); }
    save(); s.close(); render();
  };
  $('#fs', s).onclick = doSave; s.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') doSave(); if (e.key === 'Enter' && e.target.id === 'fi') doSave(); };
}
async function ytThumb(url) {
  const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m ? `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` : '';
}
function bankForm(it) {
  const b = it || { url: '', title: '', platform: '', note: '', thumbnail: '', contentType: 'video', category: '', postStatus: '' };
  const s = modal({ title: it ? 'Edit inspo' : 'Save inspo', body: `<div class="field"><label>Link</label><input id="bu" type="url" value="${esc(b.url)}" placeholder="https://www.tiktok.com/@…"></div>
    <div class="field"><label>Title</label><input id="bt" value="${esc(b.title)}" placeholder="What is it"></div>
    <div class="field"><label>What caught your eye</label><textarea id="bn" placeholder="Pacing, captions, the hook">${esc(b.note)}</textarea></div>
    <div class="field"><label>Thumbnail link <span class="muted">(optional, YouTube is automatic)</span></label><input id="bth" value="${esc(b.thumbnail && !b.thumbnail.startsWith('data:') ? b.thumbnail : '')}" placeholder="https://…jpg"></div>`,
    foot: `<button class="btn" data-x>Cancel</button><button class="btn p" id="bs">Save</button>` });
  $('#bs', s).onclick = async () => {
    const url = $('#bu', s).value.trim(); if (!url) return $('#bu', s).focus();
    const platform = /tiktok/.test(url) ? 'tiktok' : /instagram/.test(url) ? 'instagram' : /youtu/.test(url) ? 'youtube' : b.platform || '';
    let thumbnail = $('#bth', s).value.trim() || (b.thumbnail && b.thumbnail.startsWith('data:') ? b.thumbnail : '') || await ytThumb(url);
    const data = { url, title: $('#bt', s).value.trim(), note: $('#bn', s).value.trim(), platform, thumbnail };
    if (it) Object.assign(it, data); else S.ideaBank.unshift({ id: 'b_' + Date.now(), category: '', contentType: 'video', postStatus: '', ...data });
    save(); s.close(); render();
  };
}

/* ================= BRAND ================= */
pages.brand = () => {
  main.innerHTML = head('Brand', '@enjiafterfive · colours, fonts and caption rules', S.brand?.html ? `<label class="btn"><i class="fa-solid fa-file-import"></i>Replace guide<input type="file" id="brF" accept=".sql,.html,.htm,.txt" hidden></label>` : '') + `<div class="brand-host" id="brH"></div>`;
  const host = $('#brH');
  if (!S.brand || !S.brand.html) {
    host.innerHTML = `<div class="card pad" style="display:flex;flex-direction:column;gap:12px;align-items:flex-start"><b>No brand guide saved yet</b><p class="t2" style="margin:0">Import the brand guide file you already have (brand-guide.sql or .html). It's saved privately to your account.</p>
      <label class="btn p"><i class="fa-solid fa-file-import"></i>Import brand guide<input type="file" id="brF" accept=".sql,.html,.htm,.txt" hidden></label></div>`;
  } else {
    host.innerHTML = S.brand.html;
    const sw = $('#br-swatches', host);
    if (sw) sw.innerHTML = BRAND.colors.map(c => `<button type="button" data-hex="${c[1]}" title="Copy ${c[1]}"><div class="chip" style="background:${c[1]};${c[0] === 'Ink' ? 'color:#fff' : ''}">${c[2]}</div><div class="meta"><b>${esc(c[0])}</b>${c[1]}<br>${esc(c[3])}</div></button>`).join('');
    const fonts = $('#br-fonts', host), ft = $('#br-ftxt', host);
    // The fonts: big on a photo, small on white, and what each one is for. Licensed ones ask for their file when this device doesn't have them
    const df = () => { if (fonts) fonts.innerHTML = BRAND_FONTS.map((x, i) => { const gone = x.own && !FONT_EXTRA.includes(x.f), ff = `style="font-family:'${x.f}',var(--sans)"`;
      return `<div class="br-font${x.pick ? ' pick' : ''}${gone ? ' gone' : ''}">${gone ? `<div class="pv no"><span>Not on this device yet</span><button class="btn sm" data-addf><i class="fa-solid fa-plus"></i>Add the font file</button></div>` : `<div class="pv" ${ff}><span>${esc(ft?.value || 'day in my life')}</span><small>17.00 jam 5. bebas.</small></div><div class="ln" ${ff}>ep. 01 · jakarta 9–5</div>`}
        <div class="nfo"><b><span>${i + 1}. ${esc(x.f)}</span><span class="tag">${x.use}</span></b><p>${esc(x.note)}</p>${x.fit ? '<strong>Good fit for your palette</strong>' : ''}</div></div>`; }).join(''); };
    df(); if (ft) ft.oninput = df;
    import('./assets.js').then(async m => { await m.loadFonts(); df(); if (fonts) fonts.onclick = async e => { if (!e.target.closest('[data-addf]')) return; try { const { pickFiles } = await import('./media.js'); const n = await m.addFontFiles(await pickFiles('.ttf,.otf,.woff,.woff2')); df(); if (n.length) toast(`${n.join(', ')} added. It's in your font lists too`, 4000); } catch (er) { toast(er.message, 5000); } }; }).catch(e => console.warn('fonts', e));
    host.onclick = e => { const b = e.target.closest('[data-hex]'); if (b) navigator.clipboard.writeText(b.dataset.hex).then(() => toast('Copied ' + b.dataset.hex)); };
  }
  const f = $('#brF'); if (f) f.onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    let t = await file.text(); const m = t.match(/\$brand\$([\s\S]*?)\$brand\$/); if (m) t = m[1];
    t = t.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '');
    if (!/br-hero|br-swatches/.test(t)) return toast("That file doesn't look like the brand guide");
    S.brand = { html: t.trim() }; save(); toast('Brand guide saved'); render();
  };
};
export const BRAND = {
  colors: [['Periwinkle', '#C4DAFF', 'Main', 'Title cards, covers, profile photo'], ['Butter yellow', '#FFF3C4', 'Accent', 'Episode numbers, key captions'], ['Pastel pink', '#FFDDDD', 'Pop', 'Stickers and small highlights'], ['White', '#FFFFFF', 'Base', 'Captions on video'], ['Ink', '#2E3440', 'Text', 'Text on light backgrounds']],
};

/* ================= lazy pages ================= */
pages.edit = async (id) => { main.className = 'main full'; const m = await import('./editor.js'); return m.editorPage(main, id); };
pages.broll = async () => { const m = await import('./media.js'); return m.brollPage(main); };
pages.thumbs = async (id) => { const m = await import('./thumbs.js'); return m.thumbsPage(main, id); };
pages.carousel = async (id) => { const m = await import('./carousel.js'); return m.carouselPage(main, id); };
pages.cartoon = async (id) => { const m = await import('./cartoon.js'); return m.cartoonPage(main, id); };
pages.food = async () => { const m = await import('./foodpost.js'); return m.foodPage(main); };
pages.assets = async () => { const m = await import('./assets.js'); return m.assetsPage(main); };
pages.accounts = async () => { const m = await import('./accounts.js'); return m.accountsPage(main, render); };
pages.organize = async () => { const m = await import('./organize.js'); return m.organizePage(main); };

/* ================= SETTINGS / PC helper ================= */
pages.settings = async () => {
  const st = await helper.check();
  const t = st && st.tools || {};
  const row = (ok, name, what) => `<div class="tool-row"><span class="dot" style="--c:${ok ? 'var(--ok)' : '#c7c7cc'}"></span><b style="font-weight:500;width:110px">${name}</b><span class="t2 small" style="flex:1">${what}</span><span class="small ${ok ? '' : 'muted'}">${ok ? 'Ready' : st ? 'Not found' : 'Helper off'}</span></div>`;
  main.innerHTML = head('PC helper', st ? `Connected · version ${esc(st.version || '')}` : 'Not running. Studio works without it; the helper adds the heavy tools') +
  `<div class="grid2" style="align-items:start"><div class="card pad sec">
    <h4>What it adds</h4>
    ${row(t.ytdlp, 'yt-dlp', 'Save a video from a link into B-roll (your own posts and references)')}
    ${row(t.whisper, 'whisper.cpp', 'Fast, accurate auto-captions on your PC')}
    ${row(t.ffmpeg, 'FFmpeg', 'Convert iPhone HEVC and other files the browser can\'t open')}
    ${row(t.hyperframes, 'HyperFrames', 'Animated title cards rendered from HTML')}
    <div class="row" style="gap:8px;margin-top:6px"><button class="btn" id="hRe"><i class="fa-solid fa-rotate"></i>Check again</button>${st ? `<span class="small muted">Folder: <code>${esc(st.dir || '')}</code></span>` : ''}</div>
  </div>
  <div class="card pad sec"><h4>Set it up on Windows (once)</h4>
    <ol class="steps-list"><li>Download <a href="helper/studio-helper.zip" download>studio-helper.zip</a> and unzip it anywhere, for example Documents.</li>
    <li>Double-click <code>setup.bat</code>. It installs Node.js, FFmpeg and yt-dlp with winget, and downloads whisper.cpp with a speech model (about 500 MB).</li>
    <li>Double-click <code>start-studio-helper.bat</code> whenever you edit. Keep its window open.</li>
    <li>Come back here: the dot on Helper turns green. If your browser asks to let this site reach devices on your network, allow it.</li></ol>
    <p class="small muted" style="margin:0">The helper only listens on this computer (127.0.0.1) and only answers this Studio page.</p></div></div>
  <div class="card pad sec"><h4>Checklists</h4><p class="small t2" style="margin:0">One item per line. These show on every video's stage.</p>
    <div class="grid2">${['script', 'shoot', 'edit', 'publish'].map(k => `<div class="field"><label>${cap(k)}</label><textarea data-cl="${k}" style="min-height:120px">${esc(checksFor(k).join('\n'))}</textarea></div>`).join('')}</div>
    <div class="row"><button class="btn sm" id="clReset">Back to the defaults</button></div></div>
  <div class="card pad sec"><h4>Account</h4><div class="row"><span class="t2">${esc(user.email || '')}</span>${DEMO ? '<span class="pill">Demo data</span>' : '<button class="btn sm" id="so">Sign out</button>'}</div>
    <div id="stor" class="small muted"></div></div>`;
  $('#hRe').onclick = () => render();
  main.oninput = e => { const t = e.target.closest('[data-cl]'); if (!t) return; S.studio.checks = { ...(S.studio.checks || {}), [t.dataset.cl]: t.value.split('\n').map(x => x.trim()).filter(Boolean) }; save(); };
  $('#clReset').onclick = () => { S.studio.checks = {}; save(); render(); };
  const so = $('#so'); if (so) so.onclick = signOut;
  const { storageInfo } = await import('./db.js'); const e = await storageInfo();
  if (e && $('#stor')) $('#stor').textContent = `Media on this computer: ${(e.usage / 1e9).toFixed(2)} GB used of about ${(e.quota / 1e9).toFixed(0)} GB available to Studio`;
  return () => { main.oninput = null; };
};
