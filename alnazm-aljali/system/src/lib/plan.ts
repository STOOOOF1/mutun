// منطق الخطة: دوال صافية مستقلة عن الواجهة.
import { addDays, weekday, type Day } from './dates';
import type { Exclusions, Plan, PlanDay, PlanMode, VerseState } from './types';

export interface Unit { id: string; group: string } // group = مفتاح الباب

export const MAX_SPAN_DAYS = 365 * 15;

export function isStudyDay(d: Day, ex: Exclusions): boolean {
  if (ex.weekdays.includes(weekday(d))) return false;
  if (ex.dates.includes(d)) return false;
  for (const r of ex.ranges) if (d >= r.from && d <= r.to) return false;
  return true;
}

export function exclusionReason(d: Day, ex: Exclusions): string | null {
  if (ex.weekdays.includes(weekday(d))) return 'يوم أسبوعي مستثنى';
  if (ex.dates.includes(d)) return 'يوم مستثنى';
  for (const r of ex.ranges) if (d >= r.from && d <= r.to) return r.label ? `إجازة: ${r.label}` : 'إجازة';
  return null;
}

export function nextStudyDay(from: Day, ex: Exclusions): Day | null {
  if (ex.weekdays.length >= 7) return null;
  let d = from;
  for (let i = 0; i < MAX_SPAN_DAYS; i++) {
    if (isStudyDay(d, ex)) return d;
    d = addDays(d, 1);
  }
  return null;
}

export function countStudyDays(from: Day, to: Day, ex: Exclusions): number {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (isStudyDay(d, ex)) n++;
  return n;
}

export class PlanError extends Error {}

/** الطريقة الأولى: ورد يومي ثابت */
export function buildDaily(units: Unit[], start: Day, daily: number, ex: Exclusions, respectBab = false): PlanDay[] {
  if (!Number.isInteger(daily) || daily < 1) throw new PlanError('المقدار اليومي يجب أن يكون عددًا صحيحًا موجبًا.');
  if (ex.weekdays.length >= 7) throw new PlanError('كل أيام الأسبوع مستثناة؛ لا توجد أيام للحفظ.');
  const days: PlanDay[] = [];
  let i = 0;
  let d = start;
  let guard = 0;
  while (i < units.length) {
    if (++guard > MAX_SPAN_DAYS) throw new PlanError('الخطة تتجاوز المدى المسموح؛ راجع الاستثناءات.');
    if (isStudyDay(d, ex)) {
      let end = Math.min(i + daily, units.length);
      if (respectBab && end < units.length) {
        const g = units[end - 1].group;
        let k = end;
        while (k < units.length && units[k].group === g) k++;
        if (k - end > 0 && k - end <= 2) end = k;
      }
      days.push({ date: d, ids: units.slice(i, end).map((u) => u.id) });
      i = end;
    }
    d = addDays(d, 1);
  }
  return days;
}

/** الطريقة الثانية: تاريخ ختم مستهدف — توزيع متوازن (الفرق بين يومين لا يزيد على بيت) */
export function buildByDate(units: Unit[], start: Day, target: Day, ex: Exclusions): PlanDay[] {
  if (target < start) throw new PlanError('تاريخ الختم قبل تاريخ البدء.');
  const study: Day[] = [];
  for (let d = start; d <= target; d = addDays(d, 1)) if (isStudyDay(d, ex)) study.push(d);
  if (!study.length) throw new PlanError('لا توجد أيام حفظ متاحة قبل تاريخ الختم.');
  if (!units.length) return [];
  const N = study.length;
  const U = units.length;
  const days: PlanDay[] = [];
  let i = 0;
  for (let k = 0; k < N && i < U; k++) {
    const take = Math.floor(((k + 1) * U) / N) - Math.floor((k * U) / N);
    if (take > 0) {
      days.push({ date: study[k], ids: units.slice(i, i + take).map((u) => u.id) });
      i += take;
    }
  }
  return days;
}

export interface PlanParams {
  mode: PlanMode;
  daily: number;
  target?: Day;
  start: Day;
  respectBab: boolean;
  includeRed: boolean;
}

/**
 * إعادة الجدولة: تُبقي أيام الخطة السابقة قبل تاريخ البدء كما هي (سجلًّا)،
 * وتولّد ما بعده لغير المحفوظ فقط. لا تمسّ حالات الأبيات.
 */
