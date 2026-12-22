/* The moving Jakarta street at the top of every page: a skyline, the MRT, food stalls and one landmark per page.
   Colours are CSS variables (malam.css, "the six skies"), so one drawing works from dawn to night. */
(function(){
'use strict';
const rnd = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
// Every loop is offset by the clock, so trains and clouds carry on where they were when the page changes.
const an = (name, sec, at = 0, extra = '') => `style="animation:${name} ${sec}s linear infinite;animation-delay:-${((at * sec + performance.now() / 1000) % sec).toFixed(2)}s;${extra}"`;
const times = (n, f) => Array.from({length:n}, (_, i) => f(i)).join('');

/* ---------- landmarks, drawn around x = 0 with their feet at about y = 382 ---------- */
const MARK = {
  // Monas
  home: () => `<path d="M-15 382L-6 118h12l9 264z" fill="var(--mon)"/><path d="M-15 118h30l-5-12h-20z" fill="var(--mon)"/>
    <path d="M0 72c10 13 11 20 9 27a9 9 0 0 1-18 0c-1-7 4-11 9-27z" fill="#f5b93f" ${an('flame', 2.4, 0, 'transform-origin:0 106px')}/>`,
  // Kota Tua: the Fatahillah museum
  tx: () => `<rect x="-190" y="232" width="380" height="150" fill="var(--mon)"/><path d="M-204 234L-172 188H172L204 234z" fill="#b5533c"/><path d="M-52 234L0 184 52 234z" fill="var(--mon)"/>
    <path d="M-60 236L0 178 60 236l-9 0L0 188l-51 48z" fill="#8f3f2f"/><rect x="-17" y="146" width="34" height="32" fill="var(--mon)"/><path d="M-24 148Q-20 122 0 118 20 122 24 148z" fill="#8f3f2f"/>
    <path d="M0 118V98" stroke="var(--mon)" stroke-width="3"/><rect x="-6" y="154" width="12" height="16" rx="6" fill="var(--st2)"/>
    ${[-170, -136, -102, 72, 106, 140].map(x => `<rect x="${x}" y="250" width="20" height="30" rx="2" fill="var(--win)" stroke="#7a4a35" stroke-width="3"/>`).join('')}
    ${[-34, -8, 18].map(x => `<rect x="${x}" y="246" width="16" height="30" rx="8" fill="var(--win)"/>`).join('')}`,
  // Istiqlal
  bills: () => `<rect x="-170" y="262" width="330" height="120" fill="var(--mon)"/><path d="M-96 262a86 86 0 0 1 172 0z" fill="var(--mon)"/><path d="M-10 178V146" stroke="var(--mon)" stroke-width="4"/>
    <path d="M-4 134a9 9 0 1 1-10-6 8 8 0 0 0 10 6z" fill="#f5b93f"/><path d="M-76 262a66 70 0 0 1 132 0M-46 262a36 78 0 0 1 72 0" fill="none" stroke="var(--b2)" stroke-opacity=".28" stroke-width="2.5"/>
    ${times(12, i => `<rect x="${-160 + i * 27}" y="276" width="15" height="44" rx="7" fill="var(--win)" opacity=".85"/>`)}
    <path d="M196 382V150h22v232z" fill="var(--mon)"/><path d="M190 186h34M190 222h34M190 258h34" stroke="var(--mon)" stroke-width="7"/><path d="M196 150h22l-11-52z" fill="#f5b93f"/>`,
  // Bundaran HI: the welcome statue
  debts: () => `<path d="M-24 382L-13 192h7l3 190zM24 382L13 192h-7l-3 190z" fill="var(--mon)"/><rect x="-24" y="182" width="48" height="11" rx="2" fill="var(--mon)"/>
    <g fill="#c98a4b" stroke="#c98a4b" stroke-linecap="round"><circle cx="-9" cy="140" r="6"/><circle cx="10" cy="143" r="5.5"/><path d="M-9 148v18M10 150v16" stroke-width="10"/><path d="M-12 166v16M-6 166v16M7 166v16M13 166v16" stroke-width="5"/><path d="M-10 150L-22 126M10 152L24 130M-6 152L2 160" stroke-width="4.5"/></g>
    <path d="M22 128l3-6M26 131l7-3M24 124l0-6" stroke="#f08a7c" stroke-width="4" stroke-linecap="round"/>`,
  // Bianglala: the funfair wheel, turning slowly
  budget: () => { const colors = ['#e4573d', '#f5b93f', '#3f9a90'];
    return `<path d="M-80 382L0 216 80 382" fill="none" stroke="var(--mon)" stroke-width="9"/><g transform="translate(0 216)"><g ${an('spin', 60, 0, 'transform-origin:0 0')}>
      <circle r="104" fill="none" stroke="var(--mon)" stroke-width="5"/><circle r="84" fill="none" stroke="var(--mon)" stroke-width="2"/>
      ${times(12, i => `<path transform="rotate(${i * 30})" d="M0 0V-104" stroke="var(--mon)" stroke-width="2"/>`)}${times(24, i => `<circle transform="rotate(${i * 15})" cy="-94" r="3" fill="#f5b93f"/>`)}
      ${times(12, i => `<g transform="rotate(${i * 30}) translate(0 -104)"><g ${an('spin', 60, 0, 'transform-origin:0 0;animation-direction:reverse')}><g transform="rotate(${-i * 30})"><path d="M-11 4h22v11q0 7-11 7t-11-7z" fill="${colors[i % 3]}"/><path d="M-13 4a13 11 0 0 1 26 0z" fill="#f6ead2"/></g></g></g>`)}
      </g><circle r="13" fill="#e4573d"/><circle r="5" fill="#f6ead2"/></g>`; },
  // Ondel-ondel: the giant Betawi puppets, swaying in front of the street
  more: () => [[-80, '#d6453d', '#d8503f', 0], [80, '#2f7f86', '#f6ead2', .5]].map(([x, coat, face, at], him) => `<g transform="translate(${x} 34)"><g ${an('sway', 4, at, 'transform-origin:0 400px')}>
      ${times(13, i => `<g transform="translate(0 196) rotate(${-66 + i * 11})"><path d="M0 0V-62" stroke="var(--mon)" stroke-width="2.5"/><circle cy="-64" r="6" fill="${['#f5b93f', '#e4573d', '#5fb0a6', '#f0a7b5'][i % 4]}"/></g>`)}
      <path d="M-46 252Q-56 330-62 402H62Q56 330 46 252z" fill="${coat}"/><path d="M-46 252l70 74 12-10-62-64zM-60 372h120" stroke="#f5b93f" stroke-width="7" fill="#f5b93f"/>
      <path d="M-46 262q-26 40-20 78M46 262q26 40 20 78" stroke="${coat}" stroke-width="17" fill="none" stroke-linecap="round"/><ellipse cy="218" rx="37" ry="41" fill="${face}"/>
      <path d="M-37 206Q-32 170 0 170t37 36Q0 186-37 206z" fill="#1d1a2b"/><path d="M-30 188Q0 168 30 188l-4 9Q0 180-26 197z" fill="#f5b93f"/>
      <circle cx="-14" cy="214" r="7" fill="#fff"/><circle cx="14" cy="214" r="7" fill="#fff"/><circle cx="-14" cy="215" r="3.5" fill="#1d1a2b"/><circle cx="14" cy="215" r="3.5" fill="#1d1a2b"/><path d="M0 218v13" stroke="#1d1a2b" stroke-width="3"/>
      <path d="M-13 239Q0 ${him ? 248 : 251} 13 239Q0 244-13 239z" fill="#a22a26" stroke="#a22a26" stroke-width="3"/>${him ? '' : '<path d="M-17 236Q-8 228 0 235 8 228 17 236" stroke="#1d1a2b" stroke-width="5" fill="none"/>'}</g></g>`).join('')
};

/* ---------- the street ---------- */
const CLOUD = 'M-46 14a15 15 0 0 1 2-30h5a24 24 0 0 1 46-7 17 17 0 0 1 28 8h9a14.5 14.5 0 0 1 0 29z';
const cloud = (W, y, scale, sec, at) => `<g ${an('across', sec, at, `--w:${W + 300}px`)}><path transform="translate(-140 ${y}) scale(${scale})" d="${CLOUD}" fill="var(--cl)"/></g>`;
const stars = (W, top, bottom, n) => times(n, i => `<circle class="st" cx="${(rnd(i) * W).toFixed(0)}" cy="${(top + rnd(i + 60) * (bottom - top)).toFixed(0)}" r="${(.8 + 1.4 * rnd(i + 9)).toFixed(1)}" fill="#fff" ${an('tw', 3 + 4 * rnd(i + 3), rnd(i + 5))}/>`);
function houses(seed, W, base, min, max, fill, lit, gap){
  let x = -10, k = seed, s = '';
  while (x < W){
    const w = 34 + rnd(k) * 54, h = min + rnd(k + 1) * (max - min), y = base - h, r = rnd(k + 2);
    const roof = r > .8 ? `l${w / 2} -18 ${w / 2} 18` : r > .6 ? `h${w * .3}v-14h${w * .4}v14h${w * .3}` : `h${w.toFixed(0)}`;
    s += `<path d="M${x.toFixed(0)} ${base}V${y.toFixed(0)}${roof}V${base}z" fill="${fill}"/>`;
    if (r < .25) s += `<path d="M${(x + w / 2).toFixed(0)} ${y.toFixed(0)}v-26" stroke="${fill}" stroke-width="3"/>`;
    if (lit) for (let a = y + 12; a < base - 20; a += 15) for (let b = x + 8; b < x + w - 8; b += 12)
      if (rnd(a * 3 + b) > .55) s += `<rect x="${b.toFixed(0)}" y="${a.toFixed(0)}" width="5" height="7" rx="1" fill="var(--win)" ${rnd(a + b) > .8 ? an('blink', 9, rnd(b)) : ''}/>`;
    x += w + gap + rnd(k + 3) * 8; k += 5;
  }
  return s;
}
function stall(x, color, i){
  const w = 118, cx = 40 + i % 2 * 30;
  return `<g transform="translate(${x} 0)"><rect x="8" y="392" width="${w - 16}" height="50" fill="var(--st)"/><rect x="14" y="372" width="${w - 28}" height="32" fill="var(--glow)"/><path d="M8 372V442M${w - 8} 372V442" stroke="var(--st2)" stroke-width="4"/>
    ${times(6, k => `<path d="M${(k * w / 6).toFixed(1)} 350h${(w / 6).toFixed(1)}v18a${(w / 12).toFixed(1)} 9 0 0 1 ${(-w / 6).toFixed(1)} 0z" fill="${k % 2 ? '#f6ead2' : color}"/>`)}<rect x="-2" y="344" width="${w + 4}" height="8" rx="2" fill="${color}"/>
    <circle cx="${cx}" cy="386" r="8" fill="var(--st2)"/><path d="M${cx - 12} 404a12 12 0 0 1 24 0z" fill="var(--st2)"/></g>`;
}
const train = W => `<g ${an('across', 26, .42, `--w:${W + 560}px`)}><g transform="translate(-460 291)">${times(4, i => `<g transform="translate(${i * 108} 0)"><rect width="104" height="27" rx="${i === 3 ? 9 : 4}" fill="#f4efe4"/><rect y="19" width="104" height="4" fill="#d6453d"/>${times(4, k => `<rect x="${9 + k * 24}" y="6" width="16" height="9" rx="2" fill="var(--twin)"/>`)}</g>`)}</g></g>`;
const car = W => `<g ${an('across', 38, .36, `--w:${W + 300}px`)}><g transform="translate(-120 408)"><path d="M0 34V14q0-12 14-12h34q8 0 12 10l6 10h8q8 0 8 8v4z" fill="#2f7fc2"/><path d="M20 8h22v14H20zM48 8q6 2 8 14h-8z" fill="#cfe4ef"/><circle cx="16" cy="36" r="7" fill="#10141f"/><circle cx="66" cy="36" r="7" fill="#10141f"/></g></g>`;
function lanterns(W){
  const p = Array.from({length:Math.ceil(W / 80) + 1}, (_, i) => [i * 80 - 10, 322 + Math.sin(i % 4 / 4 * Math.PI) * 20]);
  return `<path d="${p.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y.toFixed(0)}`).join('')}" stroke="var(--st2)" fill="none" stroke-width="1.6"/>`
    + p.map(([x, y], i) => `<g transform="translate(${x} ${y.toFixed(0)})"><g ${an('sway', 5, rnd(i), 'transform-origin:0 0')}><path d="M0 0v5" stroke="var(--st2)"/><rect x="-7" y="5" width="14" height="16" rx="6" fill="${['#f5b93f', '#e4573d', '#f2d7a0'][i % 3]}"/></g></g>`).join('');
}
function trees(W){
  let d = 'M-10 440V352';
  for (let x = -10, i = 0; x < W; x += 140, i++) d += `q70 ${i % 2 ? -26 : -12} 140 0`;
  return `<path d="${d}V440z" fill="var(--tr)"/>`;
}

