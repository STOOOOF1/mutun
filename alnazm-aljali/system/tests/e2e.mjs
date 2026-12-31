// اختبار شامل في متصفح حقيقي (Playwright/Chromium).
// الاستخدام: npm run build && (خادم على dist) && node tests/e2e.mjs [baseUrl]
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const BASE = process.argv[2] || 'http://localhost:4173/';
const OUT = new URL('../docs/screens/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const results = [];
const metrics = {};
const step = async (name, fn) => {
  try { await fn(); results.push(['✓', name]); console.log('✓', name); }
  catch (e) { results.push(['✗', name, e.message]); console.error('✗', name, e); throw e; }
};

const readState = async (page) => { await page.waitForTimeout(600); return page.evaluate(() => new Promise((res, rej) => {
  const r = indexedDB.open('rahlati', 1);
  r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('state'); g.onsuccess = () => res(g.result); g.onerror = () => rej(g.error); };
  r.onerror = () => rej(r.error);
})); };
const todayOf = (page) => page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
const visibleVerses = (page) => page.evaluate(() => {
  window.scrollBy(0, 700);
  const barH = document.querySelector('.appbar')?.getBoundingClientRect().bottom ?? 0;
  const tb = document.querySelector('.toolbar');
  const top = Math.max(barH, tb ? tb.getBoundingClientRect().bottom : 0);
  return [...document.querySelectorAll('.vr[data-id]')].filter((el) => { const r = el.getBoundingClientRect(); return r.top >= top - 2 && r.bottom <= window.innerHeight + 2; }).length;
});

const browser = await chromium.launch();
const errors = [];
const watch = (page, tag) => { page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`)); page.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag} console: ${m.text()}`); }); };

// ---------- السياق الأول: حاسوب ----------
const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, locale: 'ar-SA', timezoneId: 'Asia/Riyadh' });
const A = await ctxA.newPage();
watch(A, 'A');
await A.goto(BASE);

await step('الإعداد الأول كاملًا', async () => {
  await A.getByLabel('ما اسمك يا طالب العلم؟').fill('عبد الله');
  await A.getByRole('button', { name: /التالي/ }).click();
  await A.getByLabel('ما سبق حفظه (إن وجد)').fill('1-8');
  await A.getByText('سيُسجَّل').waitFor();
  await A.getByRole('button', { name: /التالي/ }).click();
  assert.equal(await A.getByRole('button', { name: 'الجمعة', exact: true }).getAttribute('aria-pressed'), 'false');
  await A.getByRole('button', { name: /التالي/ }).click();
  await A.getByText('معاينة الخطة').waitFor();
  assert.equal((await A.locator('.panel-quiet .grid3 b').first().innerText()).trim(), '881');
  await A.getByRole('button', { name: /التالي/ }).click();
  await A.getByRole('button', { name: 'ابدأ الرحلة' }).click();
  await A.getByRole('heading', { name: /أهلًا بك يا عبد الله/ }).waitFor();
  await A.waitForTimeout(1200);
  await A.screenshot({ path: OUT + 'desktop-01-home.png' });
});

await step('قائمة التبويبات تُخفى وتُظهر (حاسوب)', async () => {
  const nav = A.locator('#tabs');
  assert.ok(await nav.isVisible());
  await A.getByRole('button', { name: 'إخفاء قائمة التبويبات' }).click();
  await A.waitForTimeout(300);
  assert.ok(!(await nav.isVisible()));
  const st = await readState(A);
  assert.equal(st.settings.navPinned, false);
  await A.screenshot({ path: OUT + 'desktop-02-nav-hidden.png' });
  await A.getByRole('button', { name: 'إظهار قائمة التبويبات' }).click();
  await A.waitForTimeout(300);
  assert.ok(await nav.isVisible());
});

let wirdIds = [];
await step('حفظ ورد اليوم كاملًا', async () => {
  const st = await readState(A);
  const today = await todayOf(A);
  const day = st.plan.days.find((d) => d.date >= today);
  wirdIds = day.ids;
  await A.goto(BASE + (day.date === today ? '#wird-' : '#read-') + day.ids[0]);
  await A.locator('.vr').first().waitFor();
  for (const id of wirdIds) await A.locator(`#verse-${id} .st-btn.s2`).click();
  const st2 = await readState(A);
  for (const id of wirdIds) assert.ok(st2.verses[id]?.st >= 2, id + ' غير محفوظ');
});

