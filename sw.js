// Home service worker: only shows reminders (push) and opens the page when one is tapped.
// It doesn't cache or touch any page, so Studio, Mail, 2027 and Dompet load exactly as before.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {body: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.title || 'Home', {
    body: d.body || '', icon: 'hub/icon-192.png', badge: 'hub/icon-192.png', tag: d.tag || undefined, data: {url: d.url || './'}
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    for (const w of wins) if ('focus' in w && w.url.startsWith(self.registration.scope) && !/\/(studio|planner|surat|dompet|classic)\//.test(w.url)) { try { await w.navigate(url); } catch (err) {} return w.focus(); }
    return self.clients.openWindow(url);
  })());
});
