/* The New window: a task, a Dompet entry or a gig, all from Home.
   The task form itself is quickSheet in core.js. What was typed under one choice stays while looking at another. */
const New = {
  KINDS:[['task', 'Task', 'tasks'], ['money', 'Money', 'wallet'], ['gig', 'Gig', 'brief']],
  head(kind){
    return `<div class="shead"><h3>New</h3><button class="circ" data-act="close" aria-label="Close">${I('x', 16)}</button></div>
      <div class="seg nwseg" role="tablist" aria-label="What to add">${this.KINDS.map(([k, l, i]) => `<button role="tab" aria-selected="${k === kind}" class="${k === kind ? 'on' : ''}" data-act="nwKind" data-k="${k}">${I(i, 15)}${l}</button>`).join('')}</div>`;
  },
  keep(){
    if (!S.nw) return;
    if (S.nw.kind === 'task' && $('#qaIn')) Object.assign(S.nw, {task:$('#qaIn').value, preset:{list:S.qa.list, due:S.qa.manualDue ? S.qa.due : undefined}});
    if (S.nw.kind === 'money') this.readMoney();
    if (S.nw.kind === 'gig') this.readGig();
  },
  go(kind){
    if (S.nw?.kind === kind || S.nw?.busy) return;
    this.keep(); if (S.dp) closeDatePop();
    if (kind === 'money') this.money(); else if (kind === 'gig') this.gig(); else quickSheet(S.nw?.preset || {due:today()});
  },
  // the button shows it's saving and can't be pressed twice
  busy(on){ if (S.nw) S.nw.busy = on; const b = $('#sheet .btn.pri'); if (b) b.disabled = on; },
  notReady(kind, text, btn){ openSheet(`${this.head(kind)}<div class="nwmsg"><p>${text}</p>${btn}</div>`, 'new'); },

  /* ---------- money ---------- */
  dec(){ return ['IDR', 'JPY'].includes(DL.settings?.currency || 'IDR') ? 0 : 2; },
  parse(s){
    s = String(s || '').trim();
    if (!this.dec()) return +s.replace(/\D/g, '') || 0;
    if (/,\d{1,2}$/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
    return Math.round((parseFloat(s.replace(/[^\d.]/g, '')) || 0) * 100) / 100;
  },
  plain(n){ return n ? new Intl.NumberFormat((DL.settings?.currency || 'IDR') === 'IDR' ? 'id-ID' : 'en-US', {maximumFractionDigits:this.dec()}).format(n) : ''; },
  money(){
    const nw = S.nw = {task:'', preset:null, ...S.nw, kind:'money'};
    if (!DL.ok){
      if (Store.mode === 'cloud' && !nw.asked){
        nw.asked = true; this.notReady('money', 'Getting your wallets and categories from Dompet…', '');
        return DL.load().then(() => { if (S.nw === nw && nw.kind === 'money') this.money(); });
      }
      return this.notReady('money', 'Couldn’t reach Dompet, so nothing can be added right now.', `<button class="btn" data-act="nmRetry">Try again</button><a class="btn" href="dompet/">Open Dompet</a>`);
    }
    const ws = DL.settings.wallets || [];
    nw.m ||= {id:uid(), type:'expense', amount:0, catId:null, auto:false, walletId:DL.wallet()?.id, toWalletId:ws.find(w => w.id !== DL.wallet()?.id)?.id || null, date:today(), note:'', all:false};
    this.drawMoney(); $('#nmAmt').focus();
  },
  retry(){ if (S.nw) S.nw.asked = false; this.money(); },
  drawMoney(){
    const d = S.nw.m, s = DL.settings, ws = s.wallets || [], move = d.type === 'transfer';
    const opts = sel => ws.map(w => `<option value="${w.id}" ${w.id === sel ? 'selected' : ''}>${esc(w.name)}</option>`).join('');
    const cats = (s.categories || []).filter(c => c.type === d.type), use = {}, since = addDays(today(), -120);
    // same 10 as Dompet: the ones used most
    for (const t of DL.all()) if (t.catId && t.date >= since) use[t.catId] = (use[t.catId] || 0) + 1;
    const main = new Set([...cats].sort((a, b) => (use[b.id] || 0) - (use[a.id] || 0)).slice(0, 10).map(c => c.id));
    const cell = c => `<button class="${main.has(c.id) ? '' : 'xc'} ${/\S{11}/.test(c.name) ? 'lw' : ''} ${d.catId === c.id ? 'on' : ''}" data-act="nmCat" data-id="${c.id}" aria-pressed="${d.catId === c.id}" style="--cc:${esc(c.color || '#7c5cff')}"><span>${DI.svg(DI.nameOf(c.emoji) || 'tag', 20, 1.7).replace('class="li" ', '')}</span>${esc(c.name)}</button>`;
    openSheet(`${this.head('money')}
      <div class="qopts">${[['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']].map(([k, l]) => `<button class="chip sm ${d.type === k ? 'on' : ''}" aria-pressed="${d.type === k}" data-act="nmType" data-t="${k}">${l}</button>`).join('')}</div>
      <label class="nmamt"><span>${(s.currency || 'IDR') === 'IDR' ? 'Rp' : esc(s.currency)}</span><input id="nmAmt" inputmode="${this.dec() ? 'decimal' : 'numeric'}" placeholder="0" aria-label="Amount" autocomplete="off" enterkeyhint="done" value="${this.plain(d.amount)}"></label>
      <input class="qa" id="nmNote" placeholder="${move ? 'Note (optional)' : d.type === 'income' ? 'Name, e.g. December salary' : 'Name, e.g. Kopi Kenangan'}" aria-label="Name" autocomplete="off" enterkeyhint="done" value="${esc(d.note)}">
      ${move ? '<div class="note">Moves money between your own wallets. It isn’t counted as spending or income.</div>' : `<div class="nmcats ${d.all ? 'all' : ''}">${[...cats.filter(c => main.has(c.id)), ...cats.filter(c => !main.has(c.id))].map(cell).join('')}</div>
      ${cats.length > main.size ? `<button class="nmall" data-act="nmAll" aria-expanded="${d.all}">${d.all ? 'Show fewer' : 'Show all categories'}</button>` : ''}`}
      <div class="field"><label>${move ? 'From' : d.type === 'income' ? 'Into' : 'Wallet'}</label><select id="nmWal">${opts(d.walletId)}</select></div>
      ${move ? `<div class="field"><label>To</label><select id="nmTo">${opts(d.toWalletId)}</select></div>` : ''}
      <div class="field"><label>Date</label>${dateField('nmDate', d.date, 'paid')}</div>
      <div class="btnrow"><button class="btn pri" data-act="nmAdd">Add to Dompet</button></div>`, 'new');
    const amt = $('#nmAmt'), note = $('#nmNote');
    amt.addEventListener('input', () => { if (!this.dec()) amt.value = this.plain(this.parse(amt.value)); });
    note.addEventListener('input', () => this.guess());
    for (const el of [amt, note]) el.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); this.addMoney(); } });
  },
  readMoney(){
    const d = S.nw?.m; if (!d || !$('#nmAmt')) return d;
    d.amount = this.parse($('#nmAmt').value); d.note = $('#nmNote').value; d.walletId = $('#nmWal').value; d.date = $('#nmDate').value || today();
    if ($('#nmTo')) d.toWalletId = $('#nmTo').value;
    return d;
  },
  type(t){ const d = this.readMoney(); if (d.type === t) return; d.type = t; d.catId = null; d.auto = false; this.drawMoney(); this.guess(); $('#nmAmt').focus(); },
  all(){ const d = this.readMoney(); d.all = !d.all; this.drawMoney(); $('.nmall')?.focus(); },
  mark(){ document.querySelectorAll('.nmcats button').forEach(b => { const on = b.dataset.id === S.nw.m.catId; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); },
  pick(id){ const d = S.nw.m; d.catId = id; d.auto = false; this.mark(); },
  // the name gives the category away: first how you filed it before, then common words, as in Dompet
  guess(){
    const d = S.nw.m; if (d.type === 'transfer' || (d.catId && !d.auto)) return;
    const words = s => new Set(String(s || '').toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter(w => w.length >= 3));
    const v = $('#nmNote').value, cats = DL.settings.categories || [], n = {}; let id = null;
    for (const w of words(v)){ const by = {}; let tot = 0; for (const t of DL.all()) if (t.type === d.type && t.catId && words(t.note).has(w)){ by[t.catId] = (by[t.catId] || 0) + 1; tot++; } for (const c in by) if (by[c] >= 2 && by[c] / tot >= .6 && cats.some(x => x.id === c)) n[c] = Math.max(n[c] || 0, by[c]); }
    id = Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    if (!id && d.type === 'expense') for (const [re, name] of NOTE_RULES) if (re.test(v)){ const c = cats.find(x => x.type === 'expense' && x.name.toLowerCase() === name.toLowerCase()); if (c){ id = c.id; break; } }
    d.catId = id; d.auto = !!id; this.mark();
  },
  async addMoney(){
    const nw = S.nw; if (!nw || nw.busy) return;
    const d = this.readMoney(), move = d.type === 'transfer';
    if (!(d.amount > 0)){ $('#nmAmt').focus(); return toast('Enter an amount'); }
    if (!move && !d.catId) return toast('Pick a category');
    if (!d.walletId) return toast('Add a wallet in Dompet first');
    if (move && (!d.toWalletId || d.toWalletId === d.walletId)) return toast('Pick two different wallets');
    // the id stays the same if saving has to be tried again, so it can't end up in Dompet twice
    const t = {id:d.id, type:d.type, amount:d.amount, catId:move ? null : d.catId, walletId:d.walletId, toWalletId:move ? d.toWalletId : null, date:d.date, note:d.note.trim(),
      createdAt:Date.now(), rec:null, labels:[], photo:null, bill:null, billPeriod:null, debt:null, debtPeriod:null};
    this.busy(true);
    try { await DL.write(t); }
    catch(e){ nw.busy = false; if (S.nw === nw) this.busy(false); return toast(isNetErr(e) ? 'You’re offline. Nothing was added yet, try again once you’re back online' : 'Couldn’t save to Dompet. Try again'); }
    if (S.nw === nw) closeSheet(); render();
    toast(`${{expense:'Expense', income:'Income', transfer:'Transfer'}[t.type]} added to Dompet · ${DL.fmt(t.amount)}`, {label:'Undo', fn:async () => { try { await DL.write({...t, del:true}); } catch(e){ toast('Couldn’t undo. Delete it in Dompet'); } render(); }});
  },

  /* ---------- gig ---------- */
  gig(){
    const nw = S.nw = {task:'', preset:null, ...S.nw, kind:'gig'};
    if (Gigs.state !== 'ready' && !(Gigs.state === 'loading' && Gigs.home)) return this.notReady('gig', 'Your gigs aren’t connected on this device yet. Open the Gigs page once to finish that.', '<button class="btn" data-act="tab" data-tab="gigs">Open Gigs</button>');
    const j = nw.g ||= {job:'', platform:'', status:'', pay:'', deadline:'', url:''};
    openSheet(`${this.head('gig')}
      <input class="qa" id="ngJob" value="${esc(j.job)}" placeholder="What’s the job?" aria-label="Gig" autocomplete="off" enterkeyhint="done">
      <div class="field"><label>Platform</label><input id="ngPlat" list="ngPlats" value="${esc(j.platform)}" placeholder="OneForma, Mercor, Direct…" autocomplete="off"><datalist id="ngPlats">${GIG_PLATFORMS.map(p => `<option value="${esc(p)}">`).join('')}</datalist></div>
      <div class="field"><label>Status</label><select id="ngStatus">${GIG_STATUS.map(([v, l]) => `<option value="${v}" ${j.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>Pay</label><input id="ngPay" value="${esc(j.pay)}" placeholder="$18/hr, Rp 1,5 jt…" autocomplete="off"></div>
      <div class="field"><label>Deadline</label>${dateField('ngDl', j.deadline)}</div>
      <div class="field"><label>Link</label><input id="ngUrl" value="${esc(j.url)}" placeholder="https://" autocomplete="off"></div>
      <div class="btnrow"><button class="btn" data-act="ngMore">More details…</button><button class="btn pri" data-act="ngAdd">Add gig</button></div>`, 'new');
    $('#ngJob').addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); this.addGig(); } });
    $('#ngJob').focus();
  },
  readGig(){
    const j = S.nw?.g; if (!j || !$('#ngJob')) return j;
    return Object.assign(j, {job:$('#ngJob').value.trim(), platform:$('#ngPlat').value.trim(), status:$('#ngStatus').value, pay:$('#ngPay').value.trim(), deadline:$('#ngDl').value, url:$('#ngUrl').value.trim()});
  },
  async addGig(){
    const nw = S.nw; if (!nw || nw.busy) return;
    const j = this.readGig(); if (!j.job){ $('#ngJob').focus(); return toast('Name the gig'); }
    j.id ||= 'j_' + uid(); this.busy(true);
    let saved; try { saved = await Gigs.add({payment:'', notes:'', ...j}); }
    catch(e){ nw.busy = false; if (S.nw === nw) this.busy(false); return toast(isNetErr(e) ? 'You’re offline. Nothing was added yet, try again once you’re back online' : 'Couldn’t save the gig. Try again'); }
    if (S.nw === nw) closeSheet(); render();
    toast(`Gig added · ${saved.job.length > 28 ? saved.job.slice(0, 28) + '…' : saved.job}`, {label:'Open', fn:() => Gigs.sheet(saved.id)});
  }
};
