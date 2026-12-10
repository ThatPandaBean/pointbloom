// Keeps the app working offline. Own files: network first, so a new version always wins when online.
// The drawing library comes from jsDelivr at a pinned version, so a saved copy is safe to reuse.
// The AI models are kept by transformers.js itself, so they are left alone here.
const CACHE = 'pointbloom-v1';
const CORE = ['./', 'piece.js', 'depthcut.js', 'gif.js', 'example.jpg', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'fonts/dancing-script.woff2', 'fonts/caveat.woff2', 'fonts/playfair-display.woff2', 'fonts/inter.woff2'];

addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));

// copy the response before the page starts reading it, and keep the worker alive until the copy is stored
const keep = (e, request, response) => {
  if (response.ok && !response.redirected) { const copy = response.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(request, copy))); }
  return response;
};

addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (url.origin === location.origin) {
    e.respondWith(fetch(request).then(r => keep(e, request, r))
      .catch(() => caches.match(request, { ignoreSearch: true }).then(hit => hit || (request.mode === 'navigate' ? caches.match('./') : Response.error()))));
  } else if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.match(request).then(hit => hit || fetch(request).then(r => keep(e, request, r))));
  }
});
