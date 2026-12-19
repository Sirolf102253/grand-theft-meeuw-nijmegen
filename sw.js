// A small service worker, so the game can be put on the home screen as an app.
// Pages and code always come from the network first (so you get the newest version);
// the last copy is kept for when you are offline. The map data is not cached here.
const CACHE = 'gtm-shell-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET' || url.origin !== location.origin) return;
  if (!(r.mode === 'navigate' || /\.(js|html|webmanifest|png|glb)$/.test(url.pathname))) return;
  e.respondWith(fetch(r).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); }
    return res;
  }).catch(() => caches.match(r)));
});