await step('تكبير الخط وتصغيره وحفظ الاختيار', async () => {
  await A.goto(BASE + '#read-v009');
  await A.locator('#verse-v009').waitFor();
  const size = () => A.locator('#verse-v009 .vtext').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const s0 = await size();
  await A.getByRole('button', { name: 'تكبير الخط' }).click();
  await A.getByRole('button', { name: 'تكبير الخط' }).click();
  const s1 = await size();
  assert.ok(s1 > s0 * 1.15, `لم يكبر الخط: ${s0} → ${s1}`);
  await A.getByRole('button', { name: 'تصغير الخط' }).click();
  await A.getByRole('button', { name: 'تصغير الخط' }).click();
  await A.getByRole('button', { name: 'تصغير الخط' }).click();
  const s2 = await size();
  assert.ok(s2 < s0, `لم يصغر الخط: ${s0} → ${s2}`);
  const st = await readState(A);
  assert.ok(Math.abs(st.settings.fontScale - 0.9) < 0.001, 'حجم الخط لم يُحفظ: ' + st.settings.fontScale);
  await A.reload();
  await A.locator('#verse-v009').waitFor();
  assert.ok(Math.abs((await size()) - s2) < 0.5, 'حجم الخط لم يبق بعد إعادة التحميل');
  await A.locator('.fontctl output').click(); // إعادة الحجم الافتراضي
  await A.waitForTimeout(200);
  assert.ok(Math.abs((await size()) - s0) < 0.5);
});

await step('كثافة العرض: عدد الأبيات في الشاشة (حاسوب)', async () => {
  await A.goto(BASE + '#read-v009');
  await A.locator('#verse-v009').waitFor();
  await A.evaluate(() => window.scrollTo(0, 0));
  await A.waitForTimeout(500);
  metrics.desktopBab = await visibleVerses(A); // محدود بعدد أبيات الباب
  await A.screenshot({ path: OUT + 'desktop-03-read.png' });
});

await step('المنظومة كاملة: كل الأبيات في صفحة واحدة والانتقال إلى باب', async () => {
  await A.goto(BASE + '#whole');
  await A.locator('.vr').first().waitFor();
  const counts = await A.evaluate(() => ({ v: document.querySelectorAll('.vr[data-id^="v"]').length, r: document.querySelectorAll('.vr[data-id^="r"]').length, a: document.querySelectorAll('.vr[data-id^="a"]').length }));
  assert.deepEqual(counts, { v: 889, r: 74, a: 8 });
  await A.waitForTimeout(500);
  metrics.desktopWhole = await visibleVerses(A);
  await A.screenshot({ path: OUT + 'desktop-04-whole.png' });
  const zakah = await A.locator('select[aria-label="الانتقال إلى باب"] option', { hasText: 'كتاب الزكاة' }).first().getAttribute('value').catch(() => null);
  const target = zakah ?? await A.locator('select[aria-label="الانتقال إلى باب"] optgroup').nth(3).locator('option').first().getAttribute('value');
  await A.getByLabel('الانتقال إلى باب').selectOption(target);
  await A.waitForTimeout(700);
  const y = await A.evaluate(() => window.scrollY);
  assert.ok(y > 2000, 'لم يحدث الانتقال: ' + y);
  await A.getByRole('button', { name: 'إظهار الإحمرار' }).click();
  assert.equal(await A.locator('.vr[data-id^="r"]').count(), 0);
  await A.getByRole('button', { name: 'إظهار الإحمرار' }).click();
});

await step('وضع الحفظ المركّز وإخفاء العجز', async () => {
  await A.goto(BASE + '#read-v020');
  await A.locator('#verse-v020').waitFor();
  await A.getByRole('button', { name: /حفظ مركّز|تركيز/ }).click();
  await A.getByLabel('وضع الإخفاء').selectOption('ajz');
  await A.locator('.focus-card .hidden-part').first().waitFor();
  await A.waitForTimeout(500);
  await A.screenshot({ path: OUT + 'desktop-05-focus.png' });
  await A.locator('.focus-card .hidden-part').first().click();
  await A.keyboard.press('ArrowLeft');
});

await step('إضافة ملاحظة بالضغط على رقم البيت', async () => {
  await A.goto(BASE + '#read-v009');
  await A.locator('#verse-v009').waitFor();
  await A.locator('#verse-v009 .vn').click();
  await A.getByLabel('ملاحظة على البيت').fill('الماء ثلاثة أقسام: طهور وطاهر ونجس');
  await A.getByRole('button', { name: 'إضافة الملاحظة' }).click();
  await A.getByRole('button', { name: 'متقن' }).click();
  await A.keyboard.press('Escape');
  const st = await readState(A);
  assert.equal(st.notes.length, 1);
  assert.equal(st.verses.v009.st, 3);
});

