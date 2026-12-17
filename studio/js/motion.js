// HyperFrames composition for an animated title card in the brand style.
// The PC helper renders it to a transparent WebM that goes on the Overlay track.
const e = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function hyperframesHTML({ big, small, look = 'rise', dur = 2.5, w = 1080, h = 1920 }) {
  const k = w / 1080;
  const letters = [...String(big || '')].map(ch => `<span class="ch">${ch === ' ' ? '&nbsp;' : e(ch)}</span>`).join('');
  const anim = {
    rise: `tl.from('.big', { y: ${60 * k}, opacity: 0, duration: .7, ease: 'power3.out' })
      .from('.small', { y: ${24 * k}, opacity: 0, duration: .5, ease: 'power2.out' }, .35)`,
    type: `tl.from('.big .ch', { opacity: 0, duration: .01, stagger: .055 })
      .from('.small', { opacity: 0, duration: .4 }, '>-0.1')`,
    pop: `tl.from('.card', { scale: .6, rotation: -6, opacity: 0, duration: .55, ease: 'back.out(2)' })
      .from('.small', { opacity: 0, y: ${16 * k}, duration: .4 }, .3)`,
  }[look] || '';
  return `<!doctype html>
<html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Homemade+Apple&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<style>
  html,body{margin:0;background:transparent}
  #root{position:relative;width:${w}px;height:${h}px;overflow:hidden}
  .card{position:absolute;left:0;right:0;top:${Math.round(h * .26)}px;text-align:center;${look === 'pop' ? `background:#C4DAFF;margin:0 ${Math.round(140 * k)}px;padding:${Math.round(40 * k)}px;border-radius:${Math.round(36 * k)}px;` : ''}}
  .big{font-family:'Instrument Serif',serif;font-size:${Math.round(150 * k)}px;line-height:.95;color:${look === 'pop' ? '#2E3440' : '#fff'};${look === 'pop' ? '' : 'text-shadow:0 4px 24px rgba(0,0,0,.35);'}}
  .small{font-family:'Homemade Apple',cursive;font-size:${Math.round(44 * k)}px;color:${look === 'pop' ? '#2E3440' : '#F6FFAD'};margin-top:${Math.round(36 * k)}px}
</style></head>
<body>
<div id="root" data-composition-id="root" data-start="0" data-duration="${dur}" data-width="${w}" data-height="${h}">
  <div class="clip card" data-start="0" data-duration="${dur}" data-track-index="0"><div class="big">${letters}</div><div class="small">${e(small)}</div></div>
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  ${anim};
  tl.to('.card', { opacity: 0, duration: .3 }, ${Math.max(0.6, dur - .3)});
  window.__timelines = window.__timelines || {};
  window.__timelines['root'] = tl;
</script>
</body></html>`;
}
