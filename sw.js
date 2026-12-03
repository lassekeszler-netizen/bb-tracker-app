// Service Worker: macht die App offline-fähig.
// Eigene Dateien: erst Netz (immer aktuell), sonst Cache. Schriften & Libraries: Cache zuerst.
const CACHE = 'bbtracker-v5';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/store.js', './js/seed.js', './js/util.js', './js/progress.js', './js/icons.js',
  './js/charts.js', './js/ui.js', './js/nav.js', './js/components.js', './js/rest.js',
  './js/views/home.js', './js/views/food.js', './js/views/addfood.js', './js/views/plan.js',
  './js/views/train.js', './js/views/session.js', './js/views/compare.js', './js/views/workout.js',
  './js/views/checkin.js', './js/views/weekly.js', './js/views/steps.js', './js/views/morning.js', './js/views/settings.js', './js/views/export.js',
  './js/services/off.js', './js/services/scanner.js', './js/services/vision.js', './js/services/excel.js',
  './icons/icon-192.png', './icons/apple-touch-icon.png',
];
const STATIC_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'unpkg.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    // no-cache: beim Server nachfragen statt bis zu 10 Min. alten Browser-Cache zu nehmen –
    // so kommt ein Update gleich beim nächsten Öffnen an.
    const fresh = req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req, { cache: 'no-cache' });
    e.respondWith(
      fresh
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
    );
    return;
  }

  if (STATIC_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })),
    );
  }
});
