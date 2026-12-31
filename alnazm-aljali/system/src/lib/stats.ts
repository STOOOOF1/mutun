import { addDays, diffDays, type Day } from './dates';
import { BABS, MAIN, RED, TOTAL_MAIN, poem } from './poem';
import { countStudyDays, isDone, isStudyDay } from './plan';
import type { AppState } from './types';

export interface Summary {
  memorized: number; mastered: number; inProgress: number; remaining: number; pct: number;
  redMemorized: number; redTotal: number;
  preCount: number; newCount: number;
  studyDaysActual: number;
  avgPerActualDay: number;
  avgPerPlannedDay: number;
  week: number; month: number; today: number;
  reviewsTotal: number; reviewsWeek: number;
  weak: number;
  projectedByRate: Day | null;
}

export function summarize(state: AppState, today: Day): Summary {
  const V = state.verses;
  let memorized = 0, mastered = 0, inProgress = 0, preCount = 0, weak = 0;
  const actualDays = new Set<Day>();
  let week = 0, month = 0, todayN = 0;
  const weekStart = addDays(today, -6), monthStart = addDays(today, -29);
  for (const it of MAIN) {
    const v = V[it.id];
    if (!v) continue;
    if (v.weak) weak++;
    if (v.st === 1) inProgress++;
    if (v.st >= 2) {
      memorized++;
      if (v.st === 3) mastered++;
      if (v.pre) preCount++;
      else if (v.at) {
        actualDays.add(v.at);
        if (v.at >= weekStart && v.at <= today) week++;
        if (v.at >= monthStart && v.at <= today) month++;
        if (v.at === today) todayN++;
      }
    }
  }
  const redMemorized = RED.filter((r) => isDone(V[r.id])).length;
  const newCount = memorized - preCount;
  let reviewsTotal = 0, reviewsWeek = 0;
  for (const e of state.events) if (e.t === 'review') { reviewsTotal += e.ids.length; if (e.d >= weekStart) reviewsWeek += e.ids.length; }

  const studyDaysActual = actualDays.size;
  const planStart = state.plan?.start;
  let avgPerPlannedDay = 0;
  let projectedByRate: Day | null = null;
  if (planStart && planStart <= today && newCount > 0) {
    const elapsed = countStudyDays(planStart, today, state.exclusions) || 1;
    avgPerPlannedDay = newCount / elapsed;
    const remaining = TOTAL_MAIN - memorized;
    if (remaining > 0 && avgPerPlannedDay > 0) {
      let need = Math.ceil(remaining / avgPerPlannedDay);
      let d = addDays(today, 1);
      let guard = 0;
      while (need > 0 && guard++ < 365 * 20) { if (isStudyDay(d, state.exclusions)) need--; if (need > 0) d = addDays(d, 1); }
      projectedByRate = d;
    }
  }
  return {
    memorized, mastered, inProgress, remaining: TOTAL_MAIN - memorized, pct: (memorized / TOTAL_MAIN) * 100,
    redMemorized, redTotal: RED.length, preCount, newCount,
    studyDaysActual, avgPerActualDay: studyDaysActual ? newCount / studyDaysActual : 0, avgPerPlannedDay,
    week, month, today: todayN, reviewsTotal, reviewsWeek, weak, projectedByRate,
  };
}

/** الحفظ الجديد يومًا بيوم لآخر n يومًا */
export function dailySeries(state: AppState, today: Day, n = 14): { d: Day; memo: number; review: number }[] {
  const out: { d: Day; memo: number; review: number }[] = [];
  const memo = new Map<Day, number>();
  for (const it of MAIN) { const v = state.verses[it.id]; if (v && v.st >= 2 && !v.pre && v.at) memo.set(v.at, (memo.get(v.at) ?? 0) + 1); }
  const rev = new Map<Day, number>();
  for (const e of state.events) if (e.t === 'review') rev.set(e.d, (rev.get(e.d) ?? 0) + e.ids.length);
  for (let i = n - 1; i >= 0; i--) { const d = addDays(today, -i); out.push({ d, memo: memo.get(d) ?? 0, review: rev.get(d) ?? 0 }); }
  return out;
}

export interface GroupProgress { key: string; title: string; total: number; memorized: number; mastered: number }
export function bySection(state: AppState): GroupProgress[] {
  return poem.sections.map((s, i) => {
    const ids = MAIN.filter((x) => x.sec === i);
    return { key: s.id, title: s.title, total: ids.length, memorized: ids.filter((x) => isDone(state.verses[x.id])).length, mastered: ids.filter((x) => state.verses[x.id]?.st === 3).length };
  }).filter((g) => g.total > 0);
}
export function byBab(state: AppState, sec?: number): GroupProgress[] {
  return BABS.filter((b) => b.mainIds.length && (sec === undefined || b.sec === sec)).map((b) => ({
    key: b.key, title: b.title, total: b.mainIds.length,
    memorized: b.mainIds.filter((id) => isDone(state.verses[id])).length,
    mastered: b.mainIds.filter((id) => state.verses[id]?.st === 3).length,
  }));
}

export function daysSince(a: Day, b: Day) { return diffDays(a, b); }
