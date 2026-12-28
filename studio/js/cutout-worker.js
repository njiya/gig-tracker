// Runs the cut-out model away from the page, so the page never freezes. See vendor/cutout/README.md.
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const MODEL = new URL('../vendor/cutout/isnet-general-use.int8.onnx', import.meta.url).href;
const SIZE = 1024, CACHE = 'studio-cutout-1';
let ready = null;

async function modelBytes() {
  let cache = null; try { cache = await caches.open(CACHE); } catch (e) {}
  const hit = cache && await cache.match(MODEL); if (hit) return hit.arrayBuffer();
  const r = await fetch(MODEL); if (!r.ok) throw new Error('The cut-out tool could not be downloaded');
  const total = +r.headers.get('content-length') || 46e6, rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; postMessage({ step: 'download', p: Math.min(1, got / total) }); }
  const blob = new Blob(parts);
  if (cache) try { await cache.put(MODEL, new Response(blob)); } catch (e) {}
  return blob.arrayBuffer();
}
async function load() {
  const [bytes, ort] = await Promise.all([modelBytes(), import(ORT + 'ort.wasm.min.mjs')]);
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = ORT;
  return { ort, se: await ort.InferenceSession.create(bytes) };
}
onmessage = async ({ data: { id, pix } }) => {
  try {
    ready = ready || load(); let k; try { k = await ready; } catch (e) { ready = null; throw e; }
    postMessage({ step: 'cut' });
    const n = SIZE * SIZE, x = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = pix[i * 4 + c] / 255 - .5;
    const out = await k.se.run({ [k.se.inputNames[0]]: new k.ort.Tensor('float32', x, [1, 3, SIZE, SIZE]) }, [k.se.outputNames[0]]);
    const m = out[k.se.outputNames[0]].data; let lo = Infinity, hi = -Infinity;
    for (const v of m) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const a = new Uint8ClampedArray(n), d = hi - lo || 1;
    // Pull the edge in slightly, so no thin line of the table shows around the plate
    for (let i = 0; i < n; i++) { const t = Math.max(0, Math.min(1, ((m[i] - lo) / d - .3) / .55)); a[i] = t * t * (3 - 2 * t) * 255; }
    postMessage({ id, mask: hi < .3 ? null : a }, [a.buffer]);
  } catch (e) { postMessage({ id, error: e.message || String(e) }); }
};
