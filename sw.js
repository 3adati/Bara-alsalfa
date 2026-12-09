/* خدمة التخزين: تجعل اللعبة تعمل بلا إنترنت بعد أول زيارة.
   عند تعديل أي ملف غيّر رقم VERSION ليصل التحديث للاعبين. */
const VERSION = 'bsa-v5';
const FILES = [
  './', './index.html', './manifest.json',
  './css/style.css', './css/animations.css', './css/game.css', './css/v2.css', './css/modes.css', './css/responsive.css',
  './js/storage.js', './js/audio.js', './js/word-library.js', './js/scoring.js', './js/stats.js', './js/install.js', './js/mode-data.js', './js/modes.js', './js/voting.js', './js/game-engine.js',
  './js/navigation.js', './js/local-game.js', './js/ui.js', './js/word-manager.js', './js/effects.js', './js/onboarding.js', './js/app.js',
  './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/icon-maskable-512.png', './assets/icons/apple-touch-icon.png'
];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !fonts) return;
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(r, copy)); }
    return res;
  }).catch(() => hit || (r.mode === 'navigate' ? caches.match('./index.html') : undefined))));
});
