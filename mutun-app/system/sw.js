// يحفظ ملفات الواجهة في الجهاز لتفتح دون إنترنت. لا يمس طلبات الخادم (api) ولا صفحات الإدارة.
// غيّر رقم النسخة عند كل تحديث للملفات.
const V='mutun-app-1';
const FILES=['./','index.html','app.js','net.js','pages.js','ui.css','fonts.css','login.html','tiptap.js','docx.js','fflate.js','manifest.webmanifest','icons/icon-192.png',
  ...[400,500,700,800].flatMap(w=>['arabic','latin'].map(l=>`fonts/tajawal-${l}-${w}-normal.woff2`))];
const OK=new Set(FILES.map(f=>new URL(f,self.registration.scope).pathname));
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('mutun-app-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!OK.has(u.pathname))return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok&&!r.redirected){const c=r.clone();e.waitUntil(caches.open(V).then(x=>x.put(u.pathname,c)))}return r}).catch(()=>caches.match(u.pathname).then(r=>r||Response.error())));
});
