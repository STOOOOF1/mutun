// Service Worker: يتيح العمل دون اتصال بعد أول زيارة.
// التنقل: الشبكة أولًا ثم المخزن. الملفات الثابتة: المخزن أولًا.
const CACHE = 'rahlati-2ae4ebbefa';
const FILES = ["./","index.html","assets/app-3PD4WGNS.js","assets/app-D27KLDOO.css","manifest.webmanifest","icon.svg","fonts/Amiri-Bold.woff","fonts/Amiri-Regular.woff","fonts/Tajawal-Bold.woff","fonts/Tajawal-Medium.woff","fonts/Tajawal-Regular.woff"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put('index.html', cp)); return r; }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return r; })));
});
