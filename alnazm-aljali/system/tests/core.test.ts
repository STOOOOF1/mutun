import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, fromHijri, hijriSupported, toHijri, weekday, fmtHijri, type Day, hijriMonthLength } from '../src/lib/dates';
import { buildByDate, buildDaily, countStudyDays, distribution, isStudyDay, lateIds, makePlan, planFinish, type Unit } from '../src/lib/plan';
import { emptyState, parseRanges, recordReview, scheduleOrder, setStatus, setWeak, unitsToSchedule, upsertNote, applyUndo, compressNums } from '../src/lib/state';
import { buildExport, parseImport, BEGIN, sanitizeState } from '../src/lib/backup';
import { summarize } from '../src/lib/stats';
import { sha256Hex } from '../src/lib/sha256';
import { MAIN, RED, TOTAL_MAIN, search, byId } from '../src/lib/poem';
import type { Exclusions } from '../src/lib/types';

const NONE: Exclusions = { weekdays: [], dates: [], ranges: [] };
const FRI: Exclusions = { weekdays: [5], dates: [], ranges: [] };
const START: Day = '2026-11-01';
const units = (n = 889): Unit[] => Array.from({ length: n }, (_, i) => ({ id: `v${String(i + 1).padStart(3, '0')}`, group: 'g' }));

test('بيانات المنظومة: 889 + 74', () => {
  assert.equal(TOTAL_MAIN, 889);
  assert.equal(RED.length, 74);
  MAIN.forEach((v, i) => assert.equal(v.n, i + 1));
});

test('التقويم: أم القرى متاح والتاريخ المرجعي صحيح', () => {
  assert.ok(hijriSupported(), 'Intl islamic-umalqura غير مدعوم في هذه البيئة');
  assert.deepEqual(toHijri(START), { y: 1448, m: 5, d: 21 });
  assert.equal(weekday(START), 0);
  assert.equal(fmtHijri('2027-05-26'), '20 ذو الحجة 1448هـ');
});

test('التقويم: التحويل العكسي هجري→ميلادي يطابق لكل يوم على مدى 6 سنوات', () => {
  let d: Day = '2024-01-01';
  for (let i = 0; i < 365 * 6; i++) {
    const h = toHijri(d)!;
    assert.equal(fromHijri(h), d, `فشل عند ${d}`);
    d = addDays(d, 1);
  }
  const len = hijriMonthLength(1448, 9);
  assert.ok(len === 29 || len === 30);
  assert.equal(fromHijri({ y: 1448, m: 1, d: 31 }), null);
});

