// Account data: the same private cs_data row the tracker uses (projects, ideas, ideaBank, brand),
// plus Studio's own settings under `studio`. Unknown keys are always kept when saving.
import { debounce, uid } from './ui.js';

const SB_URL = 'https://mjfsihoqcuwhgnchgsgz.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qZnNpaG9xY3V3aGduY2hnc2d6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU0MDE2ODMsImV4cCI6MjEwMDk3NzY4M30.ozsM0dWNB62u6QDqsByKioHmAu5dvH5-zfwM3Oisqfg';
// Home's account (Beres/Dompet project): since the move, Studio's data lives there in tracker_docs ('cs'),
// so the one Home sign-in opens Studio too. The tracker's old account is the fallback until that SQL is run.
const HOME_URL = 'https://fcbyowagogzdjdydpxlx.supabase.co';
const HOME_KEY = 'sb_publishable_Wb-2eFlOx1xKQnClmupiIQ_ksAaGSIy';
const CACHE = 'content_studio_cache';          // same local cache key as the tracker
const SYNC_CODE_KEY = 'sidegig_sync_code';

export const DEMO = /[?&]demo\b/.test(location.search);
export const S = { projects: [], ideas: [], ideaBank: [], brand: null, studio: {}, _extra: {} };
export const user = { name: '', email: '', pic: '' };
let sb = null, passHash = null, home = null, owner = null;
const listeners = new Set();
export const onChange = fn => listeners.add(fn);
const emit = () => listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } });

export const STAGES = [
  { id: 'ideate', label: 'Ideate', icon: 'fa-lightbulb', status: 'ideation' },
  { id: 'script', label: 'Script', icon: 'fa-pen-nib', status: 'ideation' },
  { id: 'shoot', label: 'Shoot', icon: 'fa-camera', status: 'filming' },
  { id: 'edit', label: 'Edit', icon: 'fa-scissors', status: 'editing' },
  { id: 'publish', label: 'Publish', icon: 'fa-paper-plane', status: 'schedule upload' },
];
export const DEFAULT_CHECKS = {
  script: ['Hook lands in the first second', 'Times written in 24-hour style (09.00)', 'End line: bubye, besok lagi ya'],
  shoot: ['Title card shot', 'No badge or work screen in shot', 'Enough b-roll for every caption'],
  edit: ['Captions every 2–4 seconds', 'Captions lowercase', 'Music level under the voice', 'Length 45–60s (spin-off 15–25s)'],
  publish: ['Cover picked', 'Caption and hashtags written', 'Posted on every platform', 'Links saved'],
};

/** The stage a project sits in. Older tracker projects only have `status`. */
export function stageOf(p) {
  if (p.stage) return p.stage;
  const s = (p.status || '').toLowerCase();
  if (s === 'filming') return 'shoot';
  if (s === 'editing') return 'edit';
  if (s === 'schedule upload') return 'publish';
  if (s === 'posted' || s === 'done' || s === 'published') return 'posted';
  return 'ideate';
}
export function setStage(p, stage) {
  p.stage = stage;
  p.status = stage === 'posted' ? 'posted' : (STAGES.find(s => s.id === stage) || {}).status || p.status;
  if (stage !== 'posted') delete p.postedAt; else if (!p.postedAt) p.postedAt = Date.now();
  touch(p);
}
export const isPosted = p => stageOf(p) === 'posted';
export function touch(p) { p.updatedAt = Date.now(); }
export function checksFor(stage) {
  const c = (S.studio.checks || {})[stage];
  return Array.isArray(c) ? c : DEFAULT_CHECKS[stage] || [];
}
/** Share of the current stage's checklist and shot list that is done (0–1) */
export function progressOf(p) {
  const st = stageOf(p); if (st === 'posted') return 1;
  const items = checksFor(st); const done = items.filter(t => (p.checks || {})[st + ':' + t]).length;
  let tot = items.length, d = done;
  if (st === 'shoot' && (p.shots || []).length) { tot += p.shots.length; d += p.shots.filter(s => s.done).length; }
  return tot ? d / tot : 0;
}
export function newProject(fields = {}) {
  const p = { id: 'p_' + Date.now(), title: '', platform: 'instagram & tiktok', form: 'short video', status: 'ideation', stage: 'ideate',
    scheduledDate: '', desc: '', hook: '', script: '', shots: [], checks: {}, caption: '', hashtags: '', links: {}, posted: {}, created: Date.now(), ...fields };
  touch(p); S.projects.unshift(p); save(); return p;
}

