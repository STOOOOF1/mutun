import { useMemo, useState } from 'react';
import { diffDays, fmtGreg, fmtHijri, WEEKDAYS_AR, weekday } from '../lib/dates';
import { exclusionReason, isDone, lateIds, nextPlanDay, planDayOf, planFinish, makePlan } from '../lib/plan';
import { babTitle, byId, itemLabel, sectionTitle, TOTAL_MAIN } from '../lib/poem';
import { suggestReview } from '../lib/review';
import { logEvent, setStatus, unitsToSchedule } from '../lib/state';
import { summarize } from '../lib/stats';
import { useApp } from '../store';
import { IAlert, IBook, ICheck, IDown, IPlay, IRepeat, IScroll, IShield } from '../components/icons';
import { Modal, Progress, Ring } from '../components/ui';
import { rangeLabel } from '../components/PlanEditor';

export function Home() {
  const { state, today, go, act, update, storage, toast } = useApp();
  const s = useMemo(() => summarize(state, today), [state, today]);
  const plan = state.plan;
  const wird = planDayOf(plan, today);
  const next = wird ?? nextPlanDay(plan, today);
  const late = useMemo(() => lateIds(plan, state.verses, today), [plan, state.verses, today]);
  const rev = useMemo(() => suggestReview(state, today), [state, today]);
  const finish = planFinish(plan, state.verses);
  const [resched, setResched] = useState(false);
  const last = state.last ? byId.get(state.last.id) : undefined;
  const wirdDone = wird ? wird.ids.filter((id) => isDone(state.verses[id])).length : 0;
  const reason = exclusionReason(today, state.exclusions);
  const daysSinceExport = state.lastExportAt ? diffDays(state.lastExportAt.slice(0, 10), today) : null;
  const needBackup = s.memorized - s.preCount > 0 && (daysSinceExport === null || daysSinceExport >= 7);
  const firstOpen = wird?.ids.find((id) => !isDone(state.verses[id])) ?? wird?.ids[0];
  const revTotal = rev.recent.length + rev.cycle.length;

  return (
    <div className="wrap enter">
      <section className="hero">
        <div>
          <div className="eyebrow">{WEEKDAYS_AR[weekday(today)]} · {fmtHijri(today) ? fmtHijri(today) + ' · ' : ''}{fmtGreg(today)}</div>
          <h1 className="hero-name title-in">أهلًا بك يا {state.profile?.name}</h1>
          <p className="hero-line" style={{ margin: '6px 0 14px' }}>{s.memorized ? `حفظت ${s.memorized} بيتًا من ${TOTAL_MAIN}، وبقي ${s.remaining}.` : 'بداية الطريق بيتٌ واحد. توكّل على الله وابدأ.'}</p>
          <div className="row">
            {last && <button className="btn btn-primary btn-lg" onClick={() => go('read', last.id)}><IPlay /> تابع من حيث توقفت</button>}
            <button className="btn btn-lg" onClick={() => go('whole', last?.id ?? null)}><IScroll /> المنظومة كاملة</button>
          </div>
          {last && <p className="small muted" style={{ margin: '8px 0 0' }}>آخر موضع: البيت {itemLabel(last.id)} — {last.bab >= 0 ? babTitle(last) : sectionTitle(last)}</p>}
        </div>
        <Ring value={s.memorized} total={TOTAL_MAIN} mastered={s.mastered} label={`${s.memorized} من ${TOTAL_MAIN}`} />
      </section>

      <div className="stack" style={{ marginTop: 16 }}>
        {late.length > 0 && state.lateDismissedOn !== today && (
          <div className="banner banner-warn" role="status">
            <IAlert />
            <div className="stack" style={{ gap: 8, flex: 1 }}>
              <span>عليك <b className="num">{late.length}</b> {late.length === 1 ? 'بيت متأخر' : 'أبيات متأخرة'} من أيام مضت. لا بأس، المهم الاستمرار.</span>
              <div className="row">
                <button className="btn btn-sm btn-primary" onClick={() => setResched(true)}>إعادة توزيع المتبقي</button>
                <button className="btn btn-sm" onClick={() => update((x) => ({ ...x, lateDismissedOn: today }))}>الاحتفاظ بالجدول</button>
              </div>
            </div>
          </div>
        )}
        {(storage.mode !== 'indexeddb' || !storage.lastSaveOk) && (
          <div className="banner banner-warn"><IAlert /><span>{storage.mode === 'memory' ? 'المتصفح لا يسمح بالتخزين هنا (ربما وضع التصفح الخاص). ستضيع البيانات عند إغلاق الصفحة؛ صدّر إنجازاتك قبل المغادرة.' : !storage.lastSaveOk ? 'تعذر الحفظ الأخير. صدّر نسخة احتياطية الآن.' : 'يعمل الحفظ بطريقة احتياطية (localStorage).'}</span></div>
        )}
        {needBackup && (
          <div className="banner banner-info">
            <IShield />
            <div className="row between" style={{ flex: 1 }}>
              <span>{daysSinceExport === null ? 'لم تصدّر نسخة احتياطية بعد.' : `مرّ ${daysSinceExport} أيام على آخر نسخة احتياطية.`} بياناتك في هذا المتصفح فقط.</span>
              <button className="btn btn-sm btn-soft" onClick={() => go('prefs')}><IDown /> تحميل إنجازاتي</button>
            </div>
          </div>
        )}

        <div className="grid2">
          <section className="panel lift" aria-labelledby="wird-h">
            <div className="row between">
              <h2 id="wird-h" className="h2"><IBook /> ورد اليوم</h2>
              {wird && <span className="pill pill-1 num">{wirdDone} / {wird.ids.length}</span>}
            </div>
            {!plan && <p className="muted">لا توجد خطة بعد. <button className="btn btn-sm btn-soft" onClick={() => go('plan')}>أنشئ خطة</button></p>}
            {plan && wird && (
              <div className="stack" style={{ marginTop: 10 }}>
                <div className="wird-range num">{rangeLabel(wird.ids)}</div>
                <div className="small muted">{(() => { const it = byId.get(wird.ids[0])!; return `${sectionTitle(it)}${it.bab >= 0 ? ' · ' + babTitle(it) : ''}`; })()}</div>
                <Progress value={wirdDone} total={wird.ids.length} label="إنجاز ورد اليوم" />
                <div className="row">
                  {wirdDone < wird.ids.length
                    ? <button className="btn btn-primary" onClick={() => go('wird', firstOpen)}><IPlay /> ابدأ ورد اليوم</button>
                    : <span className="pill pill-2" style={{ fontSize: '.9rem', padding: '6px 14px' }}><ICheck width={16} height={16} /> أتممت ورد اليوم، بارك الله فيك</span>}
                  {wirdDone < wird.ids.length && (
                    <button className="btn" onClick={() => act((x) => setStatus(x, wird.ids.filter((id) => !isDone(x.verses[id])), 2, today))}>اعتماد الورد كاملًا</button>
                  )}
                </div>
              </div>
            )}
            {plan && !wird && (
              <div className="stack" style={{ marginTop: 10 }}>
                <p style={{ margin: 0 }}>{reason ? `اليوم ${reason}؛ لا ورد فيه.` : next ? 'لا ورد مجدول اليوم.' : 'انتهت أيام الخطة.'}</p>
                {next && <p className="small muted" style={{ margin: 0 }}>الورد القادم: {WEEKDAYS_AR[weekday(next.date)]} {fmtGreg(next.date)} — الأبيات {rangeLabel(next.ids)}</p>}
                {!next && s.remaining > 0 && <button className="btn btn-sm btn-soft" onClick={() => go('plan')}>جدولة المتبقي</button>}
              </div>
            )}
          </section>

          <section className="panel lift" aria-labelledby="rev-h">
            <div className="row between">
              <h2 id="rev-h" className="h2"><IRepeat /> مراجعة اليوم</h2>
              {rev.reviewedToday > 0 && <span className="pill pill-2 num">راجعت {rev.reviewedToday}</span>}
            </div>
            {s.memorized === 0 ? <p className="muted">تظهر المراجعة بعد أن تحفظ أبياتًا.</p> : (
              <div className="stack" style={{ marginTop: 10 }}>
                <div className="row">
                  <span className="pill pill-1">محفوظ قريب: <b className="num">{rev.recent.length}</b></span>
                  <span className="pill pill-0">دورة المحفوظ: <b className="num">{rev.cycle.length}</b></span>
                  {rev.weak.length > 0 && <span className="pill pill-weak">يحتاج تثبيتًا: <b className="num">{rev.weak.length}</b></span>}
                </div>
                <p className="small muted" style={{ margin: 0 }}>{state.settings.review.enabled ? `اقتراح مرن: محفوظ آخر ${state.settings.review.recentDays} أيام، وجزء من القديم يختم المحفوظ كل ${state.settings.review.cycleDays} يومًا.` : 'الاقتراح التلقائي متوقف؛ اختر نطاق المراجعة بنفسك.'}</p>
                <div><button className="btn btn-soft" onClick={() => go('review')}>{revTotal ? `ابدأ المراجعة (${revTotal})` : 'اختر نطاق المراجعة'}</button></div>
              </div>
            )}
          </section>
        </div>

        <div className="grid3">
          <div className="stat good"><div className="k">المحفوظ</div><div className="v num">{s.memorized} <small>/ {TOTAL_MAIN}</small></div></div>
          <div className="stat"><div className="k">المتبقي</div><div className="v num">{s.remaining}</div></div>
          <div className="stat good"><div className="k">المتقن</div><div className="v num">{s.mastered}</div></div>
          <div className="stat blue"><div className="k">أيام الحفظ الفعلية</div><div className="v num">{s.studyDaysActual}</div></div>
          <div className="stat"><div className="k">الختم وفق الخطة</div><div className="v" style={{ fontSize: '1.05rem', paddingTop: 6 }}>{finish ? (fmtHijri(finish) || fmtGreg(finish)) : '—'}</div><div className="small muted">{finish ? fmtGreg(finish) : ''}</div></div>
          <div className="stat"><div className="k">الختم وفق معدلك الفعلي</div><div className="v" style={{ fontSize: '1.05rem', paddingTop: 6 }}>{s.projectedByRate ? (fmtHijri(s.projectedByRate) || fmtGreg(s.projectedByRate)) : '—'}</div><div className="small muted">{s.projectedByRate ? fmtGreg(s.projectedByRate) : 'يظهر بعد أول حفظ'}</div></div>
        </div>
      </div>

      {resched && plan && <RescheduleModal onClose={() => setResched(false)} onDone={(m) => { setResched(false); toast(m); }} />}
    </div>
  );
}

