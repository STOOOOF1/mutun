/* تتبع زوار صفحات الهبوط الموحد — ملف واحد لكل الصفحات.
   الاستعمال في أي صفحة داخل مستودع landing-pages:
   <script defer src="../analytics.js"></script>
   يعرف اسم الصفحة من مسارها، ويرسل للوحة الخاصة على t.zarraqai.com.
   مجهول الهوية: لا أسماء، ومعرّف زائر عشوائي محلي فقط. */
(() => {
  'use strict';
  if (!/^https?:$/.test(location.protocol)) return;
  const ENDPOINT = 'https://t.zarraqai.com/track.php';
  const script = document.currentScript;
  const parts = location.pathname.split('/').filter(Boolean);
  const lpIndex = parts.indexOf('landing-pages');
  const page = (script && script.dataset.page)
    || (lpIndex >= 0 && parts[lpIndex + 1] ? parts[lpIndex + 1] : parts[parts.length - 1])
    || 'unknown';
  const test = new URLSearchParams(location.search).has('lp_test');

  const rid = () => (crypto.randomUUID ? crypto.randomUUID()
    : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12));
  let visitor = null, isNew = false;
  try {
    visitor = localStorage.getItem('lp_visitor');
    if (!visitor) { visitor = rid(); localStorage.setItem('lp_visitor', visitor); isNew = true; }
  } catch (_) { visitor = rid(); isNew = true; }
  if (test) visitor = 'test-' + visitor;

  let session = null;
  try {
    const key = 'lp_session_' + page;
    session = sessionStorage.getItem(key);
    if (!session) { session = rid(); sessionStorage.setItem(key, session); }
  } catch (_) { session = rid(); }

  const qs = new URLSearchParams(location.search);
  const utm = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
    if (qs.get(k)) utm[k] = qs.get(k).slice(0, 80);
  }

  let visibleSince = document.visibilityState === 'visible' ? Date.now() : null;
  let visibleMs = 0;
  let maxScroll = 0;
  const durationS = () => Math.round((visibleMs + (visibleSince ? Date.now() - visibleSince : 0)) / 1000);

  function send(event, props) {
    const body = JSON.stringify({
      event, page, title: document.title.slice(0, 120),
      visitor, session, new_visitor: isNew,
      referrer: document.referrer || '',
      props: Object.assign({ duration_s: durationS(), scroll: maxScroll }, utm, props || {})
    });
    try {
      fetch(ENDPOINT, {
        method: 'POST', body, keepalive: true, credentials: 'omit',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }
      }).catch(() => {});
    } catch (_) { /* التتبع لا يعطّل الصفحة أبدًا */ }
  }

  function measureScroll() {
    const doc = document.documentElement;
    const total = Math.max(doc.scrollHeight - innerHeight, 1);
    const pct = Math.min(100, Math.round(100 * (scrollY || doc.scrollTop || 0) / total));
    if (pct > maxScroll) maxScroll = pct;
  }
  addEventListener('scroll', measureScroll, { passive: true });
  measureScroll();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') visibleSince = Date.now();
    else {
      if (visibleSince) visibleMs += Date.now() - visibleSince;
      visibleSince = null;
      send('heartbeat');
    }
  });
  addEventListener('pagehide', () => send('session_end'));
  setInterval(() => { if (document.visibilityState === 'visible') send('heartbeat'); }, 15000);

  let lastClick = 0;
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('a,button,[data-track]');
    if (!el) return;
    const now = Date.now();
    if (now - lastClick < 400) return;
    lastClick = now;
    const label = (el.dataset.track || el.getAttribute('aria-label')
      || (el.textContent || '').trim().replace(/\s+/g, ' ')).slice(0, 80);
    let hrefHost = '';
    if (el.href) { try { hrefHost = new URL(el.href).hostname; } catch (_) {} }
    send('click', { label: label || 'نقرة', href_host: hrefHost });
  }, true);

  send('page_view');
})();
