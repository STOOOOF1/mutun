// كل تواريخ الأيام تُمثَّل نصًّا محليًّا بصيغة YYYY-MM-DD.
// الحساب يتم على منتصف الليل بتوقيت UTC لذلك اليوم، والعرض عبر Intl بـ timeZone:'UTC'،
// فلا ينزاح اليوم مهما كانت المنطقة الزمنية للجهاز.

export type Day = string; // 'YYYY-MM-DD'

const pad = (n: number) => String(n).padStart(2, '0');

export function todayLocal(now: Date = new Date()): Day {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isDay(s: unknown): s is Day {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return fromUTC(toUTC(s)) === s;
}

export function toUTC(d: Day): Date {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dd));
}

export function fromUTC(d: Date): Day {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(d: Day, n: number): Day {
  const x = toUTC(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fromUTC(x);
}

export function diffDays(a: Day, b: Day): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 864e5);
}

/** 0 = الأحد ... 6 = السبت */
export function weekday(d: Day): number {
  return toUTC(d).getUTCDay();
}

export const WEEKDAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const G_MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const H_MONTHS_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

export function minDay(a: Day, b: Day) { return a < b ? a : b; }
export function maxDay(a: Day, b: Day) { return a > b ? a : b; }

export function rangeDays(from: Day, to: Day): Day[] {
  const out: Day[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

// ---------------- الهجري (أم القرى) ----------------

let hijriFmt: Intl.DateTimeFormat | null = null;
let hijriOK: boolean | null = null;

export function hijriSupported(): boolean {
  if (hijriOK !== null) return hijriOK;
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
    const ok = f.resolvedOptions().calendar === 'islamic-umalqura';
    // تحقق مرجعي: 2026-11-01 = 21 جمادى الأولى 1448
    const p = partsOf(f, toUTC('2026-11-01'));
    hijriOK = ok && p.y === 1448 && p.m === 5 && p.d === 21;
    if (hijriOK) hijriFmt = f;
  } catch {
    hijriOK = false;
  }
  return hijriOK;
}

function partsOf(f: Intl.DateTimeFormat, d: Date) {
  const o: Record<string, number> = {};
  for (const p of f.formatToParts(d)) if (p.type === 'year' || p.type === 'month' || p.type === 'day') o[p.type] = parseInt(p.value, 10);
  return { y: o.year, m: o.month, d: o.day };
}

export interface HDate { y: number; m: number; d: number }

const hCache = new Map<Day, HDate>();
export function toHijri(d: Day): HDate | null {
  if (!hijriSupported() || !hijriFmt) return null;
  const c = hCache.get(d);
  if (c) return c;
  const r = partsOf(hijriFmt, toUTC(d));
  hCache.set(d, r);
  return r;
}

/** تحويل هجري (أم القرى) إلى ميلادي بالبحث في الأيام عبر Intl نفسه — لا معادلات تقريبية. */
export function fromHijri(h: HDate): Day | null {
  if (!hijriSupported()) return null;
  const approxDays = Math.round((h.y - 1448) * 354.367 + (h.m - 5) * 29.53 + (h.d - 21));
  let guess = addDays('2026-11-01', approxDays);
  for (let iter = 0; iter < 8; iter++) {
    const g = toHijri(guess)!;
    const delta = (h.y - g.y) * 354 + (h.m - g.m) * 29.5 + (h.d - g.d);
    if (delta === 0 && g.y === h.y && g.m === h.m && g.d === h.d) return guess;
    const step = Math.round(delta);
    if (step === 0) break;
    guess = addDays(guess, step);
  }
  for (let k = -3; k <= 3; k++) {
    const c = addDays(guess, k);
    const g = toHijri(c)!;
    if (g.y === h.y && g.m === h.m && g.d === h.d) return c;
  }
  return null;
}

export function hijriMonthLength(y: number, m: number): number {
  const first = fromHijri({ y, m, d: 1 });
  if (!first) return 30;
  const g = toHijri(addDays(first, 29))!;
  return g.m === m ? 30 : 29;
}

export function fmtHijri(d: Day, withWeekday = false): string {
  const h = toHijri(d);
  if (!h) return '';
  return `${withWeekday ? WEEKDAYS_AR[weekday(d)] + '، ' : ''}${h.d} ${H_MONTHS_AR[h.m - 1]} ${h.y}هـ`;
}

export function fmtGreg(d: Day, withWeekday = false): string {
  const [y, m, dd] = d.split('-').map(Number);
  return `${withWeekday ? WEEKDAYS_AR[weekday(d)] + '، ' : ''}${dd} ${G_MONTHS_AR[m - 1]} ${y}م`;
}

export function fmtBoth(d: Day, withWeekday = true): string {
  const h = fmtHijri(d);
  return `${withWeekday ? WEEKDAYS_AR[weekday(d)] + ' ' : ''}${h ? h + ' — ' : ''}${fmtGreg(d)}`;
}

export function fmtShort(d: Day): string {
  const [, m, dd] = d.split('-').map(Number);
  return `${dd}/${m}`;
}
