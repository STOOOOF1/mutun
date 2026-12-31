import { addDays, type Day } from './dates';
import { ITEMS, indexOf } from './poem';
import type { AppState } from './types';

export interface ReviewSuggestion { recent: string[]; cycle: string[]; weak: string[]; reviewedToday: number }

/**
 * اقتراح افتراضي قابل للتعديل:
 * - محفوظ آخر N أيام (افتراضيًا 7) عدا اليوم.
 * - دورة للمحفوظ الأقدم: ceil(عدده / أيام الدورة) بيتًا، الأقدم مراجعةً أولًا.
 * - ما عليه علامة «يحتاج تثبيتًا».
 */
export function suggestReview(state: AppState, today: Day): ReviewSuggestion {
  const { recentDays, cycleDays } = state.settings.review;
  const from = addDays(today, -recentDays);
  const recent: string[] = [], old: string[] = [], weak: string[] = [];
  let reviewedToday = 0;
  for (const it of ITEMS) {
    const v = state.verses[it.id];
    if (!v) continue;
    if (v.lastRv === today) reviewedToday++;
    if (v.weak) weak.push(it.id);
    if (v.st < 2) continue;
    if (!v.pre && v.at && v.at >= from && v.at < today) recent.push(it.id);
    else if (v.pre || (v.at && v.at < from)) old.push(it.id);
  }
  old.sort((a, b) => {
    const ra = state.verses[a].lastRv ?? '', rb = state.verses[b].lastRv ?? '';
    if (ra !== rb) return ra < rb ? -1 : 1;
    return indexOf.get(a)! - indexOf.get(b)!;
  });
  const per = old.length ? Math.ceil(old.length / Math.max(1, cycleDays)) : 0;
  const cycle = old.slice(0, per).sort((a, b) => indexOf.get(a)! - indexOf.get(b)!);
  return { recent, cycle, weak, reviewedToday };
}

export function memorizedIn(state: AppState, ids: string[]): string[] {
  return ids.filter((id) => (state.verses[id]?.st ?? 0) >= 2);
}

export function memorizedOnDays(state: AppState, from: Day, to: Day): string[] {
  return ITEMS.filter((it) => { const v = state.verses[it.id]; return v && v.st >= 2 && !v.pre && v.at && v.at >= from && v.at <= to; }).map((x) => x.id);
}
