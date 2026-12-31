import { useMemo, useState } from 'react';
import { addDays, fmtBoth, fmtGreg, fmtHijri, WEEKDAYS_AR, weekday } from '../lib/dates';
import { dayState, distribution, isDone, lateIds, planFinish, unscheduled } from '../lib/plan';
import { logEvent, scheduleOrder } from '../lib/state';
import { useApp } from '../store';
import { IAlert, IPlan } from '../components/icons';
import { Modal } from '../components/ui';
import { PlanFields, PlanPreview, computePlan, rangeLabel, type PlanDraft } from '../components/PlanEditor';
import { RescheduleModal } from './Home';

const ST_LABEL: Record<string, string> = { done: 'منجز', partial: 'جزئي', late: 'متأخر', today: 'اليوم', planned: 'مجدول', excluded: 'مستثنى', empty: '—' };

export function PlanPage() {
  const { state, today, update, toast, go } = useApp();
  const plan = state.plan;
  const [draft, setDraft] = useState<PlanDraft>(() => ({
    mode: plan?.mode ?? 'daily', daily: plan?.mode === 'daily' ? plan.daily : 5,
    target: plan?.target ?? planFinish(plan, state.verses) ?? addDays(today, 180),
    start: today, respectBab: plan?.respectBab ?? state.settings.respectBab, includeRed: plan?.includeRed ?? state.settings.includeRed,
  }));
  const [preview, setPreview] = useState(false);
  const [resched, setResched] = useState(false);
  const result = useMemo(() => (preview ? computePlan(state, draft, state.exclusions, plan) : null), [preview, state, draft, plan]);
  const late = lateIds(plan, state.verses, today);
  const missing = unscheduled(scheduleOrder(plan?.includeRed ?? false), plan, state.verses, today);
  const finish = planFinish(plan, state.verses);
  const upcoming = plan ? plan.days.filter((d) => d.date >= today).slice(0, 14) : [];
  const recent = plan ? plan.days.filter((d) => d.date < today).slice(-7).reverse() : [];
  const freshDist = plan ? distribution(plan.days.filter((d) => d.date >= today)) : null;

  const apply = () => {
    if (!result?.plan) return;
    const p = result.plan;
    update((s) => logEvent({ ...s, plan: p, settings: { ...s.settings, includeRed: draft.includeRed, respectBab: draft.respectBab } }, 'plan', today, { action: plan ? 'replan' : 'create', mode: draft.mode, daily: draft.daily, target: draft.target, start: draft.start }));
    setPreview(false);
    toast('اعتُمدت الخطة الجديدة. محفوظك وسجلّك كما هما.');
  };

  return (
    <div className="wrap enter">
      <div className="page-head">
        <div>
          <div className="eyebrow">خطة الحفظ المرنة</div>
          <h1 className="page-title">الخطة</h1>
          <div className="page-sub">تُجدول الأبيات غير المحفوظة فقط، ولا يُمسّ ما حفظته.</div>
        </div>
      </div>

      <div className="stack">
        {plan ? (
          <section className="panel">
            <h2 className="h2"><IPlan /> الخطة الحالية</h2>
            <div className="grid3" style={{ marginTop: 12 }}>
              <div><div className="small muted">الطريقة</div><b>{plan.mode === 'daily' ? 'بحسب الورد اليومي' : 'بحسب تاريخ الختم'}</b></div>
              <div><div className="small muted">المقدار</div><b className="num">{freshDist && freshDist.total ? (freshDist.highDays ? `${freshDist.base}–${freshDist.high}` : freshDist.base) : plan.daily} أبيات يوميًا</b></div>
              <div><div className="small muted">بدء الخطة</div><b>{fmtGreg(plan.start)}</b><div className="small muted">{fmtHijri(plan.start)}</div></div>
              <div><div className="small muted">الختم المتوقع</div><b>{finish ? fmtHijri(finish) || fmtGreg(finish) : '—'}</b><div className="small muted">{finish ? fmtGreg(finish, true) : ''}</div></div>
              <div><div className="small muted">أيام حفظ متبقية</div><b className="num">{plan.days.filter((d) => d.date >= today).length}</b></div>
              <div><div className="small muted">الإحمرار</div><b>{plan.includeRed ? 'مُدرج' : 'غير مُدرج'}</b></div>
            </div>
          </section>
        ) : (
          <div className="banner banner-info"><IPlan /><span>لا توجد خطة. اختر الطريقة أدناه ثم اعرض المعاينة واعتمدها.</span></div>
        )}

        {late.length > 0 && (
          <div className="banner banner-warn"><IAlert />
            <div className="row between" style={{ flex: 1 }}><span>{late.length} {late.length === 1 ? 'بيت متأخر' : 'أبيات متأخرة'} غير مجدولة في الأيام القادمة.</span><button className="btn btn-sm btn-primary" onClick={() => setResched(true)}>إعادة توزيع المتبقي</button></div>
          </div>
        )}
        {plan && missing.length > late.length && (
          <div className="banner banner-info"><IAlert /><span>{missing.length - late.length} من الأبيات غير المحفوظة خارج الجدول (ربما بعد تغيير إعداد الإحمرار أو إعادة حالة بيت). أنشئ خطة محدّثة لتشملها.</span></div>
        )}

        <section className="panel">
          <h2 className="h2">{plan ? 'تعديل الخطة' : 'إنشاء خطة'}</h2>
          <div style={{ marginTop: 14 }}><PlanFields draft={draft} set={(p) => setDraft((x) => ({ ...x, ...p }))} idPrefix="plan" /></div>
          <div className="row" style={{ marginTop: 16 }}><button className="btn btn-primary" onClick={() => setPreview(true)}>معاينة الخطة الجديدة</button><span className="hint">لن يتغير شيء قبل الاعتماد.</span></div>
        </section>

        {plan && (
          <div className="grid2">
            <section className="panel">
              <h2 className="h2">الأيام القادمة</h2>
              <div className="week" style={{ marginTop: 12 }}>
                {upcoming.length === 0 && <p className="muted">لا أيام مجدولة قادمة.</p>}
                {upcoming.map((d) => {
                  const st = dayState(d.date, plan, state.verses, state.exclusions, today);
                  const done = d.ids.filter((id) => isDone(state.verses[id])).length;
                  return (
                    <button key={d.date} className="week-row" style={{ textAlign: 'start', cursor: 'pointer' }} onClick={() => go(d.date === today ? 'wird' : 'read', d.ids[0])}>
                      <div className="wr-d"><b>{WEEKDAYS_AR[weekday(d.date)]}</b><div className="small muted">{fmtGreg(d.date)}</div></div>
                      <div className="num">{rangeLabel(d.ids)}<div className="small muted">{fmtHijri(d.date)}</div></div>
                      <span className={`pill ${st === 'done' ? 'pill-2' : st === 'today' || st === 'partial' ? 'pill-1' : 'pill-0'}`}>{st === 'partial' ? `${done}/${d.ids.length}` : ST_LABEL[st]}</span>
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="panel">
              <h2 className="h2">آخر الأيام الماضية</h2>
              <div className="week" style={{ marginTop: 12 }}>
                {recent.length === 0 && <p className="muted">لم تمضِ أيام من الخطة بعد.</p>}
                {recent.map((d) => {
                  const st = dayState(d.date, plan, state.verses, state.exclusions, today);
                  const done = d.ids.filter((id) => isDone(state.verses[id])).length;
                  return (
                    <div key={d.date} className="week-row">
                      <div className="wr-d"><b>{WEEKDAYS_AR[weekday(d.date)]}</b><div className="small muted">{fmtGreg(d.date)}</div></div>
                      <div className="num">{rangeLabel(d.ids)}</div>
                      <span className={`pill ${st === 'done' ? 'pill-2' : st === 'late' ? 'pill-weak' : 'pill-1'}`}>{st === 'partial' ? `${done}/${d.ids.length}` : ST_LABEL[st]}</span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>

      {preview && result && (
        <Modal title="معاينة الخطة الجديدة" wide onClose={() => setPreview(false)} foot={<>
          <button className="btn btn-ghost" onClick={() => setPreview(false)}>إلغاء</button>
          <button className="btn btn-good" disabled={!result.plan} onClick={apply}>اعتماد الخطة</button>
        </>}>
          <div className="stack">
            <p className="small muted" style={{ margin: 0 }}>من {fmtBoth(draft.start)}. {plan ? 'تبقى الأيام السابقة لهذا التاريخ في السجل كما هي.' : ''}</p>
            <PlanPreview result={result} start={draft.start} />
          </div>
        </Modal>
      )}
      {resched && plan && <RescheduleModal onClose={() => setResched(false)} onDone={(m) => { setResched(false); toast(m); }} />}
    </div>
  );
}
