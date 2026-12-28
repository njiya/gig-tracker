// Cuts the food out of a photo, on this device.
let worker = null, seq = 0;
const SIZE = 1024;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** Keep the big shapes and drop stray specks (crumbs, bits of cutlery at the edge). */
function dropSpecks(a, n = SIZE) {
  const seen = new Int32Array(n * n), sizes = [0], stack = new Int32Array(n * n); let label = 0;
  for (let s = 0; s < n * n; s++) {
    if (a[s] < 40 || seen[s]) continue;
    label++; let top = 0, count = 0; stack[top++] = s; seen[s] = label;
    while (top) { const p = stack[--top], x = p % n; count++;
      for (const q of [x ? p - 1 : -1, x < n - 1 ? p + 1 : -1, p - n, p + n]) if (q >= 0 && q < n * n && !seen[q] && a[q] >= 40) { seen[q] = label; stack[top++] = q; } }
    sizes.push(count);
  }
  const big = Math.max(...sizes);
  for (let i = 0; i < n * n; i++) if (a[i] && sizes[seen[i]] < big * .06) a[i] = 0;
  return a;
}

/** img: a canvas. Resolves to a mask canvas of the same size (white, see-through where there is no food), or null when nothing was found. */
export function cutFood(img, onStep = () => {}) {
  worker = worker || new Worker(new URL('./cutout-worker.js', import.meta.url), { type: 'module' });
  const id = ++seq, c = canvas(SIZE, SIZE), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, SIZE, SIZE);
  const pix = x.getImageData(0, 0, SIZE, SIZE).data;
  return new Promise((res, rej) => {
    const w = worker, off = () => { w.removeEventListener('message', on); w.removeEventListener('error', bad); };
    const on = ({ data: d }) => {
      if (d.step) return onStep(d.step, d.p);
      if (d.id !== id) return;
      off();
      if (d.error) return rej(new Error(d.error));
      if (!d.mask) return res(null);
      const a = dropSpecks(d.mask), im = x.createImageData(SIZE, SIZE);
      for (let i = 0; i < a.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = a[i]; }
      x.putImageData(im, 0, 0);
      const out = canvas(img.width, img.height), o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, img.width, img.height);
      res(out);
    };
    const bad = e => { off(); worker = null; rej(new Error(e.message || 'The cut-out tool could not start')); };
    w.addEventListener('message', on); w.addEventListener('error', bad);
    w.postMessage({ id, pix }, [pix.buffer]);
  });
}
