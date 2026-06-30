const CACHE = 'misubi-v3';
const PRECACHE = [
  '/',
  '/manifest.json',
  '/misubi-logo.png',
  '/api/metro/stations',
  '/api/metro/lines',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async (url) => {
      try { await cache.add(url); } catch (_) { /* skip */ }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Cache-first for metro data and static assets (full offline)
  if (
    url.pathname.startsWith('/api/metro/') ||
    url.pathname === '/' ||
    url.pathname === '/manifest.json' ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css')
  ) {
    e.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) {
        // refresh in background
        fetch(req).then((res) => caches.open(CACHE).then((c) => c.put(req, res.clone()))).catch(() => {});
        return cached;
      }
      try {
        const res = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put(req, res.clone());
        return res;
      } catch (e) {
        return new Response(JSON.stringify({ offline: true, error: 'No network' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
      }
    })());
    return;
  }

  // Network-first, fall back to cache for chat / dynamic
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      const cache = await caches.open(CACHE);
      cache.put(req, res.clone());
      return res;
    } catch (e) {
      const cached = await caches.match(req);
      return cached || new Response(JSON.stringify({ offline: true }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    }
  })());
});
