// Studio: Cartoon page. Follows the "History Cartoon Skill for Claude" guide:
// Claude (with the skill) writes the script, designs the characters, plans the shots and builds a
// 60-second vertical cartoon as an HTML artifact. Studio keeps each cartoon's steps, records the
// artifact's tab into Studio and sends the clip to the editor.
import { $, $$, esc, toast, confirmBox, download, slug, uid } from './ui.js';
import { S, save, newProject } from './store.js';
import { mediaList, mediaURL, mediaDel } from './db.js';
import { importFiles } from './media.js';

const list = () => (S.studio.cartoons || (S.studio.cartoons = []));
const cfg = () => (S.studio.cartoonCfg || (S.studio.cartoonCfg = { niche: '', views: '', price: '', mode: 'project' }));
const words = s => (String(s || '').trim().match(/\S+/g) || []).length;

export const TOPICS = [
  ['The Great Emu War', 'Australia, 1932', 'Soldiers with machine guns lose a war against birds.'],
  ['The Dancing Plague', 'Strasbourg, 1518', "A woman starts dancing in the street and can't stop. Then hundreds join her."],
  ['The Boston Molasses Flood', '1919', 'A giant tank bursts and a wave of syrup rolls through the city.'],
  ['The London Beer Flood', '1814', 'A brewery vat breaks and a river of beer floods a neighborhood.'],
  ['The Pig War', 'San Juan Island, 1859', 'One shot pig almost starts a war between the US and Britain.'],
  ['Emperor Norton', 'San Francisco, 1859', 'A broke businessman declares himself Emperor of the United States, and the city plays along.'],
  ["Mansa Musa's journey to Mecca", '1324', 'A king gives away so much gold on the road that its price falls in Cairo.'],
  ['The Mongol relay riders', 'Mongol Empire, 1200s', "How Genghis Khan's empire sent messages across a continent faster than anyone before."],
  ['Napoleon and the rabbits', 'legend', 'A rabbit hunt for the emperor goes badly wrong.'],
  ['Diogenes and Alexander the Great', 'legend', 'The most powerful man in the world offers a philosopher anything, and gets told to move out of the sun.'],
];

/** The skill from the guide, with the bracketed parts filled in where you've set them. */
export function skillText(c = cfg()) {
  const niche = c.niche || '[my niche]', views = c.views || '[numbers]', price = c.price || '[your price]';
  return `---
name: history-cartoon
description: Turns a story I pick into a 60-second vertical hand-drawn style history cartoon built in code, then finds sponsors for my page.
---

PART 1. ROLE
You are my animation director. Turn the story I pick into a 60-second vertical cartoon, 1080x1920, that looks like an old hand-drawn ink cartoon.
Draw every character, prop and background in code with SVG shapes. No image files, no stock images, no AI image generators. Invent new characters for every story. Historical figures from the past are fine. Never draw living people and never copy characters from existing cartoons or channels.

PART 2. QUESTIONS
In your first reply ask me these 4 questions at once and wait.
1: What story? I can give a real event, a legend or just a topic. If I give a topic, suggest 5 ideas, each with a one-line twist.
2: What length? 60 seconds by default, or a 10-second test scene.
3: Subtitles only, or will I record a voiceover from your script?
4: What page is it for: ${niche}?
Don't draw anything yet.

PART 3. SCRIPT
Step 1, script. Use web search to check names, dates and places, and list your sources. Open with one present-tense line that drops us into the strangest moment. Then: who we follow, what they want, what goes wrong, the twist. End on one short line.
Write 150 words for 60 seconds, short sentences with concrete actions. Give 3 title options, 8 words max. Stop and wait for my "yes".

PART 4. LOOK
Step 2, design sheet. Show it as an artifact: every character from the front and side, 3 backgrounds and one locked palette of 8 hex colors with 2 bright accents.
Style rules: thick black ink outline with uneven width, flat fill, sharp angular faces, long shadows, light paper grain from an SVG noise filter. Big simple shapes that read on a phone. Stop and wait for my "yes".

PART 5. SHOTS
Step 3, storyboard. Plan 18-22 shots of 2-4 seconds. For each shot give a number, the script line, the framing (wide, medium, close-up, extreme close-up on the eyes), one camera move (slow push-in, pan left, static) and one thing that moves.
Start on a close-up, never a wide shot. Show one still per shot in a numbered grid. Stop and wait for my "yes".

PART 6. VIDEO
Step 4, build it all as one HTML artifact with a 1080x1920 stage that scales to the screen. Animate at 12 frames per second so it feels hand-drawn. Subtitles: 2-4 words at a time, bold yellow #F4C543 with a black outline, in the lower third.
Add sound made only in code, no audio files: a soft drum hit on every cut. Add a Play button that hides all controls, counts down 3 seconds, plays the cartoon once and freezes on the last frame.

PART 7. MONEY
Step 5, once the video is done. Use search to find 10 brands that sponsor history or education pages on Instagram, TikTok and YouTube Shorts, with a link to one sponsored post for each.
Then write each brand a 4-line pitch: one line about their latest campaign, one about my page and its views: ${views}, my price ${price} for one 60-second story with their product in the last scene, and an offer to send a 10-second sample.
`;
}
export function startMessage(c) {
  const k = cfg();
  return [cfg().mode === 'chat' ? '' : 'start', `1: ${c.story || ''}`, `2: ${c.length === '10' ? 'a 10-second test scene' : '60 seconds'}`, `3: ${c.voice === 'vo' ? "I'll record a voiceover from your script" : 'subtitles only'}`, `4: ${k.niche || ''}`].filter(l => l && !/:\s*$/.test(l)).join('\n');
}