await step('الاستكمال بعد إعادة التحميل', async () => {
  const before = await readState(A);
  await A.reload();
  await A.waitForTimeout(800);
  const after = await readState(A);
  assert.deepEqual(after.verses, before.verses);
  await A.goto(BASE + '#home');
  await A.getByRole('button', { name: /تابع من حيث توقفت/ }).waitFor();
});

await step('تعديل الخطة دون مسّ المحفوظ', async () => {
  await A.goto(BASE + '#plan');
  await A.getByLabel('عدد الأبيات يوميًا').fill('10');
  await A.getByRole('button', { name: 'معاينة الخطة الجديدة' }).click();
  await A.getByText('معاينة الخطة', { exact: true }).waitFor();
  await A.getByRole('button', { name: 'اعتماد الخطة' }).click();
  const st = await readState(A);
  const memo = Object.entries(st.verses).filter(([, v]) => v.st >= 2).map(([k]) => k);
  const today = await todayOf(A);
  const future = st.plan.days.filter((d) => d.date >= today).flatMap((d) => d.ids);
  assert.ok(!future.some((id) => memo.includes(id)), 'جُدول بيت محفوظ');
  assert.equal(memo.length, 8 + wirdIds.length);
});

await step('إضافة إجازة مع معاينة الأثر', async () => {
  await A.goto(BASE + '#prefs');
  await A.getByRole('button', { name: 'إضافة الإجازة' }).click();
  await A.getByText('الختم بعد التعديل').waitFor();
  await A.getByRole('button', { name: 'اعتماد' }).click();
  const st = await readState(A);
  assert.equal(st.exclusions.ranges.length, 1);
  const r = st.exclusions.ranges[0];
  assert.ok(!st.plan.days.some((d) => d.date >= r.from && d.date <= r.to));
});

await step('التقويم والمراجعة والإحصاءات', async () => {
  await A.goto(BASE + '#calendar');
  await A.locator('.cal-d').first().waitFor();
  await A.goto(BASE + '#review');
  await A.getByRole('button', { name: 'كل المحفوظ' }).click();
  await A.getByRole('button', { name: /ابدأ المراجعة/ }).click();
  await A.getByRole('button', { name: /راجعت، ثابت/ }).click();
  await A.goto(BASE + '#stats');
  await A.waitForTimeout(800);
  const st = await readState(A);
  assert.ok(st.events.some((e) => e.t === 'review'));
});

let exported = '';
let stateA;
await step('تصدير «تحميل إنجازاتي»', async () => {
  await A.goto(BASE + '#prefs');
  const [dl] = await Promise.all([A.waitForEvent('download'), A.getByRole('button', { name: 'تحميل إنجازاتي' }).click()]);
  const path = OUT + '../export-sample.md';
  await dl.saveAs(path);
  exported = readFileSync(path, 'utf8');
  assert.match(dl.suggestedFilename(), /^rahlati-nazm-jali-\d{4}-\d{2}-\d{2}\.md$/);
  assert.ok(exported.includes('# سجل إنجاز: عبد الله'));
  stateA = await readState(A);
  assert.ok(stateA.lastExportAt);
});

// ---------- السياق الثاني: جوال نظيف ----------
const ctxB = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh', deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const B = await ctxB.newPage();
watch(B, 'B');
await step('استيراد الملف في متصفح آخر من شاشة الترحيب', async () => {
  await B.goto(BASE);
  await B.getByText('لديك ملف إنجازات من جهاز آخر؟').waitFor();
  await B.locator('[data-testid="import-file"]').first().setInputFiles({ name: 'export.md', mimeType: 'text/markdown', buffer: Buffer.from(exported, 'utf8') });
  await B.getByText('ملخص ما سيُستعاد').waitFor();
  await B.getByRole('button', { name: 'استعادة' }).click();
  await B.locator('.vr').first().waitFor();
});
await step('مطابقة البيانات قبل النقل وبعده', async () => {
  const sB = await readState(B);
  const env = JSON.parse(exported.split('```json')[1].split('```')[0]);
  const bWithoutImport = { ...sB, events: sB.events.filter((e) => e.t !== 'import') };
  assert.deepEqual(bWithoutImport, env.state);
  for (const k of ['profile', 'settings', 'exclusions', 'plan', 'verses', 'notes', 'last']) assert.deepEqual(sB[k], stateA[k], 'اختلاف في ' + k);
});
await step('رفض ملف معدّل', async () => {
  await B.goto(BASE + '#prefs');
  const bad = exported.replace('"st": 3', '"st": 1');
  await B.locator('[data-testid="import-file"]').first().setInputFiles({ name: 'bad.md', mimeType: 'text/markdown', buffer: Buffer.from(bad, 'utf8') });
  await B.getByText('تعذر الاستيراد').waitFor();
  await B.getByText(/بصمة التحقق/).waitFor();
  await B.keyboard.press('Escape');
});