let ids = 0;
/* page: home, tx, bills, debts, budget, more, or auth (the whole screen). w, h: the size of the hero in px. */
function draw(page, w, h){
  if (page === 'auth') return full(w, h);
  const small = w < 1000, scale = small ? .56 : 1, W = small ? Math.max(1480, Math.ceil(w / scale)) : w;
  const vw = w / scale, vh = h / scale, top = 470 - vh, mark = small ? W * .5 : W * .585, front = page === 'more';
  // On a phone Monas stands to the right of the amount; the wide landmarks go under it.
  const left = small ? Math.max(0, Math.min(W - vw, mark - vw * (page === 'home' ? .72 : .5))) : 0;
  const sun = small ? [left + vw * .86, top + 200] : [Math.min(W * .81, W / 2 + 460), w < 1400 ? 226 : 176]; // clear of the New entry button
  const id = 'sk' + ++ids, tall = page === 'home' && !small ? (w < 1240 ? .68 : .8) : 1, // Monas is the tallest landmark: keep its flame under the menu
    land = `<g transform="translate(${mark.toFixed(0)} ${(382 * (1 - tall)).toFixed(1)}) scale(${tall})">${(MARK[page] || MARK.home)()}</g>`;
  const stalls = [30, 170, 310, W - 470, W - 330, W - 190], colors = ['#d6453d', '#e09a2b', '#2f7f86'];
  return `<svg viewBox="${left.toFixed(0)} ${top.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="var(--s1)"/><stop offset="1" stop-color="var(--s2)"/></linearGradient></defs>
    <rect x="-10" y="${(top - 10).toFixed(0)}" width="${W + 20}" height="${(vh + 20).toFixed(0)}" fill="url(#${id})"/>${stars(W, top, 230, small ? 60 : 70)}
    <g class="sun" transform="translate(${sun[0].toFixed(0)} ${sun[1].toFixed(0)})"><circle r="62" fill="var(--sun)" ${an('puls', 6)}/><circle r="40" fill="var(--sun)"/><g style="opacity:var(--star)" fill="#d9cfae"><circle cx="-12" cy="-8" r="8"/><circle cx="12" cy="12" r="6"/></g></g>
    ${cloud(W, 88, 1.1, 120, .45)}${cloud(W, 150, .7, 90, .62)}${cloud(W, small ? -20 : 60, .8, 140, .97)}
    <g class="wxc">${times(7, i => cloud(W, [60, 130, 30, 105, 165, 80, 45][i], [1.9, 1.5, 2.2, 1.3, 1.6, 2, 1.7][i], [150, 180, 130, 200, 165, 145, 190][i], i / 7))}</g>
    ${houses(3, W, 400, 70, 185, 'var(--b1)', 0, 0)}${houses(40, W, 410, 40, 130, 'var(--b2)', 1, 14)}${front ? '' : land}${trees(W)}
    <rect x="-10" y="318" width="${W + 20}" height="9" fill="var(--rail)"/>${times(Math.ceil(W / 150), i => `<path d="M${70 + i * 150} 327v110" stroke="var(--rail)" stroke-width="12"/>`)}
    ${train(W)}${lanterns(W)}${stalls.map((x, i) => stall(x, colors[i % 3], i)).join('')}<rect x="-10" y="440" width="${W + 20}" height="40" fill="var(--base)"/>${front ? land : ''}${car(W)}</svg>`;
}
// Signed out: the same street, full screen, with Monas on one side of the sign-in stall and the funfair wheel on the other.
function full(w, h){
  const scale = w < 700 ? Math.max(.62, Math.min(.9, h / 1050)) : Math.max(.8, Math.min(1.6, h / 700, w / 1000)), W = Math.ceil(w / scale), vh = h / scale, top = 456 - vh;
  const id = 'sk' + ++ids, colors = ['#d6453d', '#e09a2b', '#2f7f86'], sky = 456 - top - 250, narrow = w < 700;
  const at = (x, m) => `<g transform="translate(${(W * x).toFixed(0)} 0)">${MARK[m]()}</g>`;
  const xs = narrow ? [-30, W - 90] : [30, 170, W - 290, W - 150];
  return `<svg viewBox="0 ${top.toFixed(0)} ${W} ${vh.toFixed(0)}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="var(--s1)"/><stop offset="1" stop-color="var(--s2)"/></linearGradient></defs>
    <rect x="-10" y="${(top - 10).toFixed(0)}" width="${W + 20}" height="${(vh + 20).toFixed(0)}" fill="url(#${id})"/>${stars(W, top, 230, narrow ? 60 : 110)}
    <g class="sun" transform="translate(${(W * (narrow ? .8 : .74)).toFixed(0)} ${(top + Math.max(100, sky * .2)).toFixed(0)})"><circle r="62" fill="var(--sun)" ${an('puls', 6)}/><circle r="40" fill="var(--sun)"/><g style="opacity:var(--star)" fill="#d9cfae"><circle cx="-12" cy="-8" r="8"/><circle cx="12" cy="12" r="6"/></g></g>
    ${[[.12, 1.1, 120, .3], [.3, .7, 90, .7], [.55, .9, 140, .05], [.78, .6, 110, .5]].map(([y, k, sec, o]) => cloud(W, (top + sky * y + 40).toFixed(0), k, sec, o)).join('')}
    <g class="wxc">${times(8, i => cloud(W, (top + sky * [.1, .4, .02, .65, .25, .5, .8, .15][i] + 30).toFixed(0), [1.9, 1.5, 2.2, 1.3, 1.6, 2, 1.7, 1.4][i], [150, 180, 130, 200, 165, 145, 190, 170][i], i / 8))}</g>
    ${houses(3, W, 400, 90, 230, 'var(--b1)', 0, 0)}${houses(40, W, 410, 50, 150, 'var(--b2)', 1, 14)}${at(narrow ? .16 : .19, 'home')}${at(narrow ? .72 : .81, 'budget')}${trees(W)}
    <rect x="-10" y="318" width="${W + 20}" height="9" fill="var(--rail)"/>${times(Math.ceil(W / 150), i => `<path d="M${70 + i * 150} 327v110" stroke="var(--rail)" stroke-width="12"/>`)}
    ${train(W)}${lanterns(W)}${xs.map((x, i) => stall(x, colors[i % 3], i)).join('')}<rect x="-10" y="440" width="${W + 20}" height="40" fill="var(--base)"/>${car(W)}</svg>`;
}