const STEPS = [
  { k: 'script', n: 'Script', claude: 'Checks names, dates and places with web search, lists sources, writes the script and 3 title options.',
    look: ['Opens with one present-tense line in the strangest moment', 'Who we follow, what they want, what goes wrong, the twist', 'Short sentences, ends on one short line', 'Sources are listed'], reply: [['yes', 'yes'], ['More titles', 'Give me 3 more title options, 8 words max']] },
  { k: 'look', n: 'Design sheet', claude: 'Draws every character from the front and side, 3 backgrounds and a locked palette of 8 colours.',
    look: ['Thick black ink outline with uneven width, flat fill', 'Sharp angular faces, long shadows, light paper grain', '8 hex colours with 2 bright accents', 'Big simple shapes that read on a phone'], reply: [['yes', 'yes'], ['Bolder shapes', 'Make the shapes bigger and simpler so they read on a phone']] },
  { k: 'shots', n: 'Storyboard', claude: 'Plans 18 to 22 shots of 2 to 4 seconds, with a numbered still for each.',
    look: ['Shot 1 is a close-up, never a wide shot', 'Each shot has one framing, one camera move and one thing that moves', 'Shots are 2 to 4 seconds'], reply: [['yes', 'yes']] },
  { k: 'video', n: 'Video', claude: 'Builds the whole cartoon as one HTML artifact: 12 fps, yellow subtitles, a drum hit on every cut and a Play button.',
    look: ['Play hides the controls, counts down 3 seconds and plays once', 'Subtitles are 2 to 4 words at a time in the lower third', 'It freezes on the last frame'], reply: [['Full 60 seconds', 'I like the style. Now make the full 60 seconds in the same style.'], ['Slower', 'Slow it down a little so every subtitle can be read']] },
  { k: 'money', n: 'Sponsors', claude: 'Finds 10 brands that sponsor history or education pages, with a sponsored post for each, and writes a 4-line pitch for each.',
    look: ['A link to a real sponsored post for each brand', 'Each pitch mentions their latest campaign', 'Your views and price are filled in'], reply: [['Find sponsors', "The video is done. Let's do step 5: find the sponsors and write the pitches."]] },
];
const STATUS = [['todo', 'To contact'], ['sent', 'Pitched'], ['reply', 'Replied'], ['deal', 'Deal']];
const stepOf = c => { const i = STEPS.findIndex(s => !(c.steps[s.k] || {}).done); return i < 0 ? STEPS.length : i; };

