import { useMemo, useState } from 'react';
import { fmtGreg, fmtHijri } from '../lib/dates';
import { TOTAL_MAIN, poem } from '../lib/poem';
import { planFinish } from '../lib/plan';
import { byBab, bySection, dailySeries, summarize } from '../lib/stats';
import { useApp } from '../store';
import { IChart } from '../components/icons';
import { Empty, Progress, Ring } from '../components/ui';

export function StatsPage() {
  const { state, today } = useApp();
  const s = useMemo(() => summarize(state, today), [state, today]);
  const series = useMemo(() => dailySeries(state, today, 14), [state, today]);
  const secs = useMemo(() => bySection(state), [state]);
  const [openSec, setOpenSec] = useState<number | null>(null);
  const max = Math.max(1, ...series.map((d) => Math.max(d.memo, d.review)));
  const finish = planFinish(state.plan, state.verses);
  const hasData = s.memorized > 0 || s.reviewsTotal > 0;

  return (
    <div className="wrap enter">
      <div className="page-head"><div><div className="eyebrow">من بياناتك الفعلية</div><h1 className="page-title">الإحصاءات</h1></div></div>
      {!hasData && <Empty icon={<IChart />} title="لا بيانات بعد">ابدأ بحفظ أول بيت، وستظهر هنا أرقامك الحقيقية.</Empty>}

      <div className="stack">
        <div className="grid2">
          <section className="panel" style={{ display: 'grid', placeItems: 'center', gap: 8 }}>
            <Ring value={s.memorized} total={TOTAL_MAIN} mastered={s.mastered} label={`${s.memorized} محفوظ`} size={190} />
            <div className="legend"><span><i style={{ background: 'var(--emerald)' }} />محفوظ</span><span><i style={{ background: 'var(--gilt)' }} />متقن</span></div>
          </section>
          <div className="grid3" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
            <div className="stat good"><div className="k">المحفوظ</div><div className="v num">{s.memorized}</div></div>
            <div className="stat good"><div className="k">المتقن</div><div className="v num">{s.mastered}</div></div>
            <div className="stat"><div className="k">المتبقي</div><div className="v num">{s.remaining}</div></div>
            <div className="stat blue"><div className="k">نسبة الإنجاز</div><div className="v num">{s.pct.toFixed(1)}٪</div></div>
            <div className="stat"><div className="k">جارٍ الحفظ</div><div className="v num">{s.inProgress}</div></div>
            <div className="stat"><div className="k">يحتاج تثبيتًا</div><div className="v num" style={{ color: s.weak ? 'var(--rose)' : undefined }}>{s.weak}</div></div>
          </div>
        </div>

        <div className="grid3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <div className="stat"><div className="k">متوسط الحفظ في يوم الحفظ الفعلي</div><div className="v num">{s.avgPerActualDay.toFixed(1)} <small>بيت</small></div></div>
          <div className="stat"><div className="k">المتوسط على أيام الخطة المتاحة</div><div className="v num">{s.avgPerPlannedDay.toFixed(1)} <small>بيت</small></div></div>
          <div className="stat"><div className="k">حفظ جديد هذا الأسبوع</div><div className="v num">{s.week}</div></div>
          <div className="stat"><div className="k">حفظ جديد آخر 30 يومًا</div><div className="v num">{s.month}</div></div>
          <div className="stat"><div className="k">مراجعات هذا الأسبوع</div><div className="v num">{s.reviewsWeek}</div></div>
          <div className="stat"><div className="k">إجمالي المراجعات</div><div className="v num">{s.reviewsTotal}</div></div>
          <div className="stat"><div className="k">محفوظ قبل الخطة</div><div className="v num">{s.preCount}</div></div>
          <div className="stat"><div className="k">الإحمرار المحفوظ</div><div className="v num">{s.redMemorized} <small>/ {s.redTotal}</small></div></div>
        </div>

        <section className="panel">
          <h2 className="h2">آخر 14 يومًا</h2>
          <div className="bars" role="img" aria-label="الحفظ الجديد والمراجعة في آخر 14 يومًا">
            {series.map((d) => (
              <div className="b" key={d.d} title={`${fmtGreg(d.d)}: حفظ ${d.memo}، مراجعة ${d.review}`}>
                <i className="r" style={{ height: `${(d.review / max) * 100}%`, opacity: d.review ? 1 : 0 }} />
                <i style={{ height: `${(d.memo / max) * 100}%`, opacity: d.memo ? 1 : 0.25 }} />
                <span>{+d.d.slice(8)}</span>
              </div>
            ))}
          </div>
          <div className="legend" style={{ marginTop: 8 }}><span><i style={{ background: 'var(--emerald)' }} />حفظ جديد</span><span><i style={{ background: 'color-mix(in srgb, var(--blue) 55%, transparent)' }} />مراجعة</span><span className="num">أعلى قيمة: {max}</span></div>
        </section>

        <div className="grid2">
          <section className="panel">
            <h2 className="h2">الختم المتوقع</h2>
            <div className="stack" style={{ marginTop: 10 }}>
              <div><div className="small muted">وفق الخطة الحالية</div><b>{finish ? `${fmtHijri(finish)} — ${fmtGreg(finish)}` : 'لا خطة'}</b></div>
              <div><div className="small muted">وفق معدلك الفعلي</div><b>{s.projectedByRate ? `${fmtHijri(s.projectedByRate)} — ${fmtGreg(s.projectedByRate)}` : 'يظهر بعد أول حفظ ضمن الخطة'}</b></div>
              <div><div className="small muted">أيام الحفظ الفعلية</div><b className="num">{s.studyDaysActual}</b></div>
            </div>
          </section>
          <section className="panel">
            <h2 className="h2">التقدم بحسب الأقسام</h2>
            <div style={{ marginTop: 8 }}>
              {secs.map((g) => {
                const si = poem.sections.findIndex((x) => x.id === g.key);
                return (
                  <div key={g.key}>
                    <button className="gp" style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px dashed var(--line)', textAlign: 'start', cursor: 'pointer' }} aria-expanded={openSec === si} onClick={() => setOpenSec(openSec === si ? null : si)}>
                      <span className="t">{g.title}</span><span className="n">{g.memorized}/{g.total}</span>
                      <Progress value={g.memorized} total={g.total} thin label={g.title} />
                    </button>
                    {openSec === si && (
                      <div style={{ paddingInlineStart: 16 }}>
                        {byBab(state, si).map((b) => (
                          <div className="gp" key={b.key}><span className="t small">{b.title}</span><span className="n">{b.memorized}/{b.total}</span><Progress value={b.memorized} total={b.total} thin label={b.title} /></div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
