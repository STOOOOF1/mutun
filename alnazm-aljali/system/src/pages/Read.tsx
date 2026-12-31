import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BABS, ITEMS, SOURCE_NOTES, babKey, babRange, byId, poem, search, vid, type PoemItem } from '../lib/poem';
import { isDone, planDayOf, nextPlanDay } from '../lib/plan';
import { recordReview, setStatus, setWeak, upsertNote } from '../lib/state';
import { STATUS_LABEL, type Status } from '../lib/types';
import { fmtGreg } from '../lib/dates';
import { useApp } from '../store';
import { VerseRow, VerseText, VerseNum, StatusPill, type HideMode } from '../components/Verse';
import { VerseSheet } from '../components/VerseSheet';
import { Empty, Modal, Seg } from '../components/ui';
import { IBook, IChevL, IChevR, ICheck, IFocus, IList, INote, ISearch, IX } from '../components/icons';
import { rangeLabel } from '../components/PlanEditor';
import { scrollToVerse, useLastTracker, useNoteCounts } from '../components/hooks';

type Scope = 'wird' | 'bab' | 'search';
type View = 'list' | 'focus';
type Filter = 'all' | 'open' | 'done' | 'weak';

export function Read({ initialScope }: { initialScope?: Scope }) {
  const { state, today, target, act, update, go } = useApp();
  const wird = planDayOf(state.plan, today) ?? nextPlanDay(state.plan, today);
  const startId = target ?? state.last?.id ?? 'v001';
  const [scope, setScope] = useState<Scope>(initialScope ?? 'bab');
  const [babIdx, setBabIdx] = useState(() => Math.max(0, BABS.findIndex((b) => b.key === babKey(byId.get(startId) ?? ITEMS[0]))));
  const [view, setView] = useState<View>('list');
  const [hide, setHide] = useState<HideMode>('none');
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<string | null>(null);
  const [babNote, setBabNote] = useState(false);
  const [focusId, setFocusId] = useState<string>(startId);
  const [dir, setDir] = useState<1 | -1>(1);
  const [jump, setJump] = useState('');
  const [moreTools, setMoreTools] = useState(false);

  // الانتقال من رابط إلى بيت معيّن
  useEffect(() => {
    if (!target) return;
    const it = byId.get(target);
    if (!it || it.kind === 'a') return;
    if (initialScope === 'wird' && wird?.ids.includes(target)) setScope('wird');
    else { setScope('bab'); setBabIdx(Math.max(0, BABS.findIndex((b) => b.key === babKey(it)))); }
    setFocusId(target);
    setView('list');
    scrollToVerse(target);
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const bab = BABS[babIdx];
  const results = useMemo(() => (scope === 'search' ? search(q, 150) : []), [scope, q]);
  const baseItems: PoemItem[] = useMemo(() => {
    if (scope === 'wird') return (wird?.ids ?? []).map((id) => byId.get(id)!);
    if (scope === 'search') return results;
    return bab.ids.map((id) => byId.get(id)!);
  }, [scope, wird, results, bab]);
  const items = useMemo(() => baseItems.filter((it) => {
    const v = state.verses[it.id];
    if (filter === 'open') return !isDone(v);
    if (filter === 'done') return isDone(v);
    if (filter === 'weak') return !!v?.weak;
    return true;
  }), [baseItems, filter, state.verses]);

  const wirdSet = useMemo(() => new Set(planDayOf(state.plan, today)?.ids ?? []), [state.plan, today]);
  const noteCount = useNoteCounts();
  const setLast = useLastTracker(view === 'list' && scope !== 'search', [items, view, scope]);

  const quick = useCallback((id: string) => act((s) => setStatus(s, [id], 2, today)), [act, today]);
  const toggle = useCallback((id: string) => setSel((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; }), []);
  const bulk = (fn: (ids: string[]) => void) => { const ids = items.map((x) => x.id).filter((id) => sel.has(id)); if (ids.length) fn(ids); setSel(new Set()); setSelecting(false); };
  const goBab = (i: number) => { setBabIdx(i); window.scrollTo({ top: 0 }); };

  // وضع التركيز
  const fIdx = Math.max(0, items.findIndex((x) => x.id === focusId));
  const fItem = items[fIdx];
  useEffect(() => { if (view === 'focus' && fItem) setLast(fItem.id); }, [view, fItem, setLast]);
  const step = useCallback((d: 1 | -1) => {
    const n = fIdx + d;
    if (n < 0 || n >= items.length) {
      if (scope === 'bab') {
        const nb = babIdx + d;
        if (nb >= 0 && nb < BABS.length) { setBabIdx(nb); const ids = BABS[nb].ids; setFocusId(d > 0 ? ids[0] : ids[ids.length - 1]); setDir(d); }
      }
      return;
    }
    setDir(d); setFocusId(items[n].id);
  }, [fIdx, items, scope, babIdx]);
  useEffect(() => {
    if (view !== 'focus') return;
    const onKey = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement;
      if (tg && /INPUT|TEXTAREA|SELECT/.test(tg.tagName)) return;
      if (document.querySelector('.overlay')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(-1); }
      else if (fItem && ['1', '2', '3', '4'].includes(e.key)) act((s) => setStatus(s, [fItem.id], (+e.key - 1) as Status, today));
      else if (e.key === ' ') { const h = document.querySelector<HTMLElement>('.focus-card .hidden-part:not(.revealed)'); if (h) { e.preventDefault(); h.click(); } }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, step, fItem, act, today]);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const doJump = () => {
    const n = parseInt(jump.replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))), 10);
    if (!n || n < 1 || n > 889) return;
    go('read', vid(n));
    setJump('');
  };

  const babNotes = state.notes.filter((n) => n.target.type === 'bab' && n.target.key === bab.key);
  const doneInScope = baseItems.filter((x) => isDone(state.verses[x.id])).length;
  const lay = 'lay-' + state.settings.layout;

  return (
    <div className={'wrap ' + lay}>
      <div className="toolbar" role="toolbar" aria-label="أدوات العرض">
        <Seg label="النطاق" value={scope} onChange={(s) => { setScope(s); window.scrollTo({ top: 0 }); }} options={[{ v: 'wird', t: 'ورد اليوم' }, { v: 'bab', t: 'الأبواب' }, { v: 'search', t: <><ISearch width={15} height={15} style={{ verticalAlign: '-2px' }} /> بحث</> }]} />
        <Seg label="طريقة العرض" value={view} onChange={(v) => { setView(v); if (v === 'focus' && !items.some((x) => x.id === focusId) && items[0]) setFocusId(items[0].id); }}
          options={[{ v: 'list', t: <><IList width={15} height={15} style={{ verticalAlign: '-2px' }} /> قراءة</> }, { v: 'focus', t: <><IFocus width={15} height={15} style={{ verticalAlign: '-2px' }} /> <span className="lbl-long">حفظ مركّز</span><span className="lbl-short">تركيز</span></> }]} />
        {scope === 'bab' && (
          <select className="input toolbar-grow" aria-label="اختر الباب" value={babIdx} onChange={(e) => goBab(+e.target.value)}>
            {poem.sections.map((s, si) => (
              <optgroup key={s.id} label={s.title}>
                {BABS.map((b, i) => (b.sec === si ? <option key={b.key} value={i}>{b.bab >= 0 ? b.title : `${s.title} (أبيات القسم)`} — {babRange(b)}</option> : null))}
              </optgroup>
            ))}
          </select>
        )}
        {scope === 'search' && (
          <input className="input toolbar-grow" type="search" autoFocus placeholder="كلمة من الأبيات أو رقم بيت" value={q} onChange={(e) => setQ(e.target.value)} aria-label="بحث" />
        )}
        {scope === 'wird' && <span className="toolbar-grow small muted num">{wird ? `${rangeLabel(wird.ids)}${wird.date !== today ? ` · ${fmtGreg(wird.date)}` : ''}` : 'لا ورد'}</span>}
        <button className="btn btn-sm toolbar-toggle" aria-expanded={moreTools} onClick={() => setMoreTools(!moreTools)}>{moreTools ? 'إخفاء الأدوات' : 'أدوات'}{hide !== 'none' || filter !== 'all' ? ' •' : ''}</button>
        <div className="toolbar-more" data-open={moreTools}>
          <select className="input" aria-label="وضع الإخفاء" value={hide} onChange={(e) => setHide(e.target.value as HideMode)}>
            <option value="none">إظهار البيت كاملًا</option>
            <option value="ajz">إخفاء العجز (اختبار)</option>
            <option value="sadr">إخفاء الصدر</option>
            <option value="all">إخفاء البيت كله</option>
          </select>
          <select className="input" aria-label="تصفية" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
            <option value="all">كل الأبيات</option>
            <option value="open">غير المحفوظ</option>
            <option value="done">المحفوظ</option>
            <option value="weak">يحتاج تثبيتًا</option>
          </select>
          <form className="row" style={{ flexWrap: 'nowrap', gap: 6 }} onSubmit={(e) => { e.preventDefault(); doJump(); }}>
            <input className="input num" style={{ width: 78 }} inputMode="numeric" placeholder="رقم" value={jump} onChange={(e) => setJump(e.target.value)} aria-label="الانتقال إلى بيت برقمه" />
            <button className="btn btn-sm" type="submit">انتقل</button>
          </form>
          {view === 'list' && <button className={'btn btn-sm ' + (selecting ? 'btn-soft' : '')} aria-pressed={selecting} onClick={() => { setSelecting(!selecting); setSel(new Set()); }}>{selecting ? 'إنهاء التحديد' : 'تحديد مجموعة'}</button>}
        </div>
      </div>

      {scope === 'wird' && !wird && <Empty icon={<IBook />} title="لا يوجد ورد مجدول">أنشئ خطة أو انتقل إلى الأبواب. <button className="btn btn-sm btn-soft" onClick={() => go('plan')}>الخطة</button></Empty>}
      {scope === 'search' && q && !results.length && <Empty icon={<ISearch />} title="لا نتائج">جرّب كلمة أخرى أو جزءًا من كلمة.</Empty>}
      {scope === 'search' && !q && <p className="muted small">اكتب كلمة للبحث في أبيات النظم والإحمرار والملحق. البحث يتجاهل التشكيل والهمزات.</p>}
      {scope === 'search' && q && results.length > 0 && <p className="small muted num" style={{ margin: '4px 0' }}>{results.length}{results.length >= 150 ? '+' : ''} نتيجة</p>}
      {items.length === 0 && baseItems.length > 0 && <Empty title="لا أبيات تطابق التصفية" />}

      {view === 'list' && items.length > 0 && (
        <>
          {scope === 'bab' && (bab.bab >= 0
            ? <h1 className="bab-h" key={bab.key}><span>{bab.title}</span></h1>
            : <h1 className="sec-h" key={bab.key}>{bab.secTitle}</h1>)}
          {scope === 'bab' && <p className="small muted num" style={{ textAlign: 'center', margin: '-4px 0 6px' }}>{bab.secTitle} · {doneInScope} من {baseItems.length} محفوظ</p>}
          {scope === 'wird' && <p className="small muted num" style={{ textAlign: 'center', margin: '8px 0' }}>ورد {wird && wird.date !== today ? fmtGreg(wird.date) : 'اليوم'} · {doneInScope} من {baseItems.length} محفوظ</p>}
          <div className="verses">
            {items.map((it) => (
              <div key={it.id} style={{ display: 'contents' }}>
                {scope === 'search' && <div className="small muted" style={{ marginTop: 6 }}>{BABS.find((b) => b.key === babKey(it))?.title ?? 'الملحق'}</div>}
                <VerseRow item={it} v={state.verses[it.id]} hide={hide} today={wirdSet.has(it.id) && scope !== 'wird'} selecting={selecting} selected={sel.has(it.id)}
                  target={target === it.id} noteCount={noteCount.get(it.id)} onToggleSelect={toggle} onQuick={quick} onOpen={setSheet} />
                {scope !== 'search' && SOURCE_NOTES.get(it.id)?.map((t, i) => <p key={i} className="src-note">ملاحظة: {t}{it.id === 'v178' && <> <button className="btn btn-sm btn-ghost" onClick={() => go('appendix')}>انظر الملحق</button></>}</p>)}
              </div>
            ))}
          </div>
          {scope === 'bab' && (
            <>
              {babNotes.map((n) => <div key={n.id} className="src-note" style={{ borderColor: 'var(--blue)', marginTop: 10 }}><b>ملاحظتي على الباب:</b> {n.text}</div>)}
              <div className="pager">
                <button className="btn btn-sm" disabled={babIdx === 0} onClick={() => goBab(babIdx - 1)}><IChevR /> السابق</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setBabNote(true)}><INote /> ملاحظة على الباب</button>
                <button className="btn btn-sm" disabled={babIdx === BABS.length - 1} onClick={() => goBab(babIdx + 1)}>التالي <IChevL /></button>
              </div>
            </>
          )}
        </>
      )}

      {view === 'focus' && fItem && (
        <div className="focus-stage"
          onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
          onTouchEnd={(e) => {
            const t = touch.current; touch.current = null;
            if (!t) return;
            const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx > 0 ? 1 : -1);
          }}>
          <div className={'focus-card ' + (dir > 0 ? 'slide-in' : 'slide-in-back') + (fItem.kind !== 'v' ? ' is-red' : '')} key={fItem.id}>
            <div className="focus-head">
              <div className="row"><VerseNum item={fItem} v={state.verses[fItem.id]} onClick={() => setSheet(fItem.id)} /><span>{BABS.find((b) => b.key === babKey(fItem))?.title}</span>{fItem.kind === 'r' && <span className="red-tag">إحمرار</span>}</div>
              <span className="num">{fIdx + 1} / {items.length}</span>
            </div>
            <VerseText item={fItem} hide={hide} resetKey={fItem.id + hide} />
            <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}><StatusPill v={state.verses[fItem.id]} /></div>
          </div>
          <div className="seg" role="group" aria-label="حالة البيت" style={{ alignSelf: 'center' }}>
            {([0, 1, 2, 3] as Status[]).map((s) => (
              <button key={s} type="button" aria-pressed={(state.verses[fItem.id]?.st ?? 0) === s} onClick={() => act((x) => setStatus(x, [fItem.id], s, today))}><span className="kbd">{s + 1}</span> {STATUS_LABEL[s]}</button>
            ))}
          </div>
          <div className="focus-nav">
            <button className="btn btn-lg" onClick={() => step(-1)} disabled={fIdx === 0 && (scope !== 'bab' || babIdx === 0)} aria-label="البيت السابق"><IChevR /> السابق</button>
            <div className="row">
              <button className="btn btn-ghost btn-sm" onClick={() => act((x) => setWeak(x, [fItem.id], !x.verses[fItem.id]?.weak, today))}>{state.verses[fItem.id]?.weak ? 'إزالة التثبيت' : 'يحتاج تثبيتًا'}</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setSheet(fItem.id)}><INote /> ملاحظة</button>
            </div>
            <button className="btn btn-primary btn-lg" onClick={() => { if (!isDone(state.verses[fItem.id])) act((x) => setStatus(x, [fItem.id], 2, today)); step(1); }} aria-label="حفظته، التالي">
              {isDone(state.verses[fItem.id]) ? 'التالي' : <><ICheck /> حفظته</>} <IChevL />
            </button>
          </div>
          <p className="hint" style={{ textAlign: 'center' }}>لوحة المفاتيح: ← التالي، → السابق، 1–4 للحالة، المسافة لإظهار المخفي. على الجوال: اسحب يمينًا للتالي.</p>
        </div>
      )}

      {selecting && sel.size > 0 && (
        <div className="selbar" role="toolbar" aria-label="إجراءات على المحدد">
          <b className="num">{sel.size} محدد</b>
          <button className="btn btn-sm" onClick={() => bulk((ids) => act((s) => setStatus(s, ids, 1, today)))}>جارٍ الحفظ</button>
          <button className="btn btn-sm btn-good" onClick={() => bulk((ids) => act((s) => setStatus(s, ids, 2, today)))}>محفوظ</button>
          <button className="btn btn-sm" onClick={() => bulk((ids) => act((s) => setStatus(s, ids, 3, today)))}>متقن</button>
          <button className="btn btn-sm" onClick={() => bulk((ids) => act((s) => recordReview(s, ids.filter((id) => isDone(s.verses[id])), today)))}>راجعت</button>
          <button className="btn btn-sm btn-danger" onClick={() => bulk((ids) => act((s) => setWeak(s, ids, true, today)))}>يحتاج تثبيتًا</button>
          <button className="btn btn-sm btn-ghost" onClick={() => bulk((ids) => act((s) => setStatus(s, ids, 0, today)))}>لم يبدأ</button>
          <button className="btn btn-sm btn-ghost" onClick={() => setSel(new Set(items.map((x) => x.id)))}>تحديد الكل</button>
          <button className="btn btn-ghost icon-btn" aria-label="إلغاء التحديد" onClick={() => setSel(new Set())}><IX /></button>
        </div>
      )}

      {sheet && <VerseSheet id={sheet} onClose={() => setSheet(null)} onFocus={(id) => { setFocusId(id); setView('focus'); }} />}
      {babNote && <BabNoteModal title={bab.title} onClose={() => setBabNote(false)} onSave={(t) => { update((s) => upsertNote(s, 'bab', bab.key, t, today)); setBabNote(false); }} />}
    </div>
  );
}

function BabNoteModal({ title, onClose, onSave }: { title: string; onClose: () => void; onSave: (t: string) => void }) {
  const [t, setT] = useState('');
  return (
    <Modal title={`ملاحظة على: ${title}`} onClose={onClose} foot={<><button className="btn btn-ghost" onClick={onClose}>إلغاء</button><button className="btn btn-primary" disabled={!t.trim()} onClick={() => onSave(t.trim())}>حفظ</button></>}>
      <textarea className="input" aria-label="نص الملاحظة" value={t} onChange={(e) => setT(e.target.value)} maxLength={5000} placeholder="فوائد الباب، أو صعوبات الحفظ فيه..." />
    </Modal>
  );
}