export async function cartoonPage(main, id) {
  if (id) { const c = list().find(x => x.id === id); if (c) return detail(main, c); }
  return overview(main);
}
function newCartoon(fields = {}) {
  const c = { id: uid('ct'), story: '', length: '10', voice: 'subs', steps: {}, recs: [], created: Date.now(), updated: Date.now(), ...fields };
  list().unshift(c); save(); return c;
}
const dots = c => `<span class="ct-dots" aria-label="${stepOf(c)} of ${STEPS.length} steps done">${STEPS.map((s, i) => `<i class="${(c.steps[s.k] || {}).done ? 'on' : i === stepOf(c) ? 'now' : ''}" title="${s.n}"></i>`).join('')}</span>`;
const palette = c => { const p = ((c.steps.look || {}).palette || '').match(/#[0-9a-f]{6}\b/gi) || []; return p.slice(0, 8); };

function overview(main) {
  const all = list(), k = cfg(), mode = k.mode || 'project';
  const filled = k.niche && k.views && k.price;
  main.innerHTML = `<div class="head"><div><h1>Cartoons<span class="hand">history, in ink</span></h1><div class="sub">Claude writes, draws and animates a 60-second story. Studio keeps the steps and records it into a video</div></div>
    <div class="acts"><button class="btn p" id="ctNew"><i class="fa-solid fa-plus"></i>New cartoon</button></div></div>
    <div class="car-w">
      <div class="car-main">
        ${all.length ? `<div class="ct-list">${all.map(c => { const pal = palette(c), st = stepOf(c); return `<a class="ct-c" href="#/cartoon/${c.id}">
            <div class="ct-pal">${pal.length ? pal.map(h => `<i style="background:${h}"></i>`).join('') : '<i></i><i></i><i></i>'}</div>
            <div class="ct-ci"><b>${esc((c.steps.script || {}).title || c.story || 'Untitled cartoon')}</b><small>${c.length === '10' ? '10-second test' : '60 seconds'} · ${st >= STEPS.length ? 'All done' : 'Next: ' + STEPS[st].n}${c.recs.length ? ` · ${c.recs.length} recording${c.recs.length > 1 ? 's' : ''}` : ''}</small></div>${dots(c)}</a>`; }).join('')}</div>`
          : `<div class="card car-empty"><b>Your first cartoon</b><p class="t2">Pick a story below, start with a 10-second test scene, and follow the five steps with Claude. When the cartoon plays, record it here and send it to the editor.</p><button class="btn p" id="ctNew2"><i class="fa-solid fa-plus"></i>New cartoon</button></div>`}
        <h3 class="car-h">Stories to start with</h3>
        <p class="small muted" style="margin:-4px 0 14px">Claude checks the facts in step 1. Stories marked legend are popular but doubted by historians, so say that in the video.</p>
        <div class="ct-topics">${TOPICS.map(([t, w, d], i) => `<button class="ct-t" data-tp="${i}"><span class="ct-tw${w === 'legend' ? ' lg' : ''}">${esc(w)}</span><b>${esc(t)}</b><small>${esc(d)}</small><span class="ct-go">Start <i class="fa-solid fa-arrow-right"></i></span></button>`).join('')}</div>
      </div>
      <aside class="car-side">
        <div class="card ct-setup">
          <h3>Set up Claude once</h3>
          <p class="small t2" style="margin:8px 0 0">Turn on web search in Claude and use the strongest model you have. A 20-shot cartoon is a long task.</p>
          <div class="field"><label>Your page</label><input data-cf="niche" value="${esc(k.niche)}" placeholder="history stories for people with a 9 to 5"></div>
          <div class="car-2"><div class="field"><label>Views</label><input data-cf="views" value="${esc(k.views)}" placeholder="20k a video"></div><div class="field"><label>Your price</label><input data-cf="price" value="${esc(k.price)}" placeholder="Rp 1.500.000"></div></div>
          <div class="field"><label>How you'll use it</label><div class="seg" id="ctMode">${[['project', 'Project'], ['chat', 'One chat'], ['skill', 'Skill file']].map(([v, l]) => `<button data-md="${v}" class="${mode === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
          <p class="small t2 ct-how" id="ctHow"></p>
          <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn p sm" id="ctCopy"><i class="fa-regular fa-copy"></i>Copy the skill</button><button class="btn sm" id="ctFile"><i class="fa-solid fa-file-arrow-down"></i>SKILL.md</button></div>
          ${filled ? '' : '<p class="small muted" style="margin:0">Fill in your page, views and price first, or Claude will see the [brackets].</p>'}
        </div>
        <div class="card ct-rec-g"><h3>Turning it into a video</h3>
          <p class="small t2" style="margin:8px 0 12px">Claude gives you a web page, not a video file. On a computer, use <b>Record the cartoon</b> on the cartoon's page in Studio. It records the Claude tab with its sound. On a phone, screen-record it:</p>
          <div class="seg" id="ctOs">${['Windows', 'iPhone', 'Android', 'Mac'].map((o, i) => `<button data-os="${o}" class="${i ? '' : 'on'}">${o}</button>`).join('')}</div>
          <ol class="car-steps" id="ctOsSteps"></ol>
        </div>
      </aside>
    </div>`;
  const HOW = { project: 'In Claude, make a Project called "History Cartoons", open its instructions and paste the skill. Then each new chat starts with "start".', chat: 'Paste the skill as the first message of a new chat. Claude replies with 4 questions.', skill: "Save SKILL.md and add it in Claude's skills settings (or Claude Code). Then ask for a history cartoon in any chat." };
  const OS = { Windows: ['Open the cartoon in your browser.', 'Press Win + Shift + R (Snipping Tool) and select the cartoon, or Win + Alt + R (Game Bar) for the whole window.', 'Press Play in the cartoon, stop when it ends and trim.'],
    iPhone: ['Open the cartoon link on your phone.', 'Open Control Center and tap Screen Recording.', 'Tap Play in the cartoon and wait until it ends.', 'Stop the recording. Trim the start and end in Photos.'],
    Android: ['Open the cartoon on your phone.', 'Swipe down and tap Screen record. Choose to record device audio.', 'Tap Play, wait until the end, stop and trim.'],
    Mac: ['Open the cartoon in your browser and make the window full screen.', 'Press Cmd + Shift + 5, choose Record Selected Portion and select only the cartoon.', "Click Record, then press Play. The Mac recorder doesn't capture browser sound, so add music later in the editor."] };
  const how = () => { $('#ctHow').textContent = HOW[cfg().mode || 'project']; };
  const os = o => { $('#ctOsSteps').innerHTML = OS[o].map(s => `<li>${esc(s)}</li>`).join(''); };
  how(); os('Windows');
  const start = f => { const c = newCartoon(f); location.hash = '#/cartoon/' + c.id; };
  $('#ctNew').onclick = () => start(); const n2 = $('#ctNew2'); if (n2) n2.onclick = () => start();
  main.oninput = e => { const t = e.target; if (t.dataset.cf) { cfg()[t.dataset.cf] = t.value.trim(); save(); } };
  main.onclick = async e => {
    let b;
    if ((b = e.target.closest('[data-md]'))) { cfg().mode = b.dataset.md; save(); $$('[data-md]').forEach(x => x.classList.toggle('on', x === b)); how(); }
    else if ((b = e.target.closest('[data-os]'))) { $$('[data-os]').forEach(x => x.classList.toggle('on', x === b)); os(b.dataset.os); }
    else if ((b = e.target.closest('[data-tp]'))) { const [t, w, d] = TOPICS[+b.dataset.tp]; start({ story: `${t} (${w}). ${d}` }); }
    else if (e.target.closest('#ctCopy')) { try { await navigator.clipboard.writeText(skillText()); toast('Skill copied'); } catch (_) { toast("Couldn't copy"); } }
    else if (e.target.closest('#ctFile')) download(new Blob([skillText()], { type: 'text/markdown' }), 'SKILL.md');
  };
  return () => { main.onclick = null; main.oninput = null; };
}

async function detail(main, c) {
  const touchC = () => { c.updated = Date.now(); save(); };
  const st = k => (c.steps[k] || (c.steps[k] = {}));
  let recMedia = (await mediaList()).filter(m => c.recs.includes(m.id));
  c.recs = c.recs.filter(id => recMedia.some(m => m.id === id));
  const canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !matchMedia('(pointer:coarse)').matches;
  const p = c.projectId && S.projects.find(x => x.id === c.projectId);
  const title = () => (c.steps.script || {}).title || c.story || 'New cartoon';

  main.innerHTML = `<div class="head"><div><a class="quiet" href="#/cartoon"><i class="fa-solid fa-arrow-left"></i> Cartoons</a><h1 id="ctT">${esc(title())}</h1><div class="sub" id="ctSub"></div></div>
    <div class="acts">${p ? `<a class="btn" href="#/v/${p.id}"><i class="fa-solid fa-table-columns"></i>On the storyboard</a>` : ''}<button class="btn ghost icon" id="ctDel" title="Delete cartoon" aria-label="Delete cartoon"><i class="fa-solid fa-trash"></i></button></div></div>
    <div class="car-ed">
      <div class="car-l">
        <section class="card car-box"><h3>The story</h3>
          <div class="field"><label>Story, legend or topic</label><textarea class="in" data-c="story" rows="3" placeholder="The Great Emu War (Australia, 1932)">${esc(c.story)}</textarea></div>
          <div class="field"><label>Length</label><div class="seg" data-g="length"><button data-v="10" class="${c.length === '10' ? 'on' : ''}">10-second test</button><button data-v="60" class="${c.length !== '10' ? 'on' : ''}">60 seconds</button></div></div>
          <div class="field"><label>Words</label><div class="seg" data-g="voice"><button data-v="subs" class="${c.voice !== 'vo' ? 'on' : ''}">Subtitles only</button><button data-v="vo" class="${c.voice === 'vo' ? 'on' : ''}">My voiceover</button></div></div>
          <pre class="car-msg" id="ctMsg"></pre>
          <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn p sm" id="ctStart"><i class="fa-regular fa-copy"></i>Copy first message</button><a class="btn sm" href="https://claude.ai/projects" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i>Open Claude</a></div>
          <p class="small muted" style="margin:0">Start with the 10-second test. If you like the style, ask for the full 60 seconds in the same chat.</p>
        </section>
      </div>
      <div class="ct-steps" id="ctSteps"></div>
    </div>`;

  const msg = () => { $('#ctMsg').textContent = startMessage(c); };
  const sub = () => { const n = stepOf(c); $('#ctSub').textContent = `${c.length === '10' ? '10-second test scene' : '60-second cartoon'} · ${n >= STEPS.length ? 'all 5 steps done' : `step ${n + 1} of 5: ${STEPS[n].n.toLowerCase()}`}`; };
  const recsHTML = () => recMedia.length ? recMedia.map(m => `<div class="ct-rec" data-mid="${m.id}"><video muted playsinline preload="metadata" data-v="${m.id}"></video><div class="grow"><b>${esc(m.name)}</b><small>${m.dur ? Math.round(m.dur) + 's' : ''}${m.w ? ` · ${m.w}×${m.h}` : ''}</small></div>
      <button class="btn sm p" data-ed="${m.id}"><i class="fa-solid fa-film"></i>Send to editor</button><button class="btn ghost icon sm" data-dl="${m.id}" aria-label="Download"><i class="fa-solid fa-download"></i></button><button class="btn ghost icon sm" data-rx="${m.id}" aria-label="Delete recording"><i class="fa-solid fa-trash"></i></button></div>`).join('') : '';
  const field = (s, d) => {
    const v = st(s.k);
    if (s.k === 'script') { const w = words(v.text), goal = c.length === '10' ? 25 : 150, tw = words(v.title);
      return `<div class="field"><label>Script <span class="muted" data-wc>${w ? `${w} words, aim for about ${goal}` : `paste it here, about ${goal} words`}</span></label><textarea class="in" data-s="script.text" rows="5" placeholder="Paste the script Claude wrote">${esc(v.text || '')}</textarea></div>
        <div class="field"><label>Title you picked <span class="muted" data-tw>${tw ? `${tw}/8 words` : ''}</span></label><input data-s="script.title" value="${esc(v.title || '')}" placeholder="Australia lost a war to birds"></div>`; }
    if (s.k === 'look') { const pal = palette(c);
      return `<div class="field"><label>Palette <span class="muted">paste Claude's 8 hex colours</span></label><input data-s="look.palette" value="${esc(v.palette || '')}" placeholder="#1B1B1B #F2E8D5 #C8553D …"></div><div class="ct-sw" data-pal>${pal.map(h => `<i style="background:${h}" title="${h}"></i>`).join('')}</div>`; }
    if (s.k === 'shots') return `<div class="field"><label>Shots planned</label><input type="number" min="1" max="40" data-s="shots.n" value="${esc(v.n || '')}" placeholder="20"></div>`;
    if (s.k === 'video') return `<div class="field"><label>Link to the cartoon <span class="muted">(published artifact, optional)</span></label><input data-s="video.link" value="${esc(v.link || '')}" placeholder="https://claude.ai/public/artifacts/…"></div>
      <div class="ct-recbar">${canRec ? `<button class="btn p" id="ctRec"><i class="fa-solid fa-circle"></i>Record the cartoon</button><span class="small muted">Pick the Claude tab, keep "Share tab audio" on, then press Play in the cartoon. Studio stops when you press Stop or close the share.</span>` : `<span class="small muted">On a phone, screen-record the cartoon (see the steps on the Cartoons page), then add the video to the editor.</span>`}</div>
      <div class="ct-recs" id="ctRecs">${recsHTML()}</div>`;
    if (s.k === 'money') { const rows = v.rows || [];
      return `<div class="ct-sp">${rows.map((r, i) => `<div class="ct-spr" data-r="${i}"><input class="in" data-sp="brand" value="${esc(r.brand || '')}" placeholder="Brand"><input class="in" data-sp="link" value="${esc(r.link || '')}" placeholder="Link to a sponsored post">
          <select class="in" data-sp="status">${STATUS.map(([k, l]) => `<option value="${k}"${r.status === k ? ' selected' : ''}>${l}</option>`).join('')}</select><button class="btn ghost icon sm" data-spx="${i}" aria-label="Remove"><i class="fa-solid fa-xmark"></i></button></div>`).join('')}
        <button class="btn sm" id="ctSpAdd"><i class="fa-solid fa-plus"></i>Add a brand</button></div>
        <div class="field"><label>Pitches</label><textarea class="in" data-s="money.notes" rows="4" placeholder="Paste Claude's pitches here">${esc(v.notes || '')}</textarea></div>`; }
    return '';
  };
  function steps() {
    const now = stepOf(c);
    $('#ctSteps').innerHTML = STEPS.map((s, i) => { const v = st(s.k); return `<section class="card ct-s${v.done ? ' done' : ''}${i === now ? ' now' : ''}" data-k="${s.k}">
      <div class="ct-sh"><span class="n">${i + 1}</span><div class="grow"><b>${s.n}</b><small>${esc(s.claude)}</small></div>
        <label class="ct-ok"><input type="checkbox" data-done="${s.k}"${v.done ? ' checked' : ''}><span>Done</span></label></div>
      <div class="ct-sb">
        <ul class="ct-look">${s.look.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
        ${field(s)}
        <div class="ct-rep"><span class="small muted">Reply to Claude</span>${s.reply.map(([l, t]) => `<button class="chip sm" data-rep="${esc(t)}"><i class="fa-regular fa-copy"></i>${esc(l)}</button>`).join('')}</div>
      </div></section>`; }).join('');
    $$('video[data-v]').forEach(async v => { v.src = await mediaURL(v.dataset.v); });
    sub();
  }
  msg(); steps();

  main.oninput = e => {
    const t = e.target;
    if (t.dataset.c) { c[t.dataset.c] = t.value; touchC(); msg(); if (!(c.steps.script || {}).title) $('#ctT').textContent = title(); return; }
    if (t.dataset.s) {
      const [k, f] = t.dataset.s.split('.'); st(k)[f] = t.value; touchC();
      if (k === 'script') { $('#ctT').textContent = title(); const sec = t.closest('.ct-s'); const w = words(st('script').text), goal = c.length === '10' ? 25 : 150, tw = words(st('script').title);
        $('[data-wc]', sec).textContent = w ? `${w} words, aim for about ${goal}` : `paste it here, about ${goal} words`; $('[data-tw]', sec).textContent = tw ? `${tw}/8 words` : ''; $('[data-tw]', sec).classList.toggle('bad', tw > 8); }
      if (k === 'look') $('[data-pal]').innerHTML = palette(c).map(h => `<i style="background:${h}" title="${h}"></i>`).join('');
      return;
    }
    const r = t.closest('.ct-spr'); if (r && t.dataset.sp) { st('money').rows[+r.dataset.r][t.dataset.sp] = t.value; touchC(); }
  };
  main.onchange = e => { const t = e.target; if (t.dataset.done) { st(t.dataset.done).done = t.checked; touchC(); steps(); } };
  main.onclick = async e => {
    let b;
    if ((b = e.target.closest('[data-g] [data-v]'))) { const g = b.parentElement.dataset.g; c[g] = b.dataset.v; $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b)); touchC(); msg(); sub(); }
    else if (e.target.closest('#ctStart')) { try { await navigator.clipboard.writeText(startMessage(c)); toast('First message copied'); } catch (_) { toast("Couldn't copy"); } }
    else if ((b = e.target.closest('[data-rep]'))) { try { await navigator.clipboard.writeText(b.dataset.rep); toast('Copied'); } catch (_) { toast("Couldn't copy"); } }
    else if (e.target.closest('#ctSpAdd')) { (st('money').rows || (st('money').rows = [])).push({ brand: '', link: '', status: 'todo' }); touchC(); steps(); $$('.ct-spr input[data-sp=brand]').pop().focus(); }
    else if ((b = e.target.closest('[data-spx]'))) { st('money').rows.splice(+b.dataset.spx, 1); touchC(); steps(); }
    else if (e.target.closest('#ctRec')) record();
    else if ((b = e.target.closest('[data-ed]'))) {
      let pr = c.projectId && S.projects.find(x => x.id === c.projectId);
      if (!pr) { pr = newProject({ title: title(), platform: 'instagram & tiktok', form: 'short video', stage: 'edit', script: st('script').text || '', hook: st('script').title || '', cartoonId: c.id }); c.projectId = pr.id; touchC(); }
      const { addToEdit } = await import('./editor.js'); await addToEdit(pr.id, b.dataset.ed); location.hash = '#/edit/' + pr.id;
    }
    else if ((b = e.target.closest('[data-dl]'))) { const m = recMedia.find(x => x.id === b.dataset.dl); const r = await fetch(await mediaURL(m.id)); download(await r.blob(), m.name); }
    else if ((b = e.target.closest('[data-rx]'))) { if (await confirmBox('Delete this recording?')) { await mediaDel(b.dataset.rx); c.recs = c.recs.filter(x => x !== b.dataset.rx); recMedia = recMedia.filter(x => x.id !== b.dataset.rx); touchC(); $('#ctRecs').innerHTML = recsHTML(); $$('video[data-v]').forEach(async v => { v.src = await mediaURL(v.dataset.v); }); } }
    else if (e.target.closest('#ctDel')) { if (await confirmBox(`Delete "${title()}"?`)) { S.studio.cartoons = list().filter(x => x !== c); save(); location.hash = '#/cartoon'; } }
  };

  let rec = null;
  async function record() {
    if (rec) return rec.stop();
    let stream;
    try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true, preferCurrentTab: false, selfBrowserSurface: 'exclude', systemAudio: 'include' }); }
    catch (er) { if (er && er.name !== 'NotAllowedError') toast(er.message || 'Recording did not start'); return; }
    const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 8e6 } : undefined), parts = [];
    mr.ondataavailable = ev => ev.data.size && parts.push(ev.data);
    const btn = $('#ctRec'); const t0 = Date.now(); let tick;
    const stop = () => { if (mr.state !== 'inactive') mr.stop(); stream.getTracks().forEach(t => t.stop()); };
    rec = { stop };
    stream.getVideoTracks()[0].addEventListener('ended', stop);
    mr.onstop = async () => {
      clearInterval(tick); rec = null; if (btn) { btn.classList.remove('rec'); btn.innerHTML = '<i class="fa-solid fa-circle"></i>Record the cartoon'; }
      if (!parts.length) return;
      const blob = new Blob(parts, { type: (type || 'video/webm').split(';')[0] });
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const added = await importFiles([new File([blob], `${slug(title())}-${new Date().toISOString().slice(11, 16).replace(':', '')}.${ext}`, { type: blob.type })], { tags: ['cartoon'], cartoon: c.id });
      if (!added.length) return toast("Couldn't save the recording");
      c.recs.push(added[0].id); st('video').recorded = true; touchC();
      recMedia = (await mediaList()).filter(m => c.recs.includes(m.id));
      $('#ctRecs').innerHTML = recsHTML(); $$('video[data-v]').forEach(async v => { v.src = await mediaURL(v.dataset.v); });
      toast('Recording saved');
    };
    mr.start(1000);
    if (btn) { btn.classList.add('rec'); tick = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); btn.innerHTML = `<i class="fa-solid fa-stop"></i>Stop · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 250); }
  }
  return () => { if (rec) rec.stop(); main.onclick = null; main.oninput = null; main.onchange = null; };
}
