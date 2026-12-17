#!/usr/bin/env node
// Studio helper: runs on your PC and gives the Studio page the heavy tools.
// yt-dlp (save from link), whisper.cpp (captions), FFmpeg (convert), HyperFrames (animated titles).
// It listens on 127.0.0.1 only, and only answers the Studio page.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const VERSION = '1.0.0';
const PORT = +(process.env.STUDIO_HELPER_PORT || 7417);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORK = path.join(os.homedir(), 'StudioHelper');
const JOBS = path.join(WORK, 'jobs');
const WIN = process.platform === 'win32';
const ALLOWED = [/^https:\/\/njiya\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
fs.mkdirSync(JOBS, { recursive: true });

/* ---------------- tools ---------------- */
function which(cmd) {
  const r = spawnSync(WIN ? 'where' : 'which', [cmd], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split(/\r?\n/).find(Boolean) : null;
}
function findWhisper() {
  const dir = path.join(HERE, 'whisper');
  const names = WIN ? ['whisper-cli.exe', 'main.exe'] : ['whisper-cli', 'main'];
  for (const n of names) { const p = path.join(dir, n); if (fs.existsSync(p)) return p; }
  for (const n of ['whisper-cli', 'whisper-cpp']) { const p = which(n); if (p) return p; }
  return null;
}
function findModel() {
  const dirs = [path.join(HERE, 'whisper', 'models'), path.join(HERE, 'models')];
  const pref = ['ggml-large-v3-turbo.bin', 'ggml-medium.bin', 'ggml-small.bin', 'ggml-base.bin'];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    const files = fs.readdirSync(d).filter(f => /^ggml-.*\.bin$/.test(f));
    const best = pref.find(p => files.includes(p)) || files[0];
    if (best) return path.join(d, best);
  }
  return null;
}
function nodeOk() { const [a, b] = process.versions.node.split('.').map(Number); return a > 22 || (a === 22 && b >= 19); }
let TOOLS = {};
function detect() {
  const whisper = findWhisper(), model = findModel();
  TOOLS = {
    ffmpeg: which('ffmpeg'), ytdlp: which('yt-dlp'),
    whisper: whisper && model ? { bin: whisper, model } : null,
    hyperframes: nodeOk() && !!which('ffmpeg') ? true : null,
  };
  return TOOLS;
}
detect();

/* ---------------- jobs ---------------- */
const jobs = new Map();
function newJob(kind) {
  const id = randomUUID().slice(0, 8);
  const dir = path.join(JOBS, id); fs.mkdirSync(dir, { recursive: true });
  const j = { id, kind, dir, state: 'running', progress: 0, note: '', file: null, result: null, error: null, started: Date.now() };
  jobs.set(id, j); return j;
}
function run(bin, args, { cwd, onLine } = {}) {
  return new Promise((resolve, reject) => {
    const shell = WIN && /\.(cmd|bat)$/i.test(bin);
    const p = spawn(shell ? `"${bin}"` : bin, args, { cwd, shell, windowsHide: true });
    let tail = '';
    const feed = buf => { const s = buf.toString(); tail = (tail + s).slice(-4000); s.split(/\r?\n|\r/).forEach(l => l && onLine && onLine(l)); };
    p.stdout.on('data', feed); p.stderr.on('data', feed);
    p.on('error', reject);
    p.on('close', code => code === 0 ? resolve(tail) : reject(new Error(tail.trim().split(/\r?\n/).slice(-3).join(' ') || `exit ${code}`)));
  });
}
async function guard(j, fn) {
  try { await fn(); j.state = 'done'; j.progress = 1; }
  catch (e) { j.state = 'error'; j.error = String(e.message || e).slice(0, 500); console.error(`[${j.kind}] ${j.error}`); }
}
const secs = s => { const m = String(s).match(/(\d+):(\d+):(\d+(?:\.\d+)?)/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0; };

/* ---------------- handlers ---------------- */
async function download(j, { url }) {
  if (!/^https?:\/\//i.test(url || '')) throw new Error('That is not a link');
  j.note = 'Downloading';
  await run(TOOLS.ytdlp, ['--no-playlist', '--newline', '--restrict-filenames',
    '-f', 'bv*[vcodec^=avc1][height<=1920]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b', '--merge-output-format', 'mp4',
    ...(TOOLS.ffmpeg ? ['--ffmpeg-location', path.dirname(TOOLS.ffmpeg)] : []),
    '-o', '%(title).70s.%(ext)s', url], { cwd: j.dir, onLine: l => { const m = l.match(/\[download\]\s+([\d.]+)%/); if (m) j.progress = Math.min(.98, +m[1] / 100); } });
  const f = fs.readdirSync(j.dir).filter(n => /\.(mp4|webm|mkv|mov)$/i.test(n)).map(n => path.join(j.dir, n)).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
  if (!f) throw new Error('yt-dlp finished but no video file was found');
  j.file = f;
}
async function convert(j, input) {
  let dur = 0; j.note = 'Converting';
  const out = path.join(j.dir, 'converted.mp4');
  await run(TOOLS.ffmpeg, ['-y', '-i', input, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out],
    { onLine: l => { const d = l.match(/Duration:\s*([\d:.]+)/); if (d) dur = secs(d[1]); const t = l.match(/time=([\d:.]+)/); if (t && dur) j.progress = Math.min(.99, secs(t[1]) / dur); } });
  j.file = out;
}
async function transcribe(j, input, lang) {
  j.note = 'Whisper is listening';
  const base = path.join(j.dir, 'out');
  const threads = Math.max(2, Math.min(8, os.cpus().length - 1));
  await run(TOOLS.whisper.bin, ['-m', TOOLS.whisper.model, '-f', input, '-l', /^[a-z]{2}$/.test(lang) ? lang : 'auto', '-t', String(threads),
    '-ml', '1', '-sow', '-oj', '-of', base, '-pp'], { onLine: l => { const m = l.match(/progress\s*=\s*(\d+)%/); if (m) j.progress = Math.min(.98, +m[1] / 100); } });
  const data = JSON.parse(await fsp.readFile(base + '.json', 'utf8'));
  const words = (data.transcription || []).map(s => ({ start: (s.offsets?.from || 0) / 1000, end: (s.offsets?.to || 0) / 1000, text: String(s.text || '').trim() }))
    .filter(w => w.text && !/^\[.*\]$/.test(w.text));
  j.result = { words, model: path.basename(TOOLS.whisper.model) };
}
async function hyperframes(j, { html, duration, width, height }) {
  const proj = path.join(WORK, 'hyperframes-title');
  const npx = WIN ? 'npx.cmd' : 'npx';
  if (!fs.existsSync(path.join(proj, 'index.html'))) {
    j.note = 'Setting up HyperFrames (first time only)';
    await run(npx, ['--yes', 'hyperframes@latest', 'init', 'hyperframes-title', '--non-interactive', '--skip-skills', '--skip-transcribe', '--resolution', height > width ? 'portrait' : 'landscape'], { cwd: WORK });
  }
  await fsp.writeFile(path.join(proj, 'index.html'), html, 'utf8');
  j.note = 'Rendering'; j.progress = .1;
  await run(npx, ['--yes', 'hyperframes@latest', 'render', '--format', 'webm', '--output', 'studio-title.webm', '--quality', 'high'], { cwd: proj,
    onLine: l => { const m = l.match(/(\d{1,3})%/); if (m) j.progress = Math.min(.98, .1 + .88 * +m[1] / 100); } });
  const out = path.join(j.dir, 'title.webm');
  await fsp.rename(path.join(proj, 'studio-title.webm'), out).catch(async () => { await fsp.copyFile(path.join(proj, 'studio-title.webm'), out); });
  j.file = out;
}

/* ---------------- http ---------------- */
function cors(req, res) {
  const o = req.headers.origin || '';
  if (o && ALLOWED.some(r => r.test(o))) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('Access-Control-Expose-Headers', 'X-File-Name');
    return true;
  }
  return !o; // no Origin header: a direct visit from this PC (e.g. opening /health in a tab)
}
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
const readJSON = req => new Promise((ok, bad) => { let b = ''; req.on('data', c => { b += c; if (b.length > 5e6) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { bad(e); } }); });
const saveBody = (req, file) => new Promise((ok, bad) => { const w = fs.createWriteStream(file); req.pipe(w); w.on('finish', ok); w.on('error', bad); req.on('error', bad); });

const server = http.createServer(async (req, res) => {
  if (!cors(req, res)) { res.writeHead(403); return res.end('This helper only answers the Studio page'); }
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const u = new URL(req.url, 'http://127.0.0.1');
  const parts = u.pathname.split('/').filter(Boolean);
  try {
    if (req.method === 'GET' && u.pathname === '/health') {
      detect();
      return json(res, 200, { ok: true, version: VERSION, dir: HERE, tools: { ytdlp: !!TOOLS.ytdlp, ffmpeg: !!TOOLS.ffmpeg, whisper: !!TOOLS.whisper, hyperframes: !!TOOLS.hyperframes }, model: TOOLS.whisper ? path.basename(TOOLS.whisper.model) : null });
    }
    if (parts[0] === 'jobs' && parts[1]) {
      const j = jobs.get(parts[1]); if (!j) return json(res, 404, { error: 'No such job' });
      if (!parts[2]) return json(res, 200, { id: j.id, state: j.state, progress: j.progress, note: j.note, error: j.error });
      if (parts[2] === 'result') return json(res, 200, j.result || {});
      if (parts[2] === 'file') {
        if (!j.file) return json(res, 404, { error: 'No file' });
        const st = fs.statSync(j.file);
        res.writeHead(200, { 'Content-Type': /\.webm$/i.test(j.file) ? 'video/webm' : 'video/mp4', 'Content-Length': st.size, 'X-File-Name': encodeURIComponent(path.basename(j.file)) });
        return fs.createReadStream(j.file).pipe(res);
      }
    }
    if (req.method === 'POST') {
      const need = { '/download': 'ytdlp', '/convert': 'ffmpeg', '/transcribe': 'whisper', '/hyperframes': 'hyperframes' }[u.pathname];
      if (!need) return json(res, 404, { error: 'Unknown' });
      detect(); if (!TOOLS[need]) return json(res, 400, { error: `${need} is not installed. Run setup.bat.` });
      const j = newJob(u.pathname.slice(1));
      if (u.pathname === '/download') { const body = await readJSON(req); guard(j, () => download(j, body)); }
      else if (u.pathname === '/hyperframes') { const body = await readJSON(req); guard(j, () => hyperframes(j, body)); }
      else if (u.pathname === '/convert') { const ext = (path.extname(u.searchParams.get('name') || '') || '.mov').replace(/[^.\w]/g, ''); const inp = path.join(j.dir, 'input' + ext); await saveBody(req, inp); guard(j, () => convert(j, inp)); }
      else if (u.pathname === '/transcribe') { const inp = path.join(j.dir, 'speech.wav'); await saveBody(req, inp); guard(j, () => transcribe(j, inp, u.searchParams.get('lang') || 'auto')); }
      return json(res, 200, { id: j.id });
    }
    json(res, 404, { error: 'Not found' });
  } catch (e) { json(res, 500, { error: String(e.message || e) }); }
});

// tidy jobs older than two days
for (const d of fs.readdirSync(JOBS)) { try { const p = path.join(JOBS, d); if (Date.now() - fs.statSync(p).mtimeMs > 2 * 864e5) fs.rmSync(p, { recursive: true, force: true }); } catch (e) {} }

server.listen(PORT, '127.0.0.1', () => {
  const t = TOOLS, mark = v => v ? 'ready' : 'missing';
  console.log(`\n  Studio helper ${VERSION} is running. Keep this window open while you edit.\n`);
  console.log(`  yt-dlp       ${mark(t.ytdlp)}`);
  console.log(`  FFmpeg       ${mark(t.ffmpeg)}`);
  console.log(`  whisper.cpp  ${mark(t.whisper)}${t.whisper ? '  (' + path.basename(t.whisper.model) + ')' : ''}`);
  console.log(`  HyperFrames  ${t.hyperframes ? 'ready' : nodeOk() ? 'needs FFmpeg' : 'needs Node.js 22.19 or newer'}`);
  console.log(`\n  Files are kept in ${WORK}\n  Open Studio: https://njiya.github.io/gig-tracker/studio/#/settings\n`);
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy: the helper is probably already running in another window.` : e); });