export function makePlan(params: PlanParams, units: Unit[], ex: Exclusions, prev: Plan | null, nowISO: string): Plan {
  const kept = prev ? prev.days.filter((d) => d.date < params.start) : [];
  const fresh = params.mode === 'daily'
    ? buildDaily(units, params.start, params.daily, ex, params.respectBab)
    : buildByDate(units, params.start, params.target!, ex);
  const plan: Plan = {
    mode: params.mode,
    daily: params.mode === 'daily' ? params.daily : avgPerDay(fresh),
    start: prev ? prev.start : params.start,
    createdAt: nowISO,
    respectBab: params.respectBab,
    includeRed: params.includeRed,
    days: [...kept, ...fresh],
  };
  if (params.mode === 'date' && params.target) plan.target = params.target;
  return plan;
}

export function avgPerDay(days: PlanDay[]): number {
  if (!days.length) return 0;
  return Math.round(days.reduce((a, d) => a + d.ids.length, 0) / days.length);
}

/** وصف التوزيع: «4 أبيات يوميًا، و5 في 57 يومًا منها» */
export function distribution(days: PlanDay[]): { base: number; high: number; highDays: number; total: number } {
  if (!days.length) return { base: 0, high: 0, highDays: 0, total: 0 };
  const counts = days.map((d) => d.ids.length);
  const base = Math.min(...counts);
  const high = Math.max(...counts);
  return { base, high, highDays: high === base ? 0 : counts.filter((c) => c === high).length, total: days.length };
}

export const isDone = (v?: VerseState) => !!v && v.st >= 2;

/** الأبيات المتأخرة: في أيام مضت، غير محفوظة، وغير مجدولة في يوم قادم */
export function lateIds(plan: Plan | null, verses: Record<string, VerseState>, today: Day): string[] {
  if (!plan) return [];
  const future = new Set<string>();
  plan.days.forEach((d) => { if (d.date >= today) d.ids.forEach((id) => future.add(id)); });
  const out: string[] = [];
  const seen = new Set<string>();
  plan.days.forEach((d) => {
    if (d.date < today) d.ids.forEach((id) => {
      if (!isDone(verses[id]) && !future.has(id) && !seen.has(id)) { seen.add(id); out.push(id); }
    });
  });
  return out;
}

export function planDayOf(plan: Plan | null, d: Day): PlanDay | undefined {
  return plan?.days.find((x) => x.date === d);
}

export function nextPlanDay(plan: Plan | null, from: Day): PlanDay | undefined {
  return plan?.days.find((x) => x.date >= from);
}

/** تاريخ الختم وفق الخطة: آخر يوم فيه بيت غير محفوظ */
export function planFinish(plan: Plan | null, verses: Record<string, VerseState>): Day | null {
  if (!plan || !plan.days.length) return null;
  for (let i = plan.days.length - 1; i >= 0; i--) {
    if (plan.days[i].ids.some((id) => !isDone(verses[id]))) return plan.days[i].date;
  }
  return plan.days[plan.days.length - 1].date;
}

export type DayState = 'done' | 'partial' | 'late' | 'today' | 'planned' | 'excluded' | 'empty';
export function dayState(d: Day, plan: Plan | null, verses: Record<string, VerseState>, ex: Exclusions, today: Day): DayState {
  const pd = planDayOf(plan, d);
  if (!pd) return isStudyDay(d, ex) ? 'empty' : 'excluded';
  const done = pd.ids.filter((id) => isDone(verses[id])).length;
  if (done === pd.ids.length) return 'done';
  if (d < today) return done > 0 ? 'partial' : 'late';
  if (d === today) return done > 0 ? 'partial' : 'today';
  return 'planned';
}

/** هل الخطة المستقبلية ما زالت تغطي كل غير المحفوظ؟ */
export function unscheduled(order: string[], plan: Plan | null, verses: Record<string, VerseState>, today: Day): string[] {
  const sched = new Set<string>();
  plan?.days.forEach((d) => { if (d.date >= today) d.ids.forEach((id) => sched.add(id)); });
  return order.filter((id) => !isDone(verses[id]) && !sched.has(id));
}