/* ---------- small drawings for empty pages ---------- */
const lamp = (x, y, c, lit = 1) => `<path d="M${x} ${y}v7" stroke="#8b94b8" stroke-width="1.6"/><rect x="${x - 8}" y="${y + 7}" width="16" height="19" rx="7" fill="${lit ? c : '#3b4a7a'}"/>${lit ? `<rect x="${x - 3}" y="${y + 11}" width="6" height="11" rx="3" fill="#fff3d0" opacity=".75"/>` : ''}`;
const string = lit => `<path d="M4 16Q34 34 66 26T128 16" fill="none" stroke="#8b94b8" stroke-width="1.6"/>${lamp(26, 25, '#e4573d', lit)}${lamp(52, 28, '#f5b93f', lit)}${lamp(80, 26, '#3f9a90', lit)}${lamp(106, 21, '#f2d7a0', lit)}`;
const booth = open => `<path d="M22 34v46M110 34v46" stroke="#5b699c" stroke-width="4"/>${open ? '<rect x="26" y="36" width="80" height="24" fill="#f8cd6b"/><circle cx="58" cy="50" r="7" fill="#2b2138"/><path d="M46 64a12 12 0 0 1 24 0z" fill="#2b2138"/>' : `<rect x="26" y="36" width="80" height="24" fill="#2c3a66"/>${times(3, i => `<path d="M26 ${43 + i * 6}h80" stroke="#46527e" stroke-width="1.6"/>`)}`}
  <rect x="22" y="58" width="88" height="22" fill="#7a4a3a"/>${times(7, k => `<path d="M${14 + k * 104 / 7} 12h${104 / 7}v18a${52 / 7} 8 0 0 1 ${-104 / 7} 0z" fill="${k % 2 ? '#f6ead2' : '#d6453d'}"/>`)}<rect x="12" y="6" width="108" height="8" rx="2" fill="#d6453d"/>`;
