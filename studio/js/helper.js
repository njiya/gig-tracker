// Talks to the optional Studio helper running on this PC (http://127.0.0.1:7417).
const BASE = 'http://127.0.0.1:7417';
const subs = new Set();
export const helper = {
  on: false, info: null,
  async check() {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1500);
      const r = await fetch(BASE + '/health', { signal: ctl.signal});
      clearTimeout(t);
      if (!r.ok) throw 0;
      this.info = await r.json(); this.on = true; localStorage.setItem('studio_helper', '1'); if (!this._t) this._t = setInterval(() => this.check(), 20000);
    } catch (e) { this.info = null; this.on = false; }
    subs.forEach(f => f(this.on, this.info));
    return this.info;
  },
  /** Only polls once the helper has been seen on this computer, so people who never
   *  install it never get the browser's "reach devices on your network" prompt. */
  watch(fn) { subs.add(fn); if (localStorage.getItem('studio_helper') !== '1') return; this.check(); if (!this._t) this._t = setInterval(() => this.check(), 20000); },
  has(tool) { return !!(this.on && this.info && this.info.tools && this.info.tools[tool]); },

  /** Start a job; returns {id}. */
  async start(path, body, isBlob) {
    const r = await fetch(BASE + path, { method: 'POST', body: isBlob ? body : JSON.stringify(body), headers: isBlob ? { 'Content-Type': 'application/octet-stream' } : { 'Content-Type': 'application/json' }});
    if (!r.ok) throw new Error((await r.text()) || 'Helper error');
    return r.json();
  },
  /** Wait for a job, reporting progress (0-1). Resolves with the job record. */
  async wait(id, onProgress) {
    for (;;) {
      const r = await fetch(`${BASE}/jobs/${id}`); const j = await r.json();
      if (onProgress) onProgress(j.progress || 0, j.note || '');
      if (j.state === 'done') return j;
      if (j.state === 'error') throw new Error(j.error || 'The helper could not finish');
      await new Promise(r => setTimeout(r, 700));
    }
  },
  async file(id) { const r = await fetch(`${BASE}/jobs/${id}/file`); if (!r.ok) throw new Error('No file'); return { blob: await r.blob(), name: decodeURIComponent(r.headers.get('X-File-Name') || 'video.mp4') }; },
  async result(id) { const r = await fetch(`${BASE}/jobs/${id}/result`); return r.json(); },
};
