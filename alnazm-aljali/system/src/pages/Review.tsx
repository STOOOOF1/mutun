import { useMemo, useState } from 'react';
import { addDays, fmtGreg } from '../lib/dates';
import { BABS, ITEMS, byId, poem } from '../lib/poem';
import { memorizedIn, memorizedOnDays, suggestReview } from '../lib/review';
import { parseRanges, recordReview, setWeak, upsertNote } from '../lib/state';
import { useApp } from '../store';
import { IRepeat, ICheck, IChevL, IChevR } from '../components/icons';
import { Empty, Modal, Seg } from '../components/ui';
import { VerseNum, VerseText, type HideMode } from '../components/Verse';

type Scope = 'suggested' | 'yesterday' | 'week' | 'bab' | 'range' | 'all' | 'weak';

export function ReviewPage() {
  const { state, today, act, update, toast } = useApp();
  const sug = useMemo(() => suggestReview(state, today), [state, today]);
  const [scope, setScope] = useState<Scope>(state.settings.review.enabled ? 'suggested' : 'week');
  const [babKey, setBabKey] = useState(BABS[0].key);
  const [range, setRange] = useState('');
  const [hide, setHide] = useState<HideMode>('ajz');
  const [idx, setIdx] = useState(0);
  const [started, setStarted] = useState(false);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [sessionDone, setSessionDone] = useState<Set<string>>(new Set());

  const ids = useMemo(() => {
    const allMem = ITEMS.filter((x) => (state.verses[x.id]?.st ?? 0) >= 2).map((x) => x.id);
    switch (scope) {
      case 'suggested': return [...new Set([...sug.weak, ...sug.recent, ...sug.cycle])].filter((id) => state.verses[id]?.lastRv !== today || sessionDone.has(id));
      case 'yesterday': return memorizedOnDays(state, addDays(today, -1), addDays(today, -1));
      case 'week': return memorizedOnDays(state, addDays(today, -7), addDays(today, -1));
      case 'bab': return memorizedIn(state, BABS.find((b) => b.key === babKey)?.ids ?? []);
      case 'range': return memorizedIn(state, parseRanges(range).ids);
      case 'weak': return ITEMS.filter((x) => state.verses[x.id]?.weak).map((x) => x.id);
      default: return allMem;
    }
  }, [scope, sug, state, today, babKey, range, sessionDone]);

  const cur = ids[Math.min(idx, ids.length - 1)];
  const it = cur ? byId.get(cur) : undefined;
  const reviewed = ids.filter((id) => state.verses[id]?.lastRv === today).length;

  const mark = (id: string, weak?: boolean) => {
    act((s) => recordReview(s, [id], today));
    if (weak !== undefined && !!state.verses[id]?.weak !== weak) update((s) => setWeak(s, [id], weak, today).state);
    setSessionDone((x) => new Set(x).add(id));
    if (idx < ids.length - 1) setIdx(idx + 1);
    else toast('أتممت مراجعة النطاق. أحسن الله إليك.');
  };

  return (
    <div className="wrap enter">
      <div className="page-head">
        <div><div className="eyebrow">تثبيت المحفوظ</div><h1 className="page-title">المراجعة</h1>
          <div className="page-sub num">راجعت اليوم {sug.reviewedToday} {sug.reviewedToday === 1 ? 'بيتًا' : 'أبيات'}</div></div>
      </div>

      <section className="panel stack">
        <div className="field">
          <span className="label">نطاق المراجعة</span>
          <div className="chips">
            {([['suggested', 'المقترح لليوم'], ['yesterday', 'ورد أمس'], ['week', 'آخر أسبوع'], ['bab', 'باب'], ['range', 'نطاق أرقام'], ['all', 'كل المحفوظ'], ['weak', 'يحتاج تثبيتًا']] as [Scope, string][]).map(([v, t]) => (
              <button key={v} type="button" className="chip-toggle" aria-pressed={scope === v} onClick={() => { setScope(v); setIdx(0); setStarted(false); }}>{t}</button>
            ))}
          </div>
        </div>
        {scope === 'suggested' && <p className="small muted" style={{ margin: 0 }}>{state.settings.review.enabled ? `ما يحتاج تثبيتًا (${sug.weak.length})، ومحفوظ آخر ${state.settings.review.recentDays} أيام (${sug.recent.length})، وجزء من المحفوظ القديم (${sug.cycle.length}) يختم المحفوظ كل ${state.settings.review.cycleDays} يومًا. يمكن تعديل ذلك من الإعدادات.` : 'الاقتراح التلقائي متوقف من الإعدادات.'}</p>}
        {scope === 'bab' && (
          <select className="input" aria-label="الباب" value={babKey} onChange={(e) => { setBabKey(e.target.value); setIdx(0); }}>
            {poem.sections.map((s, si) => <optgroup key={s.id} label={s.title}>{BABS.filter((b) => b.sec === si).map((b) => <option key={b.key} value={b.key}>{b.bab >= 0 ? b.title : s.title}</option>)}</optgroup>)}
          </select>
        )}
        {scope === 'range' && <input className="input num" aria-label="نطاق الأرقام" placeholder="مثال: 1-50، 80-95" value={range} onChange={(e) => { setRange(e.target.value); setIdx(0); }} />}
        <div className="row between">
          <span className="num"><b>{ids.length}</b> بيتًا في النطاق · روجع اليوم منها <b>{reviewed}</b></span>
          <Seg label="طريقة الاختبار" value={hide} onChange={setHide} options={[{ v: 'none', t: 'إظهار' }, { v: 'ajz', t: 'إخفاء العجز' }, { v: 'sadr', t: 'إخفاء الصدر' }, { v: 'all', t: 'إخفاء البيت' }]} />
        </div>
        <div className="row">
          <button className="btn btn-primary" disabled={!ids.length} onClick={() => { setStarted(true); setIdx(0); }}><IRepeat /> ابدأ المراجعة</button>
          <button className="btn" disabled={!ids.length} onClick={() => act((s) => recordReview(s, ids, today))}><ICheck /> راجعت النطاق كله</button>
        </div>
      </section>

      {!ids.length && <Empty icon={<IRepeat />} title="لا أبيات في هذا النطاق">{Object.values(state.verses).some((v) => v.st >= 2) ? 'اختر نطاقًا آخر.' : 'احفظ أبياتًا أولًا ثم عد للمراجعة.'}</Empty>}

      {started && it && (
        <div className="focus-stage" style={{ marginTop: 12 }}>
          <div className={'focus-card slide-in' + (it.kind !== 'v' ? ' is-red' : '')} key={it.id + idx}>
            <div className="focus-head">
              <div className="row"><VerseNum item={it} v={state.verses[it.id]} /><span>{BABS.find((b) => b.ids.includes(it.id))?.title}</span></div>
              <span className="num">{idx + 1} / {ids.length}</span>
            </div>
            <VerseText item={it} hide={hide} resetKey={it.id + hide + idx} />
            <p className="small muted" style={{ textAlign: 'center', marginBottom: 0 }}>المراجعات: {state.verses[it.id]?.rv ?? 0}{state.verses[it.id]?.lastRv ? ` · آخرها ${fmtGreg(state.verses[it.id]!.lastRv!)}` : ''}</p>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="btn btn-good btn-lg" onClick={() => mark(it.id, false)}><ICheck /> راجعت، ثابت</button>
            <button className="btn btn-danger btn-lg" onClick={() => mark(it.id, true)}>راجعت، يحتاج تثبيتًا</button>
          </div>
          <div className="focus-nav">
            <button className="btn" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><IChevR /> السابق</button>
            <button className="btn btn-ghost btn-sm" onClick={() => { setNoteFor(it.id); setNoteText(''); }}>ملاحظة على صعوبة</button>
            <button className="btn" disabled={idx >= ids.length - 1} onClick={() => setIdx(idx + 1)}>تخطٍّ <IChevL /></button>
          </div>
        </div>
      )}

      {noteFor && (
        <Modal title="ملاحظة على الصعوبة" onClose={() => setNoteFor(null)} foot={<><button className="btn btn-ghost" onClick={() => setNoteFor(null)}>إلغاء</button><button className="btn btn-primary" disabled={!noteText.trim()} onClick={() => { update((s) => upsertNote(s, 'verse', noteFor, noteText.trim(), today)); setNoteFor(null); toast('حُفظت الملاحظة'); }}>حفظ</button></>}>
          <textarea className="input" aria-label="الملاحظة" value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="ما الذي يلتبس عليك في هذا البيت؟" maxLength={5000} />
        </Modal>
      )}
    </div>
  );
}
