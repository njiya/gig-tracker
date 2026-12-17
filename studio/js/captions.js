// Auto-captions with Whisper: whisper.cpp in the PC helper when it's running, otherwise Whisper in the browser.
import { mixAudio } from './render.js';
import { helper } from './helper.js';
import { uid } from './ui.js';

const TF_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

/** 16 kHz mono samples of the main track's sound */
export async function speechSamples(doc) {
  const buf = await mixAudio(doc, 16000, 1, true);
  return buf.getChannelData(0);
}
export function wav(samples, rate = 16000) {
  const b = new ArrayBuffer(44 + samples.length * 2), v = new DataView(b);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) { const s = Math.max(-1, Math.min(1, samples[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return new Blob([b], { type: 'audio/wav' });
}

/** Returns words [{start,end,text}] */
export async function transcribe(doc, { lang = 'auto', onProgress } = {}) {
  onProgress && onProgress(0.02, 'Collecting the sound');
  const samples = await speechSamples(doc);
  if (!samples.length || samples.every(x => Math.abs(x) < 1e-4)) throw new Error('No speech found: the clips on the timeline have no sound');
  if (helper.has('whisper')) {
    onProgress && onProgress(0.1, 'Whisper on your PC');
    const { id } = await helper.start('/transcribe?lang=' + lang, wav(samples), true);
    await helper.wait(id, (p, note) => onProgress && onProgress(.1 + p * .85, note || 'Whisper on your PC'));
    const r = await helper.result(id);
    return r.words || [];
  }
  return browserWhisper(samples, lang, onProgress);
}

let asrP = null;
async function browserWhisper(samples, lang, onProgress) {
  onProgress && onProgress(0.05, 'Loading Whisper in the browser (first time is about 80 MB)');
  if (!asrP) asrP = (async () => {
    const tf = await import(TF_URL);
    tf.env.allowLocalModels = false;
    const opts = { dtype: 'q8', progress_callback: d => { if (d.status === 'progress' && onProgress) onProgress(.05 + .3 * (d.progress || 0) / 100, 'Downloading the speech model'); } };
    try { return await tf.pipeline('automatic-speech-recognition', 'onnx-community/whisper-base_timestamped', opts); }
    catch (e) { console.warn(e); return await tf.pipeline('automatic-speech-recognition', 'Xenova/whisper-base', opts); }
  })().catch(e => { asrP = null; throw e; });
  const asr = await asrP;
  onProgress && onProgress(0.4, 'Listening (this can take a minute)');
  const o = { chunk_length_s: 30, stride_length_s: 5, return_timestamps: 'word' };
  if (lang && lang !== 'auto') { o.language = lang === 'id' ? 'indonesian' : lang === 'en' ? 'english' : lang; o.task = 'transcribe'; }
  let out;
  try { out = await asr(samples, o); }
  catch (e) { o.return_timestamps = true; out = await asr(samples, o); }
  const chunks = out.chunks || [];
  return chunks.map(c => ({ start: c.timestamp[0] ?? 0, end: c.timestamp[1] ?? (c.timestamp[0] + 1), text: c.text.trim() })).filter(w => w.text);
}

/** Group words into short on-screen captions (about 2–4 seconds, a few words each). */
export function toCaptions(words, { maxWords = 4, maxDur = 3.2, lower = true } = {}) {
  const out = []; let cur = null;
  const flush = () => { if (cur) { out.push({ id: uid('c'), start: cur.start, dur: Math.max(.4, cur.end - cur.start), text: cur.words.join(' ') }); cur = null; } };
  for (const w of words) {
    // longer segments (no word timing) are split evenly
    const parts = w.text.split(/\s+/).filter(Boolean);
    const step = (w.end - w.start) / Math.max(1, parts.length);
    parts.forEach((p, i) => {
      const ws = { start: w.start + i * step, end: w.start + (i + 1) * step, text: lower ? p.toLowerCase() : p };
      if (cur && (cur.words.length >= maxWords || ws.end - cur.start > maxDur || ws.start - cur.end > .7)) flush();
      if (!cur) cur = { start: ws.start, end: ws.end, words: [] };
      cur.words.push(ws.text.replace(/[.,!?]+$/, m => m === '?' ? '?' : '')); cur.end = ws.end;
      if (/[.!?]$/.test(p)) flush();
    });
  }
  flush();
  // keep captions from overlapping
  for (let i = 0; i < out.length - 1; i++) out[i].dur = Math.min(out[i].dur, Math.max(.3, out[i + 1].start - out[i].start));
  return out;
}
