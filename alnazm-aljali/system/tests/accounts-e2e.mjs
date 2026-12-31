// اختبار حسابات ومزامنة في متصفح حقيقي ضد خادم PHP محلي (مخزن JSON للاختبار).
// الاستخدام: بناء beta، نسخ dist وapi إلى مجلد، php -S localhost:8791 -t المجلد، ثم node tests/accounts-e2e.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const BASE = process.argv[2] || 'http://localhost:8791/';
let pass = 0;
const check = (name, cond) => { assert.ok(cond, name); pass++; console.log('✓', name); };
const browser = await chromium.launch();
const errors = [];
const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); };

// جهاز أول: بوابة الدخول، إنشاء حساب، إكمال التهيئة، حفظ بيت، مزامنة
const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-SA' });
const p1 = await ctx1.newPage(); watch(p1);
await p1.goto(BASE);
await p1.getByRole('button', { name: 'إنشاء حساب', exact: true }).first().click();
await p1.fill('#ac-name', 'طالب الاختبار');
await p1.fill('#ac-user', 'tester1');
await p1.fill('#ac-phone', '0500000001');
await p1.fill('#ac-pass', 'secret123');
await p1.getByRole('button', { name: /إنشاء الحساب ومزامنة/ }).click();
await p1.waitForTimeout(1200);
check('بعد التسجيل تظهر التهيئة', await p1.locator('#onb-name').count() === 1);
await p1.fill('#onb-name', 'طالب الاختبار');
for (let i = 0; i < 4; i++) { await p1.getByRole('button', { name: /التالي/ }).click(); await p1.waitForTimeout(300); }
await p1.getByRole('button', { name: /ابدأ الرحلة/ }).click();
await p1.waitForTimeout(800);
check('دخل المنصة بعد التهيئة', (await p1.locator('.appbar').count()) === 1);
check('لا تنبيه زائر للمسجل', (await p1.getByText('أنت زائر').count()) === 0);
// تعليم أول بيت محفوظًا من ورد اليوم أو الحفظ بالأبواب
await p1.goto(BASE + '#read'); await p1.waitForTimeout(800);
const firstVerse = p1.locator('.vr[data-id]').first();
await firstVerse.click(); await p1.waitForTimeout(500);
const savedBtn = p1.getByRole('button', { name: /محفوظ/ }).first();
if (await savedBtn.count()) await savedBtn.click();
await p1.waitForTimeout(4500); // مهلة المزامنة التلقائية
const me1 = await p1.evaluate(async () => (await (await fetch('api/index.php?action=me')).json()));
check('الجلسة قائمة في الجهاز الأول', me1.user?.username === 'tester1');

// جهاز ثانٍ: دخول بالجوال، يصل التقدم
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-SA' });
const p2 = await ctx2.newPage(); watch(p2);
await p2.goto(BASE);
await p2.fill('#ac-id', '0500000001');
await p2.fill('#ac-pass', 'secret123');
await p2.getByRole('button', { name: 'دخول', exact: true }).click();
await p2.waitForTimeout(2500);
check('الجهاز الثاني دخل دون تهيئة (وصل ملفه)', (await p2.locator('.appbar').count()) === 1 && (await p2.locator('#onb-name').count()) === 0);
const state2 = await p2.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('rahlati', 1);
  r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('state'); g.onsuccess = () => res(g.result); };
}));
check('تقدم الجهاز الأول وصل الثاني', Object.values(state2.verses).some((v) => v.st >= 2));

// زائر: دخول محلي مع تنبيه، ولا جلسة
const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-SA' });
const p3 = await ctx3.newPage(); watch(p3);
await p3.goto(BASE);
await p3.getByRole('button', { name: 'الدخول كزائر' }).click();
await p3.waitForTimeout(600);
check('الزائر يصل التهيئة المحلية', (await p3.locator('#onb-name').count()) === 1);
const me3 = await p3.evaluate(async () => (await (await fetch('api/index.php?action=me')).json()));
check('الزائر بلا جلسة خادم', me3.user === null);
check('لا أخطاء صفحة', errors.length === 0);
await browser.close();
console.log(`\n${pass} ناجح`);