const ART = {
  lanterns: () => string(1), unlit: () => string(0), stall: () => booth(1), closed: () => booth(0),
  ticket: () => `<g transform="rotate(-7 66 42)"><path d="M14 24h70a6 6 0 0 0 12 0h22v36H96a6 6 0 0 0-12 0H14z" fill="#2f7f86"/></g><g transform="rotate(5 66 42)"><path d="M14 24h70a6 6 0 0 0 12 0h22v36H96a6 6 0 0 0-12 0H14z" fill="#d6453d"/><path d="M90 32v21" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="3 4"/><rect x="22" y="32" width="19" height="19" rx="5" fill="#fff"/><path d="M48 38h28M48 46h18" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></g>`,
  punch: () => `<rect x="12" y="10" width="108" height="64" rx="11" fill="#e09a2b"/><path d="M24 24h42" stroke="#2a1c06" stroke-width="4" stroke-linecap="round"/>${times(10, i => `<circle cx="${28 + i % 5 * 19}" cy="${41 + (i > 4) * 19}" r="6.6" fill="${i < 3 ? '#fff' : 'none'}" stroke="${i < 3 ? '#fff' : '#2a1c06'}" stroke-width="1.8"/>`)}`,
  nota: () => `<path d="M38 4h56v70l-7-6-7 6-7-6-7 6-7-6-7 6-7-6-7 6z" fill="#f8efdc"/><path d="M54 16h24" stroke="#2a2233" stroke-width="3.6" stroke-linecap="round"/><path d="M46 28h40M46 52h40" stroke="#cbbd9f" stroke-width="1.8" stroke-dasharray="4 3"/><path d="M47 36h20M47 44h14" stroke="#8d8194" stroke-width="2.6" stroke-linecap="round"/><path d="M78 36h7M75 44h10" stroke="#d6453d" stroke-width="2.6" stroke-linecap="round"/>`
};
function art(kind){
  if (kind === 'hanging') return ['l', 'r'].map((s, i) => `<svg class="hang ${s}" viewBox="0 0 34 104" aria-hidden="true"><g ${an('sway', 5, i / 2, 'transform-origin:17px 0')}><path d="M17 0v34" stroke="var(--st2)" stroke-width="2"/><rect x="2" y="34" width="30" height="38" rx="13" fill="${i ? '#f5b93f' : '#e4573d'}"/><rect x="11" y="41" width="12" height="24" rx="6" fill="#fff3d0" opacity=".75"/><path d="M11 34h12M11 72h12M17 72v20" stroke="var(--st2)" stroke-width="3"/></g></svg>`).join('');
  return `<svg class="art" viewBox="0 0 132 84" aria-hidden="true">${(ART[kind] || ART.nota)()}</svg>`;
}
/* ---------- fireworks when something is paid or saved up ---------- */
function cheer(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('.boom')) return;
  const el = document.createElement('div'); el.className = 'boom'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = [[0, 0, 1, '#f5b93f', 0], [-130, 46, .7, '#ff7a63', .18], [128, 30, .78, '#6fd0c0', .32]].map(([x, y, k, c, d]) =>
    `<svg viewBox="-100 -100 200 200" style="left:${x}px;top:${y}px;scale:${k};animation-delay:${d}s">${times(14, i => `<path transform="rotate(${i * 360 / 14})" d="M0-10V-96" stroke="${i % 2 ? c : '#fff3d0'}" stroke-width="4" stroke-linecap="round"/>`)}</svg>`).join('');
  document.body.appendChild(el); setTimeout(() => el.remove(), 1700);
}
window.Scene = {draw, art, cheer};
})();
