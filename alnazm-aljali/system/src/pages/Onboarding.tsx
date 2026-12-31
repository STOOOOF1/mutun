import { useMemo, useState } from 'react';
import { addDays, hijriSupported, WEEKDAYS_AR } from '../lib/dates';
import { BABS, ITEMS, byId, poem } from '../lib/poem';
import { emptyState, logEvent, parseRanges, setStatus } from '../lib/state';
import type { AppState } from '../lib/types';
import { useApp } from '../store';
import { BrandMark, IChevL, IChevR } from '../components/icons';
import { DateField } from '../components/ui';
import { PlanFields, PlanPreview, computePlan, type PlanDraft } from '../components/PlanEditor';
import { VerseText } from '../components/Verse';
import { ImportButtons } from '../components/ImportFlow';

export function Onboarding() {
  const { today, replace, go } = useApp();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [start, setStart] = useState(today);
  const [ranges, setRanges] = useState('');
  const [babs, setBabs] = useState<Set<string>>(new Set());
  const [weekdays, setWeekdays] = useState<number[]>([5]);
  const [draft, setDraft] = useState<PlanDraft>({ mode: 'daily', daily: 5, target: addDays(today, 180), start: today, respectBab: false, includeRed: false });
  const [fontScale, setFontScale] = useState(1);
  const [cal, setCal] = useState<'h' | 'g'>(hijriSupported() ? 'h' : 'g');

  const pre = useMemo(() => {
    const r = parseRanges(ranges);
    const set = new Set(r.ids);
    BABS.forEach((b) => { if (babs.has(b.key)) b.mainIds.forEach((id) => set.add(id)); });
    return { ids: [...set], error: r.error };
  }, [ranges, babs]);

  const base: AppState = useMemo(() => {
    let s = emptyState();
    s = { ...s, settings: { ...s.settings, startCal: cal, fontScale, includeRed: draft.includeRed, respectBab: draft.respectBab }, exclusions: { weekdays, dates: [], ranges: [] } };
    if (pre.ids.length) s = setStatus(s, pre.ids, 2, start, { pre: true }).state;
    return s;
  }, [pre.ids, start, weekdays, cal, fontScale, draft.includeRed, draft.respectBab]);

  const d2 = { ...draft, start };
  const result = useMemo(() => computePlan(base, d2, base.exclusions, null), [base, draft, start]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = () => {
    let s: AppState = { ...base, profile: { name: name.trim(), createdAt: new Date().toISOString() } };
    if (result.plan) s = { ...s, plan: result.plan };
    s = logEvent(s, 'plan', today, { action: 'create', mode: d2.mode });
    const firstOpen = ITEMS.find((x) => x.kind === 'v' && !((s.verses[x.id]?.st ?? 0) >= 2));
    s = { ...s, last: firstOpen ? { id: firstOpen.id } : null };
    replace(s);
    go('home');
  };

  const steps = 5;
  const canNext = [name.trim().length >= 2, !pre.error, weekdays.length < 7, !!result.plan || result.units === 0, true][step];
  const sample = byId.get('v009')!;

  return (
    <main className="onb">
      <div className="onb-card enter" key={step}>
        <div className="onb-steps" aria-label={`الخطوة ${step + 1} من ${steps}`}>{Array.from({ length: steps }, (_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>

        {step === 0 && (
          <div className="stack">
            <BrandMark className="brand-mark" style={{ margin: '0 auto' }} />
            <h1 className="onb-title title-in">رحلتي مع النظم الجلي</h1>
            <p className="onb-verse">بِحَمْدِ رَبِّي أَبْدَأُ الْكَلَامَا ۞ مُصَلِّيًا مُسَلِّمًا دَوَامَا</p>
            <p className="muted small" style={{ textAlign: 'center', margin: 0 }}>{poem.title} — {poem.meta['الناظم']} · 889 بيتًا من الرجز ومعها الإحمرار</p>
            <div className="field" style={{ marginTop: 10 }}>
              <label className="label" htmlFor="onb-name">ما اسمك يا طالب العلم؟</label>
              <input id="onb-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" placeholder="الاسم كما تحب أن تُنادى به"
                onKeyDown={(e) => { if (e.key === 'Enter' && canNext) setStep(1); }} />
            </div>
            <p className="hint">إن كنت زائرًا فبياناتك في هذا الجهاز فقط، وبحسابك تُزامَن مع الخادم. ويمكنك تصديرها في أي وقت.</p>
            <div className="panel-quiet row between" style={{ padding: 12 }}>
              <span className="small">لديك ملف إنجازات من جهاز آخر؟</span>
              <div className="row"><ImportButtons /></div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="stack">
            <h2 className="onb-title" style={{ fontSize: '1.6rem' }}>متى تبدأ؟</h2>
            <div className="field">
              <span className="label">التقويم المفضل للعرض والإدخال</span>
              <div className="seg" role="group" aria-label="التقويم المفضل">
                <button type="button" aria-pressed={cal === 'h'} onClick={() => setCal('h')} disabled={!hijriSupported()}>هجري (أم القرى)</button>
                <button type="button" aria-pressed={cal === 'g'} onClick={() => setCal('g')}>ميلادي</button>
              </div>
              {!hijriSupported() && <span className="err">متصفحك لا يدعم تقويم أم القرى؛ ستظهر التواريخ بالميلادي فقط.</span>}
            </div>
            <DateField id="onb-start" label="تاريخ بدء الحفظ" value={start} onChange={(d) => { setStart(d); setDraft((x) => ({ ...x, start: d })); }} />
            <div className="field">
              <label className="label" htmlFor="onb-pre">ما سبق حفظه (إن وجد)</label>
              <input id="onb-pre" className="input num" value={ranges} onChange={(e) => setRanges(e.target.value)} placeholder="مثال: 1-120، 150-160" />
              <span className="hint">أرقام أبيات أو نطاقات. تُسجَّل «محفوظة قبل الخطة» ولا تدخل في متوسط الحفظ اليومي.</span>
              {pre.error && <span className="err">{pre.error}</span>}
            </div>
            <details>
              <summary className="label" style={{ cursor: 'pointer' }}>أو اختر أبوابًا كاملة</summary>
              <div className="babpick" style={{ marginTop: 8 }}>
                {poem.sections.map((s, si) => (
                  <details key={s.id}>
                    <summary>{s.title}</summary>
                    {BABS.filter((b) => b.sec === si && b.mainIds.length).map((b) => (
                      <label key={b.key} className="check small">
                        <input type="checkbox" checked={babs.has(b.key)} onChange={(e) => setBabs((x) => { const n = new Set(x); if (e.target.checked) n.add(b.key); else n.delete(b.key); return n; })} />
                        {b.bab >= 0 ? b.title : '(أبيات القسم)'} <span className="muted num">({b.mainIds.length})</span>
                      </label>
                    ))}
                  </details>
                ))}
              </div>
            </details>
            {pre.ids.length > 0 && <div className="banner banner-good"><span>سيُسجَّل <b className="num">{pre.ids.length}</b> بيتًا محفوظًا من قبل.</span></div>}
          </div>
        )}

        {step === 2 && (
          <div className="stack">
            <h2 className="onb-title" style={{ fontSize: '1.6rem' }}>أيام الحفظ في الأسبوع</h2>
            <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>اختر الأيام التي تحفظ فيها. يمكنك لاحقًا استثناء تواريخ محددة أو إجازات من الإعدادات.</p>
            <div className="chips" style={{ justifyContent: 'center' }}>
              {WEEKDAYS_AR.map((w, i) => (
                <button key={i} type="button" className="chip-toggle" aria-pressed={!weekdays.includes(i)} onClick={() => setWeekdays((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))}>{w}</button>
              ))}
            </div>
            <p className="hint" style={{ textAlign: 'center' }}>{7 - weekdays.length} أيام حفظ أسبوعيًا{weekdays.length ? ` · المستثنى: ${weekdays.map((i) => WEEKDAYS_AR[i]).join('، ')}` : ''}</p>
            {weekdays.length >= 7 && <span className="err" style={{ textAlign: 'center' }}>اختر يومًا واحدًا على الأقل.</span>}
          </div>
        )}

        {step === 3 && (
          <div className="stack">
            <h2 className="onb-title" style={{ fontSize: '1.6rem' }}>خطة الحفظ</h2>
            <PlanFields draft={d2} set={(p) => { if (p.start) setStart(p.start); setDraft((x) => ({ ...x, ...p })); }} idPrefix="onb" />
            <PlanPreview result={result} start={start} />
          </div>
        )}

        {step === 4 && (
          <div className="stack">
            <h2 className="onb-title" style={{ fontSize: '1.6rem' }}>تفضيلات العرض</h2>
            <div className="field">
              <label className="label" htmlFor="onb-fs">حجم خط الأبيات</label>
              <input id="onb-fs" type="range" min={0.7} max={2} step={0.05} value={fontScale} onChange={(e) => setFontScale(+e.target.value)} />
            </div>
            <div className="panel-quiet lay-auto" style={{ ['--fs' as string]: fontScale }}>
              <VerseText item={sample} />
            </div>
            <p className="hint">الكلمات الملوّنة هي <b>أصول مسائل الباب</b> كما ميّزها المحقق. ويمكن تكبير الخط وتصغيره في أي وقت من أعلى الشاشة.</p>
          </div>
        )}

        <div className="row between" style={{ marginTop: 22 }}>
          {step > 0 ? <button className="btn btn-ghost" onClick={() => setStep(step - 1)}><IChevR /> السابق</button> : <span />}
          {step < steps - 1
            ? <button className="btn btn-primary" disabled={!canNext} onClick={() => setStep(step + 1)}>التالي <IChevL /></button>
            : <button className="btn btn-good btn-lg" onClick={finish}>ابدأ الرحلة</button>}
        </div>
      </div>
    </main>
  );
}
