// Service worker: cachar appskalet så att allt utom YouTube fungerar offline.
const VERSION = 'gitarrpasset-v6';
const SHELL = [
  './',
  'index.html',
  'manifest.json',
  'css/app.css',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/maskable.svg',
  'js/app.js',
  'js/storage.js',
  'js/session.js',
  'js/chords.js',
  'js/progressions.js',
  'js/chordsheet.js',
  'js/youtube.js',
  'js/stats.js',
  'js/wakelock.js',
  'js/ui/dom.js',
  'js/audio/engine.js',
  'js/audio/scheduler.js',
  'js/audio/metronome.js',
  'js/audio/backing.js',
  'js/audio/tuner.js',
  'js/components/player.js',
  'js/components/practice.js',
  'js/components/tunerPanel.js',
  'js/views/home.js',
  'js/views/pass.js',
  'js/views/play.js',
  'js/views/songs.js',
  'js/views/chordsView.js',
  'js/views/tunerView.js',
  'js/views/statsView.js',
  'js/views/settings.js',
  'js/update.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // YouTube m.m. går direkt till nätet
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put('index.html', copy));
      return res;
    }).catch(() => caches.match('index.html')));
    return;
  }
  // Cache först, uppdatera i bakgrunden (stale-while-revalidate).
  event.respondWith(caches.open(VERSION).then(async (cache) => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => cached);
    return cached || network;
  }));
});