test('التواريخ: إضافة الأيام عبر نهاية السنة والسنة الكبيسة', () => {
  assert.equal(addDays('2027-12-31', 1), '2028-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
});

test('سيناريو 1: 5 أبيات يوميًا كل الأيام', () => {
  const d = buildDaily(units(), START, 5, NONE);
  assert.equal(d.length, 178);
  assert.equal(d[d.length - 1].date, '2027-04-27');
  assert.equal(d[d.length - 1].ids.length, 4);
  assert.equal(fmtHijri('2027-04-27'), '20 ذو القعدة 1448هـ');
});

test('سيناريو 2: 5 أبيات يوميًا مع استثناء الجمعة', () => {
  const d = buildDaily(units(), START, 5, FRI);
  assert.equal(d.length, 178);
  assert.equal(d[d.length - 1].date, '2027-05-26');
  assert.ok(d.every((x) => weekday(x.date) !== 5));
});

test('سيناريو 3: مع إجازة 2026-12-20 → 2027-01-02', () => {
  const ex: Exclusions = { weekdays: [5], dates: [], ranges: [{ from: '2026-12-20', to: '2027-01-02' }] };
  const d = buildDaily(units(), START, 5, ex);
  assert.equal(d[d.length - 1].date, '2027-06-09');
  assert.equal(fmtHijri('2027-06-09'), '4 محرم 1449هـ');
  assert.ok(!d.some((x) => x.date >= '2026-12-20' && x.date <= '2027-01-02'));
});

test('سيناريو 4: تاريخ ختم مستهدف 2027-06-30 مع استثناء الجمعة', () => {
  assert.equal(countStudyDays(START, '2027-06-30', FRI), 208);
  const d = buildByDate(units(), START, '2027-06-30', FRI);
  const dist = distribution(d);
  assert.equal(dist.total, 208);
  assert.equal(dist.base, 4);
  assert.equal(dist.high, 5);
  assert.equal(dist.highDays, 57);
  assert.equal(d.reduce((a, x) => a + x.ids.length, 0), 889);
  assert.ok(d[d.length - 1].date <= '2027-06-30');
});

test('إعادة الجدولة بعد حفظ 100 بيت: لا تكرار للمحفوظ ولا ضياع للسجل', () => {
  let s = emptyState();
  const p0 = makePlan({ mode: 'daily', daily: 5, start: START, respectBab: false, includeRed: false }, unitsToSchedule(s, false), FRI, null, 'x');
  s = { ...s, plan: p0, exclusions: FRI };
  const first100 = scheduleOrder(false).slice(0, 100);
  s = setStatus(s, first100, 2, '2026-11-25').state;
  const events = s.events.length;
  const p1 = makePlan({ mode: 'daily', daily: 10, start: '2026-11-26', respectBab: false, includeRed: false }, unitsToSchedule(s, false), FRI, s.plan, 'y');
  const future = p1.days.filter((d) => d.date >= '2026-11-26').flatMap((d) => d.ids);
  assert.equal(future.length, 789);
  assert.ok(!future.some((id) => first100.includes(id)));
  assert.equal(new Set(future).size, future.length);
  assert.deepEqual(p1.days.filter((d) => d.date < '2026-11-26'), p0.days.filter((d) => d.date < '2026-11-26'));
  assert.equal(p1.start, START);
  s = { ...s, plan: p1 };
  assert.equal(s.events.length, events);
  assert.equal(Object.values(s.verses).filter((v) => v.st >= 2).length, 100);
});

test('إضافة استثناء بعد بدء الخطة لا يغيّر الماضي', () => {
  const s = emptyState();
  const p0 = makePlan({ mode: 'daily', daily: 5, start: START, respectBab: false, includeRed: false }, unitsToSchedule(s, false), NONE, null, 'x');
  const ex2: Exclusions = { weekdays: [5], dates: ['2026-12-01'], ranges: [] };
  const done = p0.days.filter((d) => d.date < '2026-11-20').flatMap((d) => d.ids);
  const s2 = setStatus(s, done, 2, '2026-11-19').state;
  const p1 = makePlan({ mode: 'daily', daily: 5, start: '2026-11-20', respectBab: false, includeRed: false }, unitsToSchedule(s2, false), ex2, p0, 'y');
  assert.deepEqual(p1.days.filter((d) => d.date < '2026-11-20'), p0.days.filter((d) => d.date < '2026-11-20'));
  assert.ok(!p1.days.some((d) => d.date === '2026-12-01'));
  assert.ok(!p1.days.some((d) => d.date >= '2026-11-20' && weekday(d.date) === 5));
});

test('الأبيات المتأخرة لا تُعدّ محفوظة', () => {
  const s = emptyState();
  const p = makePlan({ mode: 'daily', daily: 5, start: START, respectBab: false, includeRed: false }, unitsToSchedule(s, false), NONE, null, 'x');
  const late = lateIds(p, s.verses, '2026-11-04');
  assert.equal(late.length, 15);
  assert.equal(Object.keys(s.verses).length, 0);
  assert.equal(planFinish(p, s.verses), '2027-04-27');
});

test('احترام حدود الأبواب: لا يُترك من الباب بيت أو بيتان', () => {
  const u: Unit[] = [...Array(7)].map((_, i) => ({ id: `a${i}`, group: 'A' })).concat([...Array(5)].map((_, i) => ({ id: `b${i}`, group: 'B' })));
  const d = buildDaily(u, START, 5, NONE, true);
  assert.deepEqual(d.map((x) => x.ids.length), [7, 5]);
  const d2 = buildDaily(u, START, 5, NONE, false);
  assert.deepEqual(d2.map((x) => x.ids.length), [5, 5, 2]);
});

test('إدراج الإحمرار في مواضعه', () => {
  const o = scheduleOrder(true);
  assert.equal(o.length, 963);
  assert.equal(o[o.indexOf('v017') + 1], 'r01');
});

test('كل أيام الأسبوع مستثناة → خطأ واضح', () => {
  assert.throws(() => buildDaily(units(10), START, 5, { weekdays: [0, 1, 2, 3, 4, 5, 6], dates: [], ranges: [] }));
  assert.throws(() => buildByDate(units(10), START, '2026-10-01', NONE));
  assert.equal(isStudyDay('2026-11-06', FRI), false);
});

test('تحليل النطاقات', () => {
  assert.equal(parseRanges('1-120، 130-140').ids.length, 131);
  assert.equal(parseRanges('١-٣').ids.length, 3);
  assert.ok(parseRanges('5-2').error);
  assert.ok(parseRanges('abc').error);
  assert.equal(compressNums([1, 2, 3, 7, 9, 10]), '1–3، 7، 9–10');
});

test('SHA-256', () => {
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
});

function sampleState() {
  let s = emptyState();
  s = { ...s, profile: { name: 'عبد الله', createdAt: '2026-11-01T10:00:00.000Z' }, exclusions: { weekdays: [5], dates: ['2026-11-20'], ranges: [{ from: '2026-12-20', to: '2027-01-02', label: 'إجازة الشتاء' }] } };
  s = { ...s, plan: makePlan({ mode: 'daily', daily: 5, start: START, respectBab: true, includeRed: false }, unitsToSchedule(s, false), s.exclusions, null, '2026-11-01T10:00:00.000Z') };
  s = setStatus(s, parseRanges('1-8').ids, 2, '2026-11-01', { pre: true }).state;
  s = setStatus(s, parseRanges('9-20').ids, 2, '2026-11-02').state;
  s = setStatus(s, parseRanges('9-12').ids, 3, '2026-11-03').state;
  s = setStatus(s, ['r01'], 2, '2026-11-03').state;
  s = setWeak(s, ['v015'], true, '2026-11-03').state;
  s = recordReview(s, parseRanges('1-8').ids, '2026-11-03').state;
  s = upsertNote(s, 'verse', 'v010', 'معنى «فاعقلا» | تنبيه <b>', '2026-11-03');
  s = upsertNote(s, 'bab', '1:0', 'باب المياه يحتاج تكرارًا', '2026-11-03');
  s = { ...s, last: { id: 'v021' } };
  return s;
}

test('الإحصاءات من بيانات معروفة', () => {
  const m = summarize(sampleState(), '2026-11-03');
  assert.equal(m.memorized, 20);
  assert.equal(m.mastered, 4);
  assert.equal(m.preCount, 8);
  assert.equal(m.newCount, 12);
  assert.equal(m.remaining, 869);
  assert.equal(m.studyDaysActual, 1);
  assert.equal(m.redMemorized, 1);
  assert.equal(m.reviewsTotal, 8);
  assert.equal(m.weak, 1);
  assert.equal(m.week, 12);
});

test('التراجع يعيد الحالة السابقة ويُسجَّل حدثًا', () => {
  const r = setStatus(sampleState(), ['v030'], 2, '2026-11-04');
  const s1 = applyUndo(r.state, r.undo!, '2026-11-04');
  assert.equal(s1.verses['v030'], undefined);
  assert.equal(s1.events[s1.events.length - 1].t, 'undo');
});

test('التصدير ثم الاستيراد: مطابقة كاملة', () => {
  const s = sampleState();
  const md = buildExport(s, '2026-11-03', '2026-11-03T12:00:00.000Z');
  assert.ok(md.includes('# سجل إنجاز: عبد الله'));
  assert.ok(md.includes('| المحفوظ | 20 من 889 |'));
  assert.ok(md.includes('**المحفوظ:** 1–20'));
  assert.ok(md.includes(BEGIN));
  const r = parseImport(md);
  assert.ok(r.ok, r.errors.join(' '));
  assert.deepEqual(r.state, JSON.parse(JSON.stringify(s)));
  assert.equal(r.info!.memorized, 20);
});

test('الاستيراد يرفض الملف المعدّل أو التالف', () => {
  const md = buildExport(sampleState(), '2026-11-03');
  const tampered = md.replace('"st": 3', '"st": 2');
  assert.notEqual(tampered, md);
  assert.equal(parseImport(tampered).ok, false);
  assert.equal(parseImport('# ملف عادي').ok, false);
  assert.equal(parseImport(md.replace('```json', '```json\n{oops')).ok, false);
  assert.equal(parseImport('x'.repeat(9 * 1024 * 1024)).ok, false);
});

test('الاستيراد يُنقّي القيم الضارة ولا يثق بالمحتوى', () => {
  const w: string[] = [];
  const st = sanitizeState({ profile: { name: '<img src=x onerror=alert(1)>' }, verses: { v001: { st: 9 }, v002: { st: 2, at: 'bad' }, zzz: { st: 2 } }, settings: { fontScale: 99, ui: 2 }, exclusions: { weekdays: [5, 9, 'x'] } }, w)!;
  assert.equal(st.verses.v001, undefined);
  assert.deepEqual(st.verses.v002, { st: 2 });
  assert.equal(st.settings.fontScale, 2);
  assert.deepEqual(st.exclusions.weekdays, [5]);
  assert.ok(w.length > 0);
});

test('ترقية إعدادات الواجهة القديمة إلى الكثافة العالية', () => {
  const st = sanitizeState({ settings: { fontScale: 1.2, lineHeight: 2.3, gap: 1.25, layout: 'auto' } })!;
  assert.equal(st.settings.fontScale, 1.2);
  assert.equal(st.settings.gap, 0.25);
  assert.equal(st.settings.lineHeight, 1.8);
  assert.equal(st.settings.ui, 2);
  const st2 = sanitizeState({ settings: { ui: 2, gap: 1, lineHeight: 2.4, layout: 'side' } })!;
  assert.equal(st2.settings.gap, 1);
  assert.equal(st2.settings.layout, 'side');
});

test('البحث يتجاهل التشكيل والنجوم ويقبل الأرقام العربية', () => {
  assert.ok(search('طهور').some((x) => x.id === 'v009'));
  assert.equal(search('9')[0].id, 'v009');
  assert.equal(search('٩')[0].id, 'v009');
  assert.ok(search('الماء انواع').length >= 1);
  assert.ok(byId.get('a8'));
});
