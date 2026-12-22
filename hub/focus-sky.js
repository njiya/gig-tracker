/* Focus timer scenery. Working: the sun crosses the sky from dawn to sunset. Break: night, moon and stars.
   The slow part (sun, sky colour, ring) follows the timer once a second in paint(); the small movements are
   CSS animations, offset by the clock so a re-render doesn't make them jump. */
const FocusSky = {
  rnd(i){ const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); },
  mix(a, b, k){ return '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join(''); },
  DAY:[['#43356f', '#c9787c'], ['#4d5cc6', '#7f8fe4'], ['#54387f', '#dd7650']], NIGHT:['#131a3c', '#2f4f74'],
  // where the timer is: {night, p 0–1, on}
  now(){
    const f = Focus.cur(), j = S.ui.justDone;
    if (!f) return {night:false, p:j?.type === 'work' ? 1 : 0, on:false};
    const tot = f.min * 60, left = f.paused ? f.left : Math.max(0, (Date.parse(f.endsAt) - Date.now()) / 1000);
    return {night:f.type === 'break', p:Math.min(1, Math.max(0, 1 - left / tot)), on:!f.paused};
  },
  body(o, night, p){ // sun or moon
    const a = night ? Math.PI * (.82 - p * .64) : Math.PI * (1 - p);
    return [o.W / 2 + o.rx * Math.cos(a), o.hz - o.ry * Math.sin(a)];
  },
  colors(night, p){
    if (night) return this.NIGHT;
    const i = p < .5 ? 0 : 1, k = (p - i * .5) * 2, e = k * k * (3 - 2 * k), D = this.DAY;
    return [this.mix(D[i][0], D[i + 1][0], e), this.mix(D[i][1], D[i + 1][1], e)];
  },
  geo(full){
    if (!full) return {W:400, H:400, hz:262, rx:142, ry:182, k:1, box:[86, 40]};
    const W = innerWidth, H = innerHeight, k = Math.max(1, Math.min(W, H) / 430), t = Math.min(W * .28, 260);
    return {W, H, hz:H * .7, rx:W * .42, ry:H * .56, k, box:[t * 1.6, t * .55]};
  },
  svg(full){
    const {night, p, on} = this.now(), o = this.geo(full), {W, H, k} = o, R = this.rnd, T = Date.now() / 1000;
    const [x, y] = this.body(o, night, p), [c1, c2] = this.colors(night, p), an = (name, d, off = 0, more = '') => `style="animation:${name} ${d}s linear infinite;animation-delay:-${((T + off * d) % d).toFixed(2)}s;${more}"`;
    const cloud = (cy, s, op, d, off) => `<g ${an('fkDrift', d, off, `--w:${Math.round(W + 120 * k)}px`)}><g transform="translate(${-60 * k} ${cy}) scale(${s * k})" fill="#fff" fill-opacity="${op}"><path d="M-25 9a9 9 0 0 1-1-18h4a13 13 0 0 1 25-4 9.5 9.5 0 0 1 16 4h7a9 9 0 0 1 0 18z"/></g></g>`;
    let s = '';
    if (night){
      for (let i = 0, n = full ? 90 : 44; i < n; i++){
        const X = W * (.06 + .88 * R(i)), Y = o.hz * (.08 + .88 * R(i + 50)); if (Math.abs(X - W / 2) < o.box[0] + 10 && Math.abs(Y - H / 2) < o.box[1]) continue;
        s += `<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${((.9 + 1.5 * R(i + 90)) * Math.sqrt(k)).toFixed(2)}" fill="#fff" ${an('fkTwinkle', (2.5 + 4 * R(i + 7)).toFixed(1), R(i + 30))}/>`;
      }
      s += `<g transform="translate(${W * .72} ${H * .15})"><path d="M0 0l${46 * k} ${-19 * k}" stroke="#fff" stroke-width="${2.4 * Math.sqrt(k)}" stroke-linecap="round" ${an('fkShoot', 11, 0, `--dx:${-190 * k}px;--dy:${78 * k}px`)}/></g>`;
      s += `<g class="fkBody" transform="translate(${x} ${y})"><g transform="scale(${k})"><circle r="21" fill="#f5efd8"/><circle cx="-7" cy="-5" r="4.5" fill="#d9d1b4"/><circle cx="6" cy="6" r="3.4" fill="#d9d1b4"/></g></g>`;
      s += cloud(H * .37, .85, .12, 95, .3) + cloud(H * .61, 1.05, .14, 130, .75);
    } else {
      const rays = Array.from({length:12}, (_, i) => `<path d="M29 0H37" transform="rotate(${i * 30})"/>`).join('');
      s += `<g class="fkBody" transform="translate(${x} ${y})"><g transform="scale(${k})"><g stroke="#ffd58a" stroke-width="3.5" stroke-linecap="round" ${an('fkSpin', 48)}>${rays}</g><circle r="22" fill="#ffd58a"/></g></g>`;
      s += cloud(H * .295, .8, .34, 60, .2) + cloud(H * .62, .95, .26, 95, .7);
      s += `<g ${an('fkDrift', 34, .1, `--w:${Math.round(W + 160 * k)}px`)}>${[0, 1, 2].map(i => `<g transform="translate(${(-110 + i * 24) * k} ${H * .36 + i * 9 * k}) scale(${k})"><path d="M-9 -4Q-3 -3 0 0Q3 -3 9 -4" stroke="#fff" stroke-opacity=".75" stroke-width="2.2" fill="none" stroke-linecap="round" ${an('fkFlap', .8, i * .3)}/></g>`).join('')}</g>`;
    }
    const h = night ? ['#2b4668', '#1e3450', '#13233a'] : ['#6a55b8', '#4b3a8c', '#33275f'], id = full ? 'fkF' : 'fkS', L = 2 * Math.PI * 184;
    const scene = `<rect width="${W}" height="${H}" fill="url(#${id}g)"/>${s}<g transform="scale(${W / 400} ${H / 400})"><path d="M0 298Q90 236 165 280T300 262T400 290V400H0Z" fill="${h[0]}"/><path d="M0 332Q110 276 210 316T400 306V400H0Z" fill="${h[1]}"/><path d="M0 362Q140 316 240 346T400 338V400H0Z" fill="${h[2]}"/></g>`;
    return `<svg class="fsky ${on ? '' : 'still'}" data-night="${night ? 1 : ''}" data-full="${full ? 1 : ''}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="${c1}"/><stop offset=".85" stop-color="${c2}"/></linearGradient>${full ? '' : `<clipPath id="${id}c"><circle cx="200" cy="200" r="168"/></clipPath>`}</defs>
      ${full ? scene : `<g clip-path="url(#${id}c)">${scene}</g><circle cx="200" cy="200" r="184" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="6"/><circle class="fkRing" cx="200" cy="200" r="184" fill="none" stroke="${night ? '#a9e5cd' : 'var(--acc)'}" stroke-width="6" stroke-linecap="round" transform="rotate(-90 200 200)" stroke-dasharray="${this.dash(night, p, L)}"/>`}</svg>`;
  },
  dash(night, p, L){ const v = L * (night ? 1 - p : p); return v < 1 ? `0 ${L * 2}` : `${v.toFixed(1)} ${L}`; },
  paint(){
    const {night, p} = this.now();
    document.querySelectorAll('svg.fsky').forEach(el => {
      if (!!el.dataset.night !== night) return; // the type changed: the next render draws the other scene
      const o = this.geo(!!el.dataset.full), [x, y] = this.body(o, night, p), c = this.colors(night, p), st = el.querySelectorAll('stop');
      el.querySelector('.fkBody').setAttribute('transform', `translate(${x} ${y})`);
      st[0].setAttribute('stop-color', c[0]); st[1].setAttribute('stop-color', c[1]);
      el.querySelector('.fkRing')?.setAttribute('stroke-dasharray', this.dash(night, p, 2 * Math.PI * 184));
    });
  }
};
// full screen changes the window's shape: draw the scene again to fit
addEventListener('resize', () => { const el = document.querySelector('svg.fsky[data-full="1"]'); if (el) el.outerHTML = FocusSky.svg(true); });
