// Dompet service worker: shows push notifications and opens the app when one is tapped.
const CACHE = 'dompet-app-v18';
const CORE = ['./', 'index.html', 'config.js', '../hub/session.js', 'catkit.js', 'malam.css', 'icons.js', 'scene.js', 'sky.js', 'fonts/instrument-serif-latin-400-normal.woff2', 'fonts/figtree-latin-400-normal.woff2', 'fonts/figtree-latin-500-normal.woff2', 'fonts/figtree-latin-600-normal.woff2', 'fonts/figtree-latin-700-normal.woff2', 'fonts/geist-mono-latin-400-normal.woff2', 'fonts/geist-mono-latin-500-normal.woff2', 'manifest.webmanifest', 'icons/icon-192.png', 'art/hotpot.svg', 'art/coffee.svg', 'art/food.svg', 'art/sneaker.svg', 'art/cafe.svg', 'art/snacks.svg', 'art/selfie.svg'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('dompet-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

// App files: network first (so updates arrive right away), saved copy when offline.
// Libraries from the CDN: saved copy first. Supabase and Google requests are never cached.
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), same = u.origin === self.location.origin, cdn = /(^|\.)(jsdelivr\.net|cdnjs\.cloudflare\.com)$/.test(u.hostname);
  if (cdn) { e.respondWith(caches.open(CACHE).then(async c => (await c.match(r)) || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))); return; }
  if (!same) return;
  e.respondWith(fetch(r).then(res => { if (res.ok && !u.search) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })
    .catch(async () => (await caches.match(r, {ignoreSearch: true})) || (r.mode === 'navigate' ? (await caches.match('index.html')) || (await caches.match('./')) : Response.error())));
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {body: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.title || 'Dompet', {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: d.tag || undefined,
    data: {url: d.url || './'}
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    for (const w of wins) { // Home, Mail and the others share this address: only reuse a Dompet window
      if ('focus' in w && w.url.startsWith(self.registration.scope)) { try { await w.navigate(url); } catch (err) {} return w.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});
