// Offline shell. Bump VERSION whenever files change.
const VERSION = 'hotel-v12';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'sync.js', 'rings.js', 'config.js', 'manifest.webmanifest', 'fonts/rethink-sans.woff2', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('hotel-') && x !== VERSION).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const keep = (res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return res; };
  if (url.origin === location.origin) e.respondWith(fetch(req, { cache: 'no-cache' }).then(keep).catch(() => caches.match(req).then((r) => r || caches.match('index.html'))));
  else if (url.hostname === 'cdn.jsdelivr.net') e.respondWith(caches.match(req).then((r) => r || fetch(req).then(keep)));
});
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* show the default */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Hotel Mamá', { body: d.body || '', icon: 'icons/icon-192.png', tag: d.tag, renotify: !!d.tag }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => l[0] ? l[0].focus() : clients.openWindow(self.registration.scope)));
});