/* ---------------- auth ---------------- */
async function sha256(str) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
}
function client() {
  if (!sb && window.supabase) sb = window.supabase.createClient(SB_URL, SB_KEY);
  return sb;
}
const moved = () => { try { return localStorage.getItem('hub.trackerMoved') === '1'; } catch (e) { return false; } };
function homeClient() {
  if (!home && window.supabase) home = window.supabase.createClient(HOME_URL, HOME_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce', storageKey: window.EnjiSession.KEY } });
  return home;
}
function setUser(u) {
  const m = (u && u.user_metadata) || {};
  user.name = m.full_name || m.name || ((u && u.email) || '').split('@')[0];
  user.email = (u && u.email) || ''; user.pic = m.avatar_url || m.picture || '';
}
let loaded = false;   // true once the saved data really came from the account (not a copy kept for offline)
let src = 'old';   // 'home' = tracker_docs in Home's account, 'old' = the tracker's cs_data
/** Resolves with true when signed in (or demo), false when the sign-in card is needed. */
export async function boot() {
  if (DEMO) { loadDemo(); return true; }
  const h = homeClient(); if (!h) throw new Error('Could not reach the sign-in service');
  const { session: hs, saved } = await window.EnjiSession.get(h);
  if (saved) throw new Error('You’re still signed in, but the connection dropped. Reload in a moment.');
  if (hs) {
    try {
      const { data: o, error: oe } = await h.rpc('surat_owner'); owner = (!oe && o) || hs.user.id;
      const { data, error } = await h.from('tracker_docs').select('data').eq('id', 'cs').maybeSingle();
      if (error) throw error;
      if (data || moved()) {
        src = 'home'; setUser(hs.user);
        apply(data ? data.data : null); loaded = true; lastRemote = JSON.stringify(data ? data.data : null);
        window.addEventListener('focus', () => refresh());
        return true;
      }
    } catch (e) {
      console.warn('Home account not ready for Studio yet:', e.message || e);
      if (moved()) { src = 'home'; setUser(hs.user); try { apply(JSON.parse(localStorage.getItem(CACHE))); } catch (_) { apply(null); } return true; }
    }
  } else if (moved()) return false;   // sign in on Home, which sends you back here
  const c = client(); if (!c) throw new Error('Could not reach the sign-in service');
  const { data } = await c.auth.getSession();
  const session = data && data.session;
  if (!session) return false;
  const code = localStorage.getItem(SYNC_CODE_KEY) || '';
  passHash = code ? await sha256(code) : session.user.id;
  setUser(session.user);
  await load();
  window.addEventListener('focus', () => refresh());
  return true;
}
/** Sign in on Home (or, before the move, on the tracker): both send you straight back here. */
export async function signIn() {
  localStorage.setItem('return_to', location.href);
  const root = location.origin + location.pathname.replace(/studio\/.*$/, '');
  if (moved()) { location.href = root; return; }
  const c = client(); if (!c) throw new Error('Could not reach the sign-in service');
  const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: root, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
}
export async function signOut() { if (src === 'home' && home) await home.auth.signOut({ scope: 'local' }); else if (sb) await sb.auth.signOut({ scope: 'local' }); location.href = '../'; }

/* ---------------- data ---------------- */
function apply(d) {
  if (typeof d === 'string') try { d = JSON.parse(d); } catch (e) { d = {}; }
  d = d || {};
  const { projects, ideas, ideaBank, brand, studio, ...extra } = d;
  S.projects = Array.isArray(projects) ? projects : [];
  S.ideas = Array.isArray(ideas) ? ideas : [];
  S.ideaBank = Array.isArray(ideaBank) ? ideaBank : [];
  S.brand = brand || null;
  S.studio = studio && typeof studio === 'object' ? studio : {};
  S._extra = extra; // e.g. `imports` from the tracker: kept as is
}
function payload() {
  const p = { ...S._extra, projects: S.projects, ideas: S.ideas, ideaBank: S.ideaBank, studio: S.studio };
  if (S.brand) p.brand = S.brand;
  return p;
}
let lastRemote = '';
async function load() {
  let raw = null;
  try {
    const { data, error } = await sb.from('cs_data').select('data').eq('pass_hash', passHash).maybeSingle();
    if (error) throw error;
    raw = data ? data.data : null; loaded = true;
    lastRemote = JSON.stringify(raw);
  } catch (e) {
    console.error(e);
    try { raw = JSON.parse(localStorage.getItem(CACHE)); } catch (_) {}
  }
  apply(raw);
}
let dirty = false, saving = null;
const pushNow = async () => {
  if (DEMO) { localStorage.setItem('studio_demo', JSON.stringify(payload())); dirty = false; return; }
  const p = payload();
  try { localStorage.setItem(CACHE, JSON.stringify(p)); } catch (e) {}
  try {
    const { error } = src === 'home'
      ? await home.from('tracker_docs').upsert({ user_id: owner, id: 'cs', data: p, updated_at: new Date().toISOString() })
      : await sb.from('cs_data').upsert({ pass_hash: passHash, data: p, updated_at: new Date().toISOString() });
    if (error) throw error;
    lastRemote = JSON.stringify(p); dirty = false;
    document.documentElement.dataset.sync = 'ok';
  } catch (e) { console.error(e); document.documentElement.dataset.sync = 'off'; }
};
const pushSoon = debounce(() => { saving = pushNow().finally(() => saving = null); }, 700);
/** Puts the ready-made ideas in the notebook, once. Deleted ones stay deleted. Never on top of an offline copy,
 *  because saving that could overwrite newer work in the account. */
export async function addIdeaPack() {
  if (S.studio.ideaPack || !(loaded || DEMO)) return;
  const { PACK } = await import('./idea-pack.js');
  if (S.studio.ideaPack) return;
  const have = new Set(S.ideas.map(i => i.id)); let n = 0;
  for (const [topic, sub, list] of PACK) for (const idea of list) {
    const id = 'i_pack' + (++n);
    if (!have.has(id)) S.ideas.push({ id, idea, topic, sub, platform: '', form: '', status: '', posted: false });
  }
  S.studio.ideaPack = 1; save();
}
export function save() { dirty = true; pushSoon(); emit(); }
/** Pick up changes made on another device or in the tracker (only when nothing is waiting to save). */
async function refresh() {
  if (DEMO || dirty || saving || !(src === 'home' ? home : sb)) return;
  try {
    const { data } = src === 'home'
      ? await home.from('tracker_docs').select('data').eq('id', 'cs').maybeSingle()
      : await sb.from('cs_data').select('data').eq('pass_hash', passHash).maybeSingle();
    const raw = data ? data.data : null; const s = JSON.stringify(raw);
    if (raw && s !== lastRemote) { lastRemote = s; apply(raw); emit(); }
  } catch (e) {}
}
window.addEventListener('beforeunload', e => { if (dirty) { pushNow(); e.preventDefault(); } });

/* ---------------- demo data (previews and tests: ?demo) ---------------- */
function loadDemo() {
  try { const d = JSON.parse(localStorage.getItem('studio_demo')); if (d && /[?&]demo=keep/.test(location.search)) { apply(d); return; } } catch (e) {}
  user.name = 'Enji'; user.email = 'demo';
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T19:00`; };
  const P = (title, stage, extra = {}) => ({ id: uid('p'), title, stage, platform: 'instagram & tiktok', form: 'short video', status: '', desc: '', hook: '', script: '', shots: [], checks: {}, caption: '', hashtags: '', links: {}, posted: {}, created: Date.now(), updatedAt: Date.now(), ...extra });
  const shots = [['0–1s', 'Title card over the mirror', 'day in my life · ep. 02', true, true], ['06.30', 'Alarm, curtains open', 'bangun (barely)', true, true], ['07.40', 'Commute POV', 'macet as usual', true, false], ['09.00', 'Keyboard and coffee', 'lock in', false, false], ['17.00', 'Walking out, sky', 'jam 5. bebas.', true, false], ['19.30', 'Heading home', 'pulang', false, false]]
    .map(([t, shot, cap, broll, done]) => ({ id: uid('s'), t, shot, cap, broll, done }));
  apply({
    projects: [
      P('Morning routine in Jakarta', 'ideate', { hook: 'what 06.30 actually looks like' }),
      P('What I earn from AI side gigs', 'ideate', { platform: 'youtube', form: 'youtube video' }),
      P('Cafe ranking: Blok M after 5', 'ideate'),
      P('EP 04 · rainy Monday', 'script', { script: '06.30 alarm, rain on the window\n07.10 grab umbrella\n09.00 lock in', checks: { 'script:Hook lands in the first second': true } }),
      P('Office fit check x5', 'script', { form: 'spin-off' }),
      P('EP 03 · payday Friday', 'shoot', { shots: shots.slice(0, 4) }),
      P('EP 02 · first WFO week', 'edit', { shots, scheduledDate: day(1), checks: { 'edit:Captions lowercase': true, 'edit:Captions every 2–4 seconds': true } }),
      P('Desk setup 2026', 'edit', { platform: 'tiktok' }),
      P('EP 01 · jakarta 9–5', 'publish', { scheduledDate: day(2), caption: 'day in my life · ep. 01\njakarta 9–5, and everything after 5', hashtags: '#dayinmylife #jakarta #9to5' }),
      P('Intro: who is enji', 'posted', { posted: { tiktok: true, instagram: true } }),
    ],
    ideas: [
      { id: 'i_1', idea: 'Weekend escape: Bogor in one day', platform: 'tiktok, instagram', form: 'short videos', status: 'ideating', posted: false },
      { id: 'i_2', idea: 'What I pack in my work bag', platform: 'instagram', form: 'carousel', status: '', posted: false },
      { id: 'i_3', idea: 'Lunch spots near Sudirman under 50k', platform: 'tiktok', form: 'short videos', status: '', posted: false },
    ],
    ideaBank: [
      { id: 'b_1', url: 'https://www.tiktok.com/@creator/video/1', title: 'Soft morning vlog pacing', platform: 'tiktok', category: '', note: 'Love the 1-second title card', contentType: 'video', postStatus: '', thumbnail: '' },
      { id: 'b_2', url: 'https://www.instagram.com/reel/abc', title: 'Office outfit transitions', platform: 'instagram', category: '', note: '', contentType: 'video', postStatus: 'created', thumbnail: '' },
      { id: 'b_3', url: 'https://www.youtube.com/shorts/xyz', title: 'Captions in serif', platform: 'youtube', category: '', note: 'time + word captions', contentType: 'video', postStatus: '', thumbnail: '' },
    ],
    studio: { cartoonCfg: { niche: 'history stories for people with a 9 to 5', views: '', price: '', mode: 'project' }, cartoons: [
      { id: 'ct_demo', story: 'The Great Emu War (Australia, 1932). Soldiers with machine guns lose a war against birds.', length: '10', voice: 'subs', recs: [], created: Date.now(), updated: Date.now(), steps: {
        script: { done: true, title: 'Australia declared war on birds, and lost', text: 'November 1932. A soldier aims a machine gun at a bird. The bird runs. Twenty thousand emus have flattened the wheat in Western Australia, and the farmers want help. Major Meredith brings two guns and ten thousand bullets. The emus split up, sprint at fifty kilometres an hour and never stand still. The gun jams. A truck chases them and the gun falls off. After a month, the army goes home. The emus stay. One line in the report says it all: they could face machine guns like tanks.' },
        look: { done: true, palette: '#1B1B1B #F2E8D5 #C8553D #E0A458 #5B7553 #8FB8DE #F4C543 #FFFFFF' },
        shots: { done: false, n: '' }, video: {}, money: { rows: [] } } },
    ], carousels: [
      { id: 'car_demo', topic: '5 things I stopped buying after my first job', audience: 'first-jobbers in Jakarta', count: 7, style: 'refs', keyword: 'LIST', resource: 'my monthly budget sheet', look: 'paper', accent: '#FFF3C4', handle: '@enjiafterfive', created: Date.now(), updated: Date.now(), slides: [
        { title: 'I stopped buying these after my first job', hl: 'stopped', body: '' },
        { title: 'Coffee every single morning', body: 'Rp 45rb a day adds up to almost a million a month. Now I bring a tumbler and buy one on Fridays.', hl: '' },
        { title: 'Lunch delivery', body: 'Fees and the small order charge doubled the price. I pack lunch three days a week.', hl: '' },
        { title: 'Outfits for one photo', body: 'If I would not wear it five times, I leave it in the cart for a week.', hl: '' },
        { title: 'Ojek for short trips', body: 'Under 1 km, I walk. It is my only cardio on office days.', hl: '' },
        { title: 'Subscriptions I forgot', body: 'I check my statements on payday and cancel what I did not open this month.', hl: '' },
        { title: "Comment LIST and I'll send you my budget sheet", body: 'The exact one I use every payday', hl: '' },
      ] },
    ], accounts: [
      { id: 'a_1', platform: 'tiktok', handle: 'enjiafterfive', link: 'https://www.tiktok.com/@enjiafterfive', email: 'enji.creates@example.com', signin: 'google', purpose: 'Main', name: '', phone: '', notes: 'Business account. 2FA on the phone app.' },
      { id: 'a_2', platform: 'instagram', handle: 'enjiafterfive', link: 'https://www.instagram.com/enjiafterfive', email: 'enji.creates@example.com', signin: 'email', purpose: 'Main', name: '', phone: '', notes: '' },
      { id: 'a_3', platform: 'youtube', handle: 'enjiafterfive', link: '', email: 'enji.creates@example.com', signin: 'google', purpose: 'Main', name: '', phone: '', notes: 'Brand channel, owner is the Google account' },
      { id: 'a_4', platform: 'tiktok', handle: 'enji.tests', link: '', email: 'enji.backup@example.com', signin: 'phone', purpose: 'Backup', name: 'Test TikTok', phone: '+62 812 0000 0000', notes: 'Try sounds and drafts here first' },
      { id: 'a_5', platform: 'capcut', handle: '', link: '', email: 'enji.backup@example.com', signin: 'google', purpose: 'Tool', name: 'CapCut Pro', phone: '', notes: 'Yearly plan, renews in March' },
    ] },
  });
}
