// Studio: Accounts page. Where each content account lives: link, username, email used, how you sign in.
// Saved in cs_data.studio.accounts (private to your sign-in). Passwords are never stored here.
import { $, $$, esc, toast, modal, confirmBox } from './ui.js';
import { S, save } from './store.js';

export const APLAT = [
  ['tiktok', 'TikTok', 'fa-brands fa-tiktok', '#FFDDDD', u => `https://www.tiktok.com/@${u}`],
  ['instagram', 'Instagram', 'fa-brands fa-instagram', '#FFF3C4', u => `https://www.instagram.com/${u}`],
  ['youtube', 'YouTube', 'fa-brands fa-youtube', '#FFDDDD', u => `https://www.youtube.com/@${u}`],
  ['threads', 'Threads', 'fa-brands fa-threads', '#C4DAFF', u => `https://www.threads.net/@${u}`],
  ['x', 'X', 'fa-brands fa-x-twitter', '#C4DAFF', u => `https://x.com/${u}`],
  ['facebook', 'Facebook', 'fa-brands fa-facebook', '#C4DAFF', u => `https://www.facebook.com/${u}`],
  ['pinterest', 'Pinterest', 'fa-brands fa-pinterest', '#FFDDDD', u => `https://www.pinterest.com/${u}`],
  ['linkedin', 'LinkedIn', 'fa-brands fa-linkedin', '#C4DAFF', u => `https://www.linkedin.com/in/${u}`],
  ['lemon8', 'Lemon8', 'fa-solid fa-lemon', '#FFF3C4', u => `https://www.lemon8-app.com/@${u}`],
  ['spotify', 'Spotify', 'fa-brands fa-spotify', '#FFF3C4', null],
  ['capcut', 'CapCut', 'fa-solid fa-scissors', '#C4DAFF', null],
  ['canva', 'Canva', 'fa-solid fa-palette', '#FFF3C4', null],
  ['other', 'Other', 'fa-solid fa-globe', '#C4DAFF', null],
];
const P = Object.fromEntries(APLAT.map(([id, label, icon, tape, url]) => [id, { id, label, icon, tape, url }]));
const SIGNIN = [['google', 'Google'], ['email', 'Email and password'], ['phone', 'Phone number'], ['apple', 'Apple'], ['other', 'Other']];
const PURPOSE = ['Main', 'Backup', 'Brand', 'Personal', 'Tool'];
const TILTS = ['-0.6deg', '0.5deg', '-0.3deg', '0.7deg', '-0.5deg', '0.3deg'];

const list = () => (S.studio.accounts || (S.studio.accounts = []));
const platOf = a => P[a.platform] || P.other;

