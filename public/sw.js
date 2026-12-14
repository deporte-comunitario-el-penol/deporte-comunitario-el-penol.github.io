/*
 * Service worker de Deporte Comunitario El Peñol (research D7). Sin dependencias.
 * - Precache del "app shell".
 * - HTML y /data/: network-first con respaldo en caché (modo sin conexión, FR-020).
 * - /_astro/, /icons/, /media/: cache-first (nombres con hash o estables).
 */
const VERSION = 'v2';
const SHELL = `shell-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const SHELL_URLS = ['./', './torneos/', './instalar/', './manifest.webmanifest', './icons/icon-192.png', './favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_URLS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL, PAGES, ASSETS]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = (await cache.match(request, { ignoreSearch: true })) || (await caches.match(request, { ignoreSearch: true }));
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const home = await caches.match(new URL('./', self.registration.scope).href);
      if (home) return home;
    }
    throw err;
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(ASSETS)).put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (/^(_astro|icons|media)\//.test(path)) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === 'navigate' || path.startsWith('data/') || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(networkFirst(request));
  }
});
