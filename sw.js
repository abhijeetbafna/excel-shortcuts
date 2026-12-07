const CACHE_NAME = 'excel-shortcut-keys-v4';
const ASSETS = [
  './',
  './index.html',
  './404.html',
  './privacy.html',
  './terms.html',
  './LICENSE',
  './favicon.svg',
  './og-image.svg',
  './styles/main.css',
  './manifest.webmanifest',
  './data/shortcuts.js',
  './data/formulas.js',
  './data/locales.js',
  './data/errors.js',
  './js/app.js',
  './js/views.js',
  './js/search.js',
  './js/trainer.js',
  './js/sandbox.js',
  './js/bot.js',
  './js/theme-init.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