await step('قائمة التبويبات على الجوال: تُفتح فوق الصفحة وتُغلق', async () => {
  await B.goto(BASE + '#home');
  await B.waitForTimeout(400);
  const nav = B.locator('#tabs');
  assert.ok(!(await nav.isVisible()));
  await B.getByRole('button', { name: 'إظهار قائمة التبويبات' }).click();
  await B.waitForTimeout(400);
  assert.ok(await nav.isVisible());
  await B.screenshot({ path: OUT + 'mobile-01-drawer.png' });
  await B.getByRole('link', { name: /المنظومة كاملة/ }).click();
  await B.waitForTimeout(500);
  assert.ok(!(await nav.isVisible()));
  assert.ok(B.url().endsWith('#whole'));
});

await step('كثافة العرض على الجوال', async () => {
  await B.goto(BASE + '#whole');
  await B.locator('.vr').first().waitFor();
  await B.evaluate(() => window.scrollTo(0, 0));
  await B.waitForTimeout(500);
  metrics.mobileStacked = await visibleVerses(B);
  await B.screenshot({ path: OUT + 'mobile-02b-whole.png' });
  await B.goto(BASE + '#read-v020');
  await B.locator('#verse-v020').waitFor();
  await B.evaluate(() => window.scrollTo(0, 0));
  await B.waitForTimeout(400);
  await B.screenshot({ path: OUT + 'mobile-02-read.png' });
  await B.goto(BASE + '#prefs');
  await B.getByRole('button', { name: 'متقابلان دائمًا' }).click();
  await B.goto(BASE + '#whole');
  await B.locator('.vr').first().waitFor();
  await B.getByRole('button', { name: 'تصغير الخط' }).click();
  await B.getByRole('button', { name: 'تصغير الخط' }).click();
  await B.waitForTimeout(500);
  metrics.mobileSideSmall = await visibleVerses(B);
  await B.screenshot({ path: OUT + 'mobile-03-whole-side.png' });
  await B.locator('.fontctl output').click();
  await B.goto(BASE + '#prefs');
  await B.getByRole('button', { name: 'تلقائي', exact: true }).first().click();
});

await step('صور الجوال وغياب التمرير الأفقي في كل الأقسام', async () => {
  for (const [r, n] of [['home', '04-home'], ['wird', '05-wird'], ['whole', '06-whole'], ['plan', '07-plan'], ['calendar', '08-calendar'], ['review', '09-review'], ['stats', '10-stats'], ['prefs', '11-prefs'], ['appendix', '12-appendix'], ['notes', '13-notes']]) {
    await B.goto(BASE + '#' + r);
    await B.waitForTimeout(600);
    const over = await B.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 1, `تمرير أفقي في ${r}: ${over}px`);
    await B.screenshot({ path: OUT + `mobile-${n}.png` });
  }
  await B.goto(BASE + '#read-v020');
  await B.getByRole('button', { name: /حفظ مركّز|تركيز/ }).click();
  await B.waitForTimeout(600);
  const overF = await B.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overF <= 1, `تمرير أفقي في وضع التركيز: ${overF}px`);
  await B.screenshot({ path: OUT + 'mobile-14-focus.png' });
});
await step('الوضع الليلي', async () => {
  await B.emulateMedia({ colorScheme: 'dark' });
  await B.goto(BASE + '#whole-v009');
  await B.waitForTimeout(900);
  await B.screenshot({ path: OUT + 'mobile-15-dark-whole.png' });
});

await browser.close();
console.log('\nكثافة العرض (أبيات كاملة ظاهرة في الشاشة):', metrics);
console.log('أخطاء الصفحة:', errors.length ? errors : 'لا شيء');
console.log(`${results.filter((r) => r[0] === '✓').length}/${results.length} نجحت`);
if (errors.length) process.exit(1);
