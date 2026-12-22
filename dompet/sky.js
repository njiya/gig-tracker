/* The street at the top of Dompet (drawn by scene.js) follows the clock: dawn, morning, noon, afternoon, evening, night.
   Each look is a set of CSS variables on [data-phase="…"] (see malam.css). At a change the new sky
   fades in over a minute and a half. "dompet.sky" in localStorage can pin one look ("auto" follows the clock).
   Weather: every 20 minutes it asks Open-Meteo (free, no key) for the current weather in Jakarta Selatan and sets
   <html data-wx="clear|cloudy|fog|drizzle|rain|storm">, which adds clouds, haze, rain or lightning on top of the sky.
   "dompet.wx" = "off" turns it off; ?wx=rain previews a look. */
(function(){
'use strict';
const PHASES = ['dawn', 'morning', 'noon', 'afternoon', 'evening', 'night'];
const THEME = {dawn:'#5c4b86', morning:'#7fc0e8', noon:'#4aa3de', afternoon:'#8ec5dc', evening:'#5a3f86', night:'#0b1230'};
const byHour = h => h < 5 ? 'night' : h < 7 ? 'dawn' : h < 11 ? 'morning' : h < 14 ? 'noon' : h < 17 ? 'afternoon' : h < 19 ? 'evening' : 'night';
function pinned(){ try { return localStorage.getItem('dompet.sky') || 'auto'; } catch(e){ return 'auto'; } }
function pick(){
  const p = pinned(), q = (location.search.match(/[?&]sky=(\w+)/) || [])[1];
  if (q && PHASES.includes(q)) return q;
  if (PHASES.includes(p)) return p;
  if (p === 'day') return 'noon';
  return byHour(new Date().getHours());
}
let page = 'home', cur = null, size = '';
const $ = id => document.getElementById(id);
// Draws the street for the page and the time of day, and fades it in over the old one (ms).
function apply(phase, ms){
  const html = document.documentElement, box = $('street'); if (!box) return;
  const w = Math.round(box.clientWidth), h = Math.round(box.clientHeight), key = `${phase} ${page} ${w} ${h}`;
  if (!w || key === size) return;
  size = key; cur = phase;
  html.dataset.phase = phase; html.dataset.tone = 'dark';
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = THEME[phase];
  const old = [...box.children], l = document.createElement('div');
  l.className = 'skyl'; l.dataset.phase = phase;
  l.innerHTML = Scene.draw(page, w, h) + '<i class="haze"></i><i class="rain"></i><i class="rain far"></i><i class="flash"></i>';
  box.appendChild(l);
  if (!old.length || !ms) return old.forEach(o => o.remove());
  l.animate([{opacity:0}, {opacity:1}], {duration:ms, easing:'ease'}).finished.then(() => old.forEach(o => o.remove()), () => {});
}
function tick(){ apply(pick(), 90000); }
function boot(){
  document.documentElement.dataset.page = page; apply(pick(), 0);
  setInterval(tick, 60000);
  try { wxNow = JSON.parse(localStorage.getItem(WX_KEY) || 'null'); } catch(e){}
  wxApply(); setTimeout(() => document.documentElement.classList.add('wxlive'), 500); wxFetch(); setInterval(wxFetch, WX_EVERY);
  document.addEventListener('visibilitychange', () => { document.documentElement.classList.toggle('skypause', document.hidden); if (!document.hidden){ tick(); wxFetch(); } });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => apply(pick(), 0), 150); });
  // the menu gets a solid background once the page scrolls, and the street rests while it is out of view
  const onScroll = () => { $('topbar').classList.toggle('solid', scrollY > 24); }; addEventListener('scroll', onScroll, {passive:true}); onScroll();
  new IntersectionObserver(es => $('street').classList.toggle('rest', !es[0].isIntersecting)).observe($('street'));
}

/* ---------- weather (Jakarta Selatan) ---------- */
const WX_AT = {lat:-6.2615, lon:106.8106}, WX_KEY = 'dompet.wxnow', WX_EVERY = 20 * 60000;
const WX_LOOKS = ['clear', 'cloudy', 'fog', 'drizzle', 'rain', 'storm'];
const WX_NAMES = {clear:'Clear', cloudy:'Cloudy', fog:'Hazy', drizzle:'Drizzle', rain:'Rain', storm:'Thunderstorm'};
let wxNow = null;
function wxOn(){ try { return localStorage.getItem('dompet.wx') !== 'off'; } catch(e){ return true; } }
function wxLook(code, cloud){
  if (code >= 95) return 'storm';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (code >= 51 && code <= 57) return 'drizzle';
  if (code === 45 || code === 48) return 'fog';
  if (code === 3 || cloud >= 75) return 'cloudy';
  return 'clear';
}
function wxApply(){
  const q = (location.search.match(/[?&]wx=(\w+)/) || [])[1], html = document.documentElement;
  const look = q && WX_LOOKS.includes(q) ? q : wxOn() && wxNow ? wxNow.look : 'clear';
  if (html.dataset.wx !== look) html.dataset.wx = look;
}
async function wxFetch(){
  if (!wxOn()) return wxApply();
  try { const c = JSON.parse(localStorage.getItem(WX_KEY) || 'null'); if (c && Date.now() - c.at < WX_EVERY){ wxNow = c; return wxApply(); } } catch(e){}
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${WX_AT.lat}&longitude=${WX_AT.lon}&current=temperature_2m,weather_code,cloud_cover,precipitation&timezone=Asia%2FJakarta`);
    if (!r.ok) throw 0;
    const j = await r.json(), c = j.current || {};
    wxNow = {at:Date.now(), code:c.weather_code, cloud:c.cloud_cover, rain:c.precipitation, temp:c.temperature_2m, look:wxLook(c.weather_code | 0, c.cloud_cover | 0)};
    if (wxNow.look === 'clear' && wxNow.rain > 0.2) wxNow.look = 'rain';
    try { localStorage.setItem(WX_KEY, JSON.stringify(wxNow)); } catch(e){}
  } catch(e){ /* offline: keep the last look */ }
  wxApply(); document.dispatchEvent(new Event('skywx'));
}
window.Sky = {
  PHASES, pinned, now: () => cur,
  page(p){ if (p === page) return; page = p; document.documentElement.dataset.page = p; apply(pick(), 350); },
  set(v){ try { localStorage.setItem('dompet.sky', v); } catch(e){} apply(pick(), 350); },
  wx: () => wxOn() ? wxNow : null, wxOn, WX_NAMES,
  setWx(on){ try { localStorage.setItem('dompet.wx', on ? 'on' : 'off'); } catch(e){} if (on) wxFetch(); else wxApply(); }
};
if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
