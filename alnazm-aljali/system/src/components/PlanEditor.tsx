import { useMemo } from 'react';
import { fmtBoth, fmtGreg, fmtHijri, WEEKDAYS_AR, weekday, type Day } from '../lib/dates';
import { distribution, makePlan, PlanError, type PlanParams } from '../lib/plan';
import { itemLabel } from '../lib/poem';
import { unitsToSchedule } from '../lib/state';
import type { AppState, Exclusions, Plan } from '../lib/types';
import { DateField, Seg } from './ui';

export interface PlanDraft { mode: 'daily' | 'date'; daily: number; target: Day; start: Day; respectBab: boolean; includeRed: boolean }

export function computePlan(state: AppState, d: PlanDraft, ex: Exclusions, prev: Plan | null): { plan?: Plan; error?: string; units: number } {
  const units = unitsToSchedule(state, d.includeRed);
  try {
    const params: PlanParams = { mode: d.mode, daily: d.daily, target: d.target, start: d.start, respectBab: d.respectBab, includeRed: d.includeRed };
    if (!units.length) return { error: 'لا توجد أبيات غير محفوظة لجدولتها. ما شاء الله!', units: 0 };
    return { plan: makePlan(params, units, ex, prev, new Date().toISOString()), units: units.length };
  } catch (e) {
    return { error: e instanceof PlanError ? e.message : 'تعذر حساب الخطة.', units: units.length };
  }
}

export function PlanFields({ draft, set, idPrefix }: { draft: PlanDraft; set: (p: Partial<PlanDraft>) => void; idPrefix: string }) {
  return (
    <div className="stack">
      <div className="field">
        <span className="label">طريقة التخطيط</span>
        <Seg label="طريقة التخطيط" value={draft.mode} onChange={(mode) => set({ mode })} options={[{ v: 'daily', t: 'بحسب الورد اليومي' }, { v: 'date', t: 'بحسب تاريخ الختم' }]} />
      </div>
      {draft.mode === 'daily' ? (
        <div className="field">
          <label className="label" htmlFor={idPrefix + '-daily'}>عدد الأبيات يوميًا</label>
          <div className="row">
            <input id={idPrefix + '-daily'} className="input num" type="number" inputMode="numeric" min={1} max={200} value={draft.daily || ''} style={{ width: 110 }}
              onChange={(e) => set({ daily: Math.max(0, Math.min(200, parseInt(e.target.value || '0', 10))) })} />
            <div className="chips">
              {[3, 5, 7, 10, 15].map((n) => <button key={n} type="button" className="chip-toggle" aria-pressed={draft.daily === n} onClick={() => set({ daily: n })}>{n}</button>)}
            </div>
          </div>
        </div>
      ) : (
        <DateField id={idPrefix + '-target'} label="تاريخ الختم المستهدف" value={draft.target} min={draft.start} onChange={(target) => set({ target })} />
      )}
      <DateField id={idPrefix + '-start'} label="تبدأ الجدولة من" value={draft.start} onChange={(start) => set({ start })} />
      {draft.mode === 'daily' && (
        <label className="check"><input type="checkbox" checked={draft.respectBab} onChange={(e) => set({ respectBab: e.target.checked })} /> احترام حدود الأبواب: إن بقي من الباب بيت أو بيتان أُكملا في ورد اليوم نفسه</label>
      )}
      <label className="check"><input type="checkbox" checked={draft.includeRed} onChange={(e) => set({ includeRed: e.target.checked })} /> إدراج أبيات الإحمرار (74 بيتًا) في خطة الحفظ</label>
    </div>
  );
}

export function PlanPreview({ result, start }: { result: ReturnType<typeof computePlan>; start: Day }) {
  const { plan, error, units } = result;
  const info = useMemo(() => {
    if (!plan) return null;
    const freshDays = plan.days.filter((d) => d.date >= start);
    const dist = distribution(freshDays);
    const end = freshDays[freshDays.length - 1]?.date;
    return { dist, end, first: freshDays.slice(0, 7) };
  }, [plan, start]);
  if (error) return <div className="banner banner-warn" role="alert"><span>{error}</span></div>;
  if (!plan || !info) return null;
  const { dist, end, first } = info;
  return (
    <div className="panel-quiet stack" aria-live="polite">
      <div className="eyebrow">معاينة الخطة</div>
      <div className="grid3">
        <div><div className="small muted">أبيات مجدولة</div><b className="num" style={{ fontSize: '1.3rem' }}>{units}</b></div>
        <div><div className="small muted">أيام الحفظ</div><b className="num" style={{ fontSize: '1.3rem' }}>{dist.total}</b></div>
        <div><div className="small muted">الختم المتوقع</div><b style={{ fontSize: '1.05rem' }}>{end ? fmtHijri(end) || fmtGreg(end) : '—'}</b><div className="small muted">{end ? fmtGreg(end, true) : ''}</div></div>
      </div>
      <div className="small">
        {dist.highDays ? <>المقدار: <b>{dist.base}</b> أبيات يوميًا، و<b>{dist.high}</b> في <b>{dist.highDays}</b> يومًا منها.</> : <>المقدار: <b>{dist.base}</b> {dist.base === 1 ? 'بيت' : 'أبيات'} يوميًا.</>}
      </div>
      <div className="table-wrap">
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.88rem' }}>
          <caption className="sr">أول أسبوع من الخطة</caption>
          <thead><tr style={{ color: 'var(--ink-3)' }}><th style={{ textAlign: 'start', padding: 6 }}>اليوم</th><th style={{ textAlign: 'start', padding: 6 }}>التاريخ</th><th style={{ textAlign: 'start', padding: 6 }}>الأبيات</th></tr></thead>
          <tbody>
            {first.map((d) => (
              <tr key={d.date} style={{ borderTop: '1px solid var(--line)' }}>
                <td style={{ padding: 6 }}>{WEEKDAYS_AR[weekday(d.date)]}</td>
                <td style={{ padding: 6 }}>{fmtBoth(d.date, false)}</td>
                <td style={{ padding: 6 }} className="num">{rangeLabel(d.ids)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function rangeLabel(ids: string[]): string {
  if (!ids.length) return '—';
  const a = itemLabel(ids[0]), b = itemLabel(ids[ids.length - 1]);
  const red = ids.filter((x) => x.startsWith('r')).length;
  return (ids.length === 1 ? a : `${a} – ${b}`) + (red ? ` (منها ${red} إحمرار)` : '');
}