/** خيارات معالجة التأخر: الحفاظ على المقدار (يتأخر الختم) أو الحفاظ على تاريخ الختم (يزيد المقدار) */
export function RescheduleModal({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const { state, today, update } = useApp();
  const plan = state.plan!;
  const oldFinish = planFinish(plan, state.verses) ?? today;
  const units = unitsToSchedule(state, plan.includeRed);
  const opt = (keep: 'daily' | 'date') => {
    try {
      const target = oldFinish >= today ? oldFinish : today;
      return makePlan({ mode: keep, daily: plan.daily || 5, target, start: today, respectBab: plan.respectBab, includeRed: plan.includeRed }, units, state.exclusions, plan, new Date().toISOString());
    } catch { return null; }
  };
  const a = opt('daily'), b = opt('date');
  const endOf = (p: typeof a) => (p ? p.days[p.days.length - 1]?.date : null);
  const per = (p: typeof b) => { if (!p) return 0; const f = p.days.filter((d) => d.date >= today); return f.length ? Math.max(...f.map((d) => d.ids.length)) : 0; };
  const apply = (p: typeof a, label: string) => {
    if (!p) return;
    update((s) => { const { lateDismissedOn: _x, ...rest } = s; void _x; return logEvent({ ...rest, plan: p }, 'plan', today, { action: 'reschedule', keep: label }); });
    onDone('أُعيد توزيع المتبقي، ولم يتغير شيء من محفوظك.');
  };
  return (
    <Modal title="إعادة توزيع المتبقي" onClose={onClose}>
      <div className="stack">
        <p className="muted" style={{ margin: 0 }}>تُجدول الأبيات غير المحفوظة فقط ابتداءً من اليوم، ويبقى سجل الأيام الماضية كما هو.</p>
        <button className="panel lift" style={{ textAlign: 'start', cursor: 'pointer' }} disabled={!a} onClick={() => apply(a, 'daily')}>
          <b>الحفاظ على المقدار اليومي ({plan.daily} أبيات)</b>
          <div className="small muted">يتأخر الختم إلى: {endOf(a) ? `${fmtHijri(endOf(a)!)} — ${fmtGreg(endOf(a)!)}` : 'تعذر الحساب'}</div>
        </button>
        <button className="panel lift" style={{ textAlign: 'start', cursor: 'pointer' }} disabled={!b} onClick={() => apply(b, 'date')}>
          <b>الحفاظ على تاريخ الختم ({fmtGreg(oldFinish >= today ? oldFinish : today)})</b>
          <div className="small muted">{b ? `يزيد المقدار إلى نحو ${per(b)} أبيات يوميًا.` : 'تعذر الحساب'}</div>
        </button>
      </div>
    </Modal>
  );
}
