// دمج آمن لحالتين (جهازين) لا يمحو تقدمًا — نفس قواعد الخادم في api/lib.php.
// الأبيات: الحالة الأعلى، المراجعات الأكبر، «يحتاج تثبيتًا» إن وُجد في أيٍّ منهما،
// تواريخ الحفظ الأقدم. الملاحظات والأحداث اتحاد بالمعرّف. الخطة الأحدث إنشاءً.
// الاستثناءات اتحاد. الإعدادات والملف من الوارد (أحدث مزامنة) مع أقدم تاريخ إنشاء.
import type { AppState, VerseState } from './types';

export function mergeStates(stored: AppState | null, incoming: AppState): AppState {
  if (!stored) return incoming;
  const verses: Record<string, VerseState> = { ...stored.verses };
  for (const [id, v] of Object.entries(incoming.verses)) {
    const a = verses[id];
    if (!a) { verses[id] = v; continue; }
    const m: VerseState = { st: Math.max(a.st, v.st) as VerseState['st'] };
    if (a.weak || v.weak) m.weak = true;
    const at = [a.at, v.at].filter(Boolean).sort()[0]; if (at) m.at = at;
    const mAt = [a.mAt, v.mAt].filter(Boolean).sort()[0]; if (mAt && m.st === 3) m.mAt = mAt;
    if ((a.pre || v.pre) && !m.at) m.pre = true;
    const rv = Math.max(a.rv ?? 0, v.rv ?? 0); if (rv) m.rv = rv;
    const lr = [a.lastRv, v.lastRv].filter(Boolean).sort().pop(); if (lr) m.lastRv = lr;
    verses[id] = m;
  }
  const notes = new Map<string, AppState['notes'][number]>();
  for (const n of [...stored.notes, ...incoming.notes]) {
    const cur = notes.get(n.id);
    if (!cur || n.updatedAt >= cur.updatedAt) notes.set(n.id, n);
  }
  const events = new Map<string, AppState['events'][number]>();
  for (const e of [...stored.events, ...incoming.events]) events.set(e.id, e);
  const plan = !stored.plan ? incoming.plan
    : (!incoming.plan || stored.plan.createdAt > incoming.plan.createdAt) ? stored.plan : incoming.plan;
  const ranges = new Map<string, AppState['exclusions']['ranges'][number]>();
  for (const r of [...stored.exclusions.ranges, ...incoming.exclusions.ranges])
    ranges.set(`${r.from}|${r.to}|${r.label ?? ''}`, r);
  const profile = incoming.profile
    ? { ...incoming.profile, createdAt: stored.profile ? [incoming.profile.createdAt, stored.profile.createdAt].sort()[0] : incoming.profile.createdAt }
    : stored.profile;
  return {
    ...incoming, verses, plan, profile,
    notes: [...notes.values()],
    events: [...events.values()].sort((x, y) => x.ts.localeCompare(y.ts)),
    exclusions: {
      weekdays: [...new Set([...stored.exclusions.weekdays, ...incoming.exclusions.weekdays])],
      dates: [...new Set([...stored.exclusions.dates, ...incoming.exclusions.dates])],
      ranges: [...ranges.values()],
    },
  };
}
