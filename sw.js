// Bump this version whenever you change any file, so phones pick up the update.
const CACHE = 'gym-v11';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './js/main.js',
  './js/ui.js',
  './js/db.js',
  './js/state.js',
  './js/exercises.js',
  './js/charts.js',
  './js/editor.js',
  './js/overview.js',
  './js/chinese.js',
  './js/workouts.js',
  './js/routines.js',
  './js/session.js',
  './js/stats.js',
  './js/settings.js',
  './js/dog.js',
  './dog/calm.webp',
  './dog/content.webp',
  './dog/laugh.webp',
  './dog/sad.webp',
  './dog/smile.webp',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    // The first release has no update button, so replace it straight away.
    if (await caches.has('gym-v1')) self.skipWaiting();
  })());
});

self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('gym-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Cache first: works fully offline. Only this app's own files are ever requested.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
