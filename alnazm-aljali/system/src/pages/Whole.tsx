import { useCallback, useEffect, useMemo, useState } from 'react';
import { BABS, SOURCE_NOTES, babRange, byId, poem, type BabRef } from '../lib/poem';
import { isDone, planDayOf } from '../lib/plan';
import { setStatus } from '../lib/state';
import { useApp } from '../store';
import { VerseRow, type HideMode } from '../components/Verse';
import { VerseSheet } from '../components/VerseSheet';
import { IToTop } from '../components/icons';
import { scrollToVerse, useLastTracker, useNoteCounts } from '../components/hooks';

const babDomId = (key: string) => 'bab-' + key.replace(':', '_').replace('-', 'm');

/** المنظومة كاملة في صفحة واحدة متصلة، بأقسامها وأبوابها */
export function Whole() {
  const { state, today, target, act, go } = useApp();
  const [showRed, setShowRed] = useState(true);
  const [hide, setHide] = useState<HideMode>('none');
  const [sheet, setSheet] = useState<string | null>(null);
  const noteCount = useNoteCounts();
  const wirdSet = useMemo(() => new Set(planDayOf(state.plan, today)?.ids ?? []), [state.plan, today]);
  useLastTracker(true, [showRed]);
  const quick = useCallback((id: string) => act((s) => setStatus(s, [id], 2, today)), [act, today]);

  const memorized = useMemo(() => Object.entries(state.verses).filter(([id, v]) => id.startsWith('v') && isDone(v)).length, [state.verses]);

  // الانتقال إلى بيت محدد (من «تابع» أو من رابط)
  useEffect(() => {
    const id = target ?? null;
    if (!id) return;
    const it = byId.get(id);
    if (it?.kind === 'r') setShowRed(true);
    // الكتل خارج الشاشة تُرسم عند الحاجة؛ نكرر التمرير بعد رسمها
    scrollToVerse(id, false);
    const t = window.setTimeout(() => scrollToVerse(id, false), 450);
    return () => window.clearTimeout(t);
  }, [target]);

  const jumpTo = (key: string) => {
    const el = document.getElementById(babDomId(key));
    if (!el) return;
    el.scrollIntoView({ block: 'start' });
    window.setTimeout(() => el.scrollIntoView({ block: 'start' }), 250);
  };

  let lastSec = -1;
  const blocks: { b: BabRef; secStart: boolean }[] = BABS.map((b) => { const secStart = b.sec !== lastSec; lastSec = b.sec; return { b, secStart }; });

  return (
    <div className={'wrap lay-' + state.settings.layout}>
      <div className="toolbar" role="toolbar" aria-label="أدوات المنظومة كاملة">
        <select className="input toolbar-grow" aria-label="الانتقال إلى باب" value="" onChange={(e) => { if (e.target.value) jumpTo(e.target.value); }}>
          <option value="">انتقل إلى باب…</option>
          {poem.sections.map((s, si) => (
            <optgroup key={s.id} label={s.title}>
              {BABS.filter((b) => b.sec === si).map((b) => <option key={b.key} value={b.key}>{b.bab >= 0 ? b.title : s.title} — {babRange(b)}</option>)}
            </optgroup>
          ))}
          <option value="appendix">الملحق</option>
        </select>
        <select className="input" aria-label="وضع الإخفاء" value={hide} onChange={(e) => setHide(e.target.value as HideMode)}>
          <option value="none">إظهار البيت كاملًا</option>
          <option value="ajz">إخفاء العجز</option>
          <option value="sadr">إخفاء الصدر</option>
          <option value="all">إخفاء البيت كله</option>
        </select>
        <button type="button" className="chip-toggle" aria-pressed={showRed} onClick={() => setShowRed(!showRed)} style={{ minHeight: 36 }}>إظهار الإحمرار</button>
      </div>

      <header style={{ textAlign: 'center', padding: '10px 0 2px' }}>
        <h1 className="page-title">{poem.title}</h1>
        <p className="small muted num" style={{ margin: '2px 0 0' }}>{poem.meta['الناظم']} · {poem.meta['البحر']} · محفوظ {memorized} من 889</p>
      </header>

      {blocks.map(({ b, secStart }) => (
        <section key={b.key} id={babDomId(b.key)} className="whole-bab" aria-label={b.bab >= 0 ? b.title : b.secTitle}>
          {secStart && <h2 className="sec-h">{b.secTitle}</h2>}
          {b.bab >= 0 && <h3 className="bab-h"><span>{b.title}</span></h3>}
          <div className="verses">
            {b.ids.map((id) => {
              const it = byId.get(id)!;
              if (it.kind === 'r' && !showRed) return null;
              return (
                <div key={id} style={{ display: 'contents' }}>
                  <VerseRow item={it} v={state.verses[id]} hide={hide} today={wirdSet.has(id)} target={target === id} noteCount={noteCount.get(id)} onQuick={quick} onOpen={setSheet} />
                  {SOURCE_NOTES.get(id)?.map((t, i) => <p key={i} className="src-note">ملاحظة: {t}</p>)}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <section id={babDomId('appendix')} className="whole-bab" aria-label="الملحق">
        <h2 className="sec-h">ملحق</h2>
        <h3 className="bab-h"><span>{poem.appendix.title}</span></h3>
        <p className="small muted" style={{ textAlign: 'center', margin: 0 }}>{poem.appendix.subtitle}</p>
        <p style={{ fontFamily: 'var(--f-verse)', fontSize: 'calc(1.1rem * var(--fs))', margin: '6px 0' }}>{poem.appendix.intro}</p>
        <div className="verses">
          {poem.appendix.items.filter((x) => !x.extra).map((it) => <VerseRow key={it.id} item={it} v={state.verses[it.id]} hide={hide} noteCount={noteCount.get(it.id)} onQuick={quick} onOpen={setSheet} />)}
        </div>
        <h3 className="bab-h"><span>{poem.appendix.extraTitle}</span></h3>
        <p style={{ fontFamily: 'var(--f-verse)', fontSize: 'calc(1.1rem * var(--fs))', margin: '6px 0' }}>{poem.appendix.extraIntro}</p>
        <div className="verses">
          {poem.appendix.items.filter((x) => x.extra).map((it) => <VerseRow key={it.id} item={it} v={state.verses[it.id]} hide={hide} noteCount={noteCount.get(it.id)} onQuick={quick} onOpen={setSheet} />)}
        </div>
      </section>

      <div className="pager">
        <span className="small muted">نهاية المنظومة</span>
        <button className="btn btn-sm" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><IToTop /> إلى الأعلى</button>
      </div>

      {sheet && <VerseSheet id={sheet} onClose={() => setSheet(null)} onFocus={(id) => go('read', id)} />}
    </div>
  );
}