/** Guess the platform and username from a profile link. */
export function parseLink(url) {
  const u = (url || '').trim(); if (!u) return {};
  const host = (u.match(/^(?:https?:\/\/)?([^/?#]+)/i) || [])[1] || '';
  const h = host.toLowerCase().replace(/^www\.|^m\./, '');
  const seg = (u.replace(/^(?:https?:\/\/)?[^/]+/i, '').split(/[?#]/)[0].split('/').filter(Boolean));
  const map = { 'tiktok.com': 'tiktok', 'instagram.com': 'instagram', 'youtube.com': 'youtube', 'youtu.be': 'youtube', 'threads.net': 'threads', 'threads.com': 'threads', 'x.com': 'x', 'twitter.com': 'x', 'facebook.com': 'facebook', 'pinterest.com': 'pinterest', 'linkedin.com': 'linkedin', 'lemon8-app.com': 'lemon8', 'open.spotify.com': 'spotify', 'spotify.com': 'spotify', 'capcut.com': 'capcut', 'canva.com': 'canva' };
  const platform = Object.keys(map).find(k => h === k || h.endsWith('.' + k)); if (!platform) return {};
  let handle = '';
  const first = seg[0] || '';
  if (first.startsWith('@')) handle = first.slice(1);
  else if (map[platform] === 'linkedin' && seg[0] === 'in') handle = seg[1] || '';
  else if (['instagram', 'x', 'facebook', 'pinterest'].includes(map[platform]) && first && !['p', 'reel', 'reels', 'stories', 'status', 'share', 'pin'].includes(first)) handle = first;
  return { platform: map[platform], handle: decodeURIComponent(handle) };
}
const at = h => (h ? (h.startsWith('@') ? h : '@' + h) : '');
const linkOf = a => a.link || (a.handle && platOf(a).url ? platOf(a).url(a.handle.replace(/^@/, '')) : '');
const shortLink = l => l.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

let q = '', fPlat = '', fMail = '';
let hide = localStorage.getItem('studio_acc_hide') === '1';

export function accountsPage(main, rerender) {
  const all = list();
  const cnt = document.querySelector('[data-c=accounts]'); if (cnt) cnt.textContent = all.length || '';
  const emails = [...new Set(all.map(a => (a.email || '').trim().toLowerCase()).filter(Boolean))];
  const plats = APLAT.filter(([id]) => all.some(a => (a.platform || 'other') === id));
  if (fMail && !emails.includes(fMail)) fMail = '';
  if (fPlat && !plats.some(([id]) => id === fPlat)) fPlat = '';
  const ql = q.toLowerCase();
  const shown = all.filter(a => (!fPlat || (a.platform || 'other') === fPlat) && (!fMail || (a.email || '').trim().toLowerCase() === fMail) &&
    (!ql || [a.handle, a.name, a.email, a.link, a.notes, platOf(a).label, a.purpose].join(' ').toLowerCase().includes(ql)));

  const row = (lab, val, { copy = val, sens = false, href = '' } = {}) => val ? `<div class="acc-r"><span class="acc-l">${lab}</span>
    ${href ? `<a class="acc-v${sens ? ' sens' : ''}" href="${esc(href)}" target="_blank" rel="noopener">${esc(val)}</a>` : `<span class="acc-v${sens ? ' sens' : ''}">${esc(val)}</span>`}
    <button class="btn ghost icon sm" data-copy="${esc(copy)}" title="Copy ${lab.toLowerCase()}" aria-label="Copy ${lab.toLowerCase()}"><i class="fa-regular fa-copy"></i></button></div>` : '';
  const card = (a, i) => {
    const p = platOf(a), l = linkOf(a), si = SIGNIN.find(s => s[0] === a.signin);
    return `<article class="acc" style="--tape:${p.tape};--tilt:${TILTS[i % TILTS.length]}">
      <div class="acc-h"><span class="acc-i"><i class="${p.icon}"></i></span>
        <div class="acc-n"><b>${esc(a.name || at(a.handle) || p.label)}</b><small>${esc(p.label)}${a.purpose ? ' · ' + esc(a.purpose) : ''}</small></div>
        <div class="acc-k"><button class="btn ghost icon sm" data-ae="${a.id}" title="Edit" aria-label="Edit"><i class="fa-solid fa-pen"></i></button><button class="btn ghost icon sm" data-ad="${a.id}" title="Delete" aria-label="Delete"><i class="fa-solid fa-trash"></i></button></div></div>
      <div class="acc-b">
        ${row('Link', l ? shortLink(l) : '', { copy: l, href: l })}
        ${row('Username', at(a.handle))}
        ${row('Email', a.email, { sens: true })}
        ${si ? `<div class="acc-r"><span class="acc-l">Sign in</span><span class="acc-v">${si[0] === 'google' ? '<i class="fa-brands fa-google"></i>' : si[0] === 'apple' ? '<i class="fa-brands fa-apple"></i>' : ''}${esc(si[1])}</span></div>` : ''}
        ${row('Phone', a.phone, { sens: true })}
      </div>
      ${a.notes ? `<p class="acc-note sens">${esc(a.notes)}</p>` : ''}
    </article>`;
  };
  const mailSide = emails.length ? `<aside class="acc-side"><div class="card acc-mails"><h3>Emails in use</h3>
      ${emails.map(e => { const xs = all.filter(a => (a.email || '').trim().toLowerCase() === e); return `<button class="acc-m${fMail === e ? ' on' : ''}" data-fm="${esc(e)}"><span class="sens">${esc(e)}</span><span class="acc-mi">${[...new Set(xs.map(a => platOf(a).icon))].slice(0, 5).map(ic => `<i class="${ic}"></i>`).join('')}<em>${xs.length}</em></span></button>`; }).join('')}
      <p class="small muted">Tap an email to see every account that uses it.</p></div>
      <div class="acc-tip"><i class="fa-solid fa-lock"></i><span>Passwords stay in your password manager. Studio only keeps where each account lives, and it syncs privately to your sign-in.</span></div></aside>` : '';

  main.innerHTML = `<div class="head"><div><h1>Accounts<span class="hand">where everything lives</span></h1><div class="sub">${all.length ? `${all.length} account${all.length > 1 ? 's' : ''} · ${emails.length} email${emails.length === 1 ? '' : 's'}` : 'Links, usernames and the email each account uses, in one place'}</div></div>
    <div class="acts">${all.length ? `<button class="btn" id="accHide" aria-pressed="${hide}"><i class="fa-regular ${hide ? 'fa-eye' : 'fa-eye-slash'}"></i>${hide ? 'Show details' : 'Hide details'}</button>` : ''}<button class="btn p" id="accNew"><i class="fa-solid fa-plus"></i>Add account</button></div></div>
    ${all.length ? `<div class="acc-tb"><label class="search"><i class="fa-solid fa-magnifying-glass"></i><input id="accQ" placeholder="Search" value="${esc(q)}"></label>
      <div class="chips">${plats.length > 1 ? `<button class="chip${!fPlat ? ' on' : ''}" data-fp="">All</button>` + plats.map(([id, label, icon]) => `<button class="chip${fPlat === id ? ' on' : ''}" data-fp="${id}"><i class="${icon}"></i>${label}</button>`).join('') : ''}</div>
      ${fMail ? `<button class="chip on" data-fm=""><span class="sens">${esc(fMail)}</span><i class="fa-solid fa-xmark"></i></button>` : ''}</div>
    <div class="acc-w">
      <div class="acc-grid">${shown.map(card).join('') || `<p class="muted">Nothing matches.</p>`}</div>
      ${mailSide}
    </div>` : `<div class="acc-empty card"><span class="acc-i lg"><i class="fa-solid fa-address-card"></i></span><b>Keep every account in one place</b>
      <p class="t2">Paste a profile link and Studio fills in the platform and username. Add the email it uses and how you sign in, so you never have to guess which inbox a TikTok is on.</p>
      <button class="btn p" id="accNew2"><i class="fa-solid fa-plus"></i>Add your first account</button></div>`}`;
  main.classList.toggle('acc-hide', hide);

  const r = () => accountsPage(main, rerender);
  $('#accNew').onclick = () => accountForm(null, r);
  const n2 = $('#accNew2'); if (n2) n2.onclick = () => accountForm(null, r);
  const hb = $('#accHide'); if (hb) hb.onclick = () => { hide = !hide; localStorage.setItem('studio_acc_hide', hide ? '1' : '0'); r(); };
  const qi = $('#accQ'); if (qi) qi.oninput = () => { q = qi.value; const pos = qi.selectionStart; r(); const n = $('#accQ'); n.focus(); n.setSelectionRange(pos, pos); };
  main.onclick = async e => {
    let b;
    if ((b = e.target.closest('[data-copy]'))) { try { await navigator.clipboard.writeText(b.dataset.copy); toast('Copied'); } catch (_) { toast("Couldn't copy"); } }
    else if ((b = e.target.closest('[data-fp]'))) { fPlat = b.dataset.fp; r(); }
    else if ((b = e.target.closest('[data-fm]'))) { fMail = fMail === b.dataset.fm ? '' : b.dataset.fm; r(); }
    else if ((b = e.target.closest('[data-ae]'))) accountForm(all.find(a => a.id === b.dataset.ae), r);
    else if ((b = e.target.closest('[data-ad]'))) {
      const a = all.find(x => x.id === b.dataset.ad);
      if (a && await confirmBox(`Delete ${a.name || at(a.handle) || platOf(a).label}?`)) { S.studio.accounts = all.filter(x => x !== a); save(); r(); }
    }
  };
  return () => { main.onclick = null; main.classList.remove('acc-hide'); };
}

function accountForm(it, done) {
  const a = it || { platform: '', handle: '', link: '', email: '', signin: '', phone: '', purpose: '', name: '', notes: '' };
  const emails = [...new Set(list().map(x => x.email).filter(Boolean))];
  const chips = (id, items, cur) => `<div class="chips" id="${id}">${items.map(([v, l, ic]) => `<button type="button" class="chip${cur === v ? ' on' : ''}" data-v="${v}">${ic ? `<i class="${ic}"></i>` : ''}${l}</button>`).join('')}</div>`;
  const s = modal({ title: it ? 'Edit account' : 'Add account', wide: true, body: `
    <div class="field"><label>Profile link</label><input id="aL" type="url" value="${esc(a.link)}" placeholder="https://www.tiktok.com/@enjiafterfive"></div>
    <div class="field"><label>Platform</label>${chips('aP', APLAT.map(([id, l, ic]) => [id, l, ic]), a.platform)}</div>
    <div class="acc-two"><div class="field"><label>Username</label><input id="aH" value="${esc(a.handle)}" placeholder="@enjiafterfive" autocomplete="off"></div>
      <div class="field"><label>Name <span class="muted">(optional)</span></label><input id="aN" value="${esc(a.name)}" placeholder="Main TikTok"></div></div>
    <div class="acc-two"><div class="field"><label>Email used</label><input id="aE" type="email" list="aEl" value="${esc(a.email)}" placeholder="you@gmail.com" autocomplete="off"><datalist id="aEl">${emails.map(e => `<option value="${esc(e)}">`).join('')}</datalist></div>
      <div class="field"><label>Phone <span class="muted">(optional)</span></label><input id="aT" type="tel" value="${esc(a.phone)}" placeholder="+62…" autocomplete="off"></div></div>
    <div class="field"><label>Sign in with</label>${chips('aS', SIGNIN, a.signin)}</div>
    <div class="field"><label>What it's for</label>${chips('aU', PURPOSE.map(x => [x, x]), a.purpose)}</div>
    <div class="field"><label>Notes <span class="muted">(optional)</span></label><textarea id="aO" placeholder="Business account since March, 2FA on the phone app">${esc(a.notes)}</textarea></div>
    <p class="small muted" style="margin:0"><i class="fa-solid fa-lock"></i> Don't put passwords here. Keep them in your password manager.</p>`,
    foot: `<span class="small muted grow">Ctrl+Enter saves</span><button class="btn" data-x>Cancel</button><button class="btn p" id="aSv">Save</button>` });
  s.addEventListener('click', e => { const c = e.target.closest('.chips .chip'); if (!c) return; const g = c.parentElement; const was = c.classList.contains('on'); $$('.chip', g).forEach(x => x.classList.remove('on')); if (!was) c.classList.add('on'); });
  const fill = () => {
    const g = parseLink($('#aL', s).value);
    if (g.platform && !$('#aP .chip.on', s)) $$('#aP .chip', s).forEach(c => c.classList.toggle('on', c.dataset.v === g.platform));
    if (g.handle && !$('#aH', s).value.trim()) $('#aH', s).value = '@' + g.handle;
  };
  $('#aL', s).addEventListener('change', fill); $('#aL', s).addEventListener('paste', () => setTimeout(fill, 0));
  const doSave = () => {
    const link = $('#aL', s).value.trim(), handle = $('#aH', s).value.trim().replace(/^@+/, ''), platform = ($('#aP .chip.on', s) || {}).dataset?.v || parseLink(link).platform || '';
    if (!link && !handle && !$('#aN', s).value.trim()) { toast('Add a link or a username'); return $('#aL', s).focus(); }
    if (link && !/^https?:\/\//i.test(link) && !/^[\w.-]+\.[a-z]{2,}/i.test(link)) { toast("That link doesn't look right"); return $('#aL', s).focus(); }
    const data = { link: link && !/^https?:/i.test(link) ? 'https://' + link : link, handle, platform: platform || 'other', name: $('#aN', s).value.trim(), email: $('#aE', s).value.trim(), phone: $('#aT', s).value.trim(),
      signin: ($('#aS .chip.on', s) || {}).dataset?.v || '', purpose: ($('#aU .chip.on', s) || {}).dataset?.v || '', notes: $('#aO', s).value.trim(), updated: Date.now() };
    if (it) Object.assign(it, data); else list().unshift({ id: 'a_' + Date.now(), created: Date.now(), ...data });
    save(); s.close(); toast(it ? 'Saved' : 'Account added'); done();
  };
  $('#aSv', s).onclick = doSave;
  s.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') doSave(); };
  setTimeout(() => $('#aL', s).focus(), 30);
}
