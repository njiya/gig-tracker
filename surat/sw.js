// Surat service worker: keeps the app shell for offline opening. Mail itself is never cached here.
const CACHE = 'surat-app-v4';
const CORE = ['./', 'index.html', 'config.js', 'calendar.js', '../dompet/dates.js', 'calendar.css', 'hub-theme.css', '../hub/session.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('surat-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
// App files: network first, saved copy when offline. CDN libraries: saved copy first. Google and Supabase: never cached.
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), same = u.origin === self.location.origin, cdn = /(^|\.)jsdelivr\.net$/.test(u.hostname);
  if (cdn) { e.respondWith(caches.open(CACHE).then(async c => (await c.match(r)) || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))); return; }
  if (!same) return;
  e.respondWith(fetch(r).then(res => { if (res.ok && !u.search) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })
    .catch(async () => (await caches.match(r, {ignoreSearch: true})) || (r.mode === 'navigate' ? (await caches.match('index.html')) : Response.error())));
});
