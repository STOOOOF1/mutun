import { useMemo } from 'react';
import { fmtGreg, fmtHijri } from '../lib/dates';
import { makePlan, planFinish } from '../lib/plan';
import { logEvent, unitsToSchedule } from '../lib/state';
import type { Exclusions } from '../lib/types';
import { useApp } from '../store';
import { Modal } from './ui';

/** معاينة أثر تغيير الاستثناءات على الخطة المستقبلية قبل اعتماده */
export function ExclusionApply({ next, title, onClose }: { next: Exclusions; title: string; onClose: () => void }) {
  const { state, today, update, toast } = useApp();
  const plan = state.plan;
  const res = useMemo(() => {
    if (!plan) return { plan: null as null | ReturnType<typeof makePlan>, error: '' };
    try {
      const p = makePlan({ mode: plan.mode, daily: plan.daily, target: plan.target, start: today, respectBab: plan.respectBab, includeRed: plan.includeRed }, unitsToSchedule(state, plan.includeRed), next, plan, new Date().toISOString());
      return { plan: p, error: '' };
    } catch (e) { return { plan: null, error: (e as Error).message }; }
  }, [plan, next, state, today]);
  const oldEnd = planFinish(plan, state.verses);
  const newEnd = res.plan ? planFinish(res.plan, state.verses) : null;
  const apply = () => {
    update((s) => logEvent({ ...s, exclusions: next, plan: res.plan ?? s.plan }, 'exclusions', today, { title }));
    toast(plan ? 'حُدّثت الاستثناءات وأُعيدت جدولة الأيام القادمة.' : 'حُدّثت الاستثناءات.');
    onClose();
  };
  return (
    <Modal title={title} onClose={onClose} foot={<><button className="btn btn-ghost" onClick={onClose}>إلغاء</button><button className="btn btn-good" onClick={apply} disabled={!!plan && !res.plan}>اعتماد</button></>}>
      <div className="stack">
        {!plan && <p style={{ margin: 0 }}>لا توجد خطة حالية؛ سيُحفظ الاستثناء ويُراعى عند إنشاء الخطة.</p>}
        {plan && res.error && <div className="banner banner-warn"><span>{res.error}</span></div>}
        {plan && res.plan && (
          <>
            <p style={{ margin: 0 }}>تُعاد جدولة الأبيات غير المحفوظة من اليوم فصاعدًا وفق الاستثناءات الجديدة. الأيام الماضية لا تتغير.</p>
            <div className="grid2">
              <div className="panel-quiet"><div className="small muted">الختم الحالي</div><b>{oldEnd ? fmtHijri(oldEnd) || fmtGreg(oldEnd) : '—'}</b><div className="small muted">{oldEnd ? fmtGreg(oldEnd) : ''}</div></div>
              <div className="panel-quiet"><div className="small muted">الختم بعد التعديل</div><b>{newEnd ? fmtHijri(newEnd) || fmtGreg(newEnd) : '—'}</b><div className="small muted">{newEnd ? fmtGreg(newEnd) : ''}</div></div>
            </div>
            {plan.mode === 'date' && <p className="small muted" style={{ margin: 0 }}>الخطة بحسب تاريخ الختم: يبقى التاريخ ويُعاد توزيع المقدار على الأيام المتاحة.</p>}
          </>
        )}
      </div>
    </Modal>
  );
}
