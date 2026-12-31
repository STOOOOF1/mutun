import { useMemo, useState } from 'react';
import { addDays, fmtBoth, fromHijri, G_MONTHS_AR, H_MONTHS_AR, hijriMonthLength, hijriSupported, toHijri, WEEKDAYS_AR, weekday, type Day } from '../lib/dates';
import { dayState, exclusionReason, isDone, planDayOf } from '../lib/plan';
import { upsertNote } from '../lib/state';
import { useApp } from '../store';
import { IChevL, IChevR, INote } from '../components/icons';
import { Modal, Seg } from '../components/ui';
import { rangeLabel } from '../components/PlanEditor';
import { ExclusionApply } from '../components/ExclusionApply';
import type { Exclusions } from '../lib/types';

const STATE_TXT: Record<string, string> = { done: 'منجز', partial: 'منجز جزئيًا', late: 'متأخر', today: 'ورد اليوم', planned: 'مجدول', excluded: 'مستثنى', empty: 'لا ورد' };

function fmtShortG(d: Day) { return `${+d.slice(8)} ${G_MONTHS_AR[+d.slice(5, 7) - 1]}`; }
function fmtShortH(d: Day) { const h = toHijri(d); return h ? `${h.d} ${H_MONTHS_AR[h.m - 1]}` : ''; }

export function CalendarPage() {
  const { state, today, go, update, toast } = useApp();
  const hOK = hijriSupported();
  const [basis, setBasis] = useState<'h' | 'g'>(hOK ? state.settings.startCal : 'g');
  const [view, setView] = useState<'month' | 'week'>('month');
  const th = toHijri(today);
  const [gm, setGm] = useState(() => ({ y: +today.slice(0, 4), m: +today.slice(5, 7) }));
  const [hm, setHm] = useState(() => ({ y: th?.y ?? 1448, m: th?.m ?? 1 }));
  const [weekStart, setWeekStart] = useState<Day>(() => addDays(today, -weekday(today)));
  const [open, setOpen] = useState<Day | null>(null);
  const [exNext, setExNext] = useState<Exclusions | null>(null);
  const [noteText, setNoteText] = useState('');

  const grid = useMemo(() => {
    let first: Day, len: number;
    if (basis === 'h' && hOK) { first = fromHijri({ y: hm.y, m: hm.m, d: 1 })!; len = hijriMonthLength(hm.y, hm.m); }
    else { first = `${gm.y}-${String(gm.m).padStart(2, '0')}-01`; len = new Date(Date.UTC(gm.y, gm.m, 0)).getUTCDate(); }
    const lead = weekday(first);
    const cells: { d: Day; out: boolean }[] = [];
    for (let i = -lead; i < len; i++) cells.push({ d: addDays(first, i), out: i < 0 });
    while (cells.length % 7) cells.push({ d: addDays(first, cells.length - lead), out: true });
    return cells;
  }, [basis, gm, hm, hOK]);

  const title = basis === 'h' && hOK ? `${H_MONTHS_AR[hm.m - 1]} ${hm.y}هـ` : `${G_MONTHS_AR[gm.m - 1]} ${gm.y}م`;
  const sub = (() => { const a = grid.find((c) => !c.out)!.d, b = [...grid].reverse().find((c) => !c.out)!.d; return basis === 'h' ? `${fmtShortG(a)} – ${fmtShortG(b)}` : (hOK ? `${fmtShortH(a)} – ${fmtShortH(b)}` : ''); })();
  const move = (d: number) => {
    if (view === 'week') { setWeekStart(addDays(weekStart, 7 * d)); return; }
    if (basis === 'h') setHm(({ y, m }) => { const n = m + d; return n < 1 ? { y: y - 1, m: 12 } : n > 12 ? { y: y + 1, m: 1 } : { y, m: n }; });
    else setGm(({ y, m }) => { const n = m + d; return n < 1 ? { y: y - 1, m: 12 } : n > 12 ? { y: y + 1, m: 1 } : { y, m: n }; });
  };
  const goToday = () => { setGm({ y: +today.slice(0, 4), m: +today.slice(5, 7) }); if (th) setHm({ y: th.y, m: th.m }); setWeekStart(addDays(today, -weekday(today))); };

  const cell = (d: Day, out: boolean) => {
    const st = dayState(d, state.plan, state.verses, state.exclusions, today);
    const pd = planDayOf(state.plan, d);
    const h = toHijri(d);
    return (
      <button key={d} className={`cal-d s-${st}${out ? ' out' : ''}${d === today ? ' is-today' : ''}`} onClick={() => setOpen(d)} aria-label={`${fmtBoth(d)}، ${STATE_TXT[st]}`}>
        <span className="g">{basis === 'h' && h ? h.d : +d.slice(8)}</span>
        <span className="h">{basis === 'h' ? `${+d.slice(8)}/${+d.slice(5, 7)}` : h ? `${h.d} ${H_MONTHS_AR[h.m - 1].split(' ')[0]}` : ''}</span>
        {pd && <span className="w num">{rangeLabel(pd.ids)}</span>}
      </button>
    );
  };

  const pd = open ? planDayOf(state.plan, open) : undefined;
  const reason = open ? exclusionReason(open, state.exclusions) : null;
  const isDateEx = open ? state.exclusions.dates.includes(open) : false;
  const dayNotes = open ? state.notes.filter((n) => n.target.type === 'day' && n.target.key === open) : [];

  return (
    <div className="wrap enter">
      <div className="page-head">
        <div><div className="eyebrow">التقويم الهجري والميلادي</div><h1 className="page-title">التقويم</h1>
          {!hOK && <div className="err">متصفحك لا يدعم تقويم أم القرى؛ التواريخ الهجرية غير متاحة هنا.</div>}</div>
        <div className="row">
          <Seg label="العرض" value={view} onChange={setView} options={[{ v: 'month', t: 'شهري' }, { v: 'week', t: 'أسبوعي' }]} />
          {hOK && view === 'month' && <Seg label="أساس الشهر" value={basis} onChange={setBasis} options={[{ v: 'h', t: 'هجري' }, { v: 'g', t: 'ميلادي' }]} />}
        </div>
      </div>

      <section className="panel">
        <div className="row between" style={{ marginBottom: 10 }}>
          <button className="btn icon-btn" onClick={() => move(-1)} aria-label="السابق"><IChevR /></button>
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ fontFamily: 'var(--f-verse)', fontSize: '1.35rem', color: 'var(--navy)' }}>{view === 'week' ? `أسبوع ${fmtShortG(weekStart)} – ${fmtShortG(addDays(weekStart, 6))}` : title}</h2>
            <div className="small muted">{view === 'week' ? (hOK ? `${fmtShortH(weekStart)} – ${fmtShortH(addDays(weekStart, 6))}` : '') : sub}</div>
          </div>
          <button className="btn icon-btn" onClick={() => move(1)} aria-label="التالي"><IChevL /></button>
        </div>
        <div className="row" style={{ justifyContent: 'center', marginBottom: 10 }}><button className="btn btn-sm btn-ghost" onClick={goToday}>اليوم</button></div>

        {view === 'month' ? (
          <div className="cal" role="grid" aria-label={title}>
            {WEEKDAYS_AR.map((w) => <div key={w} className="cal-h" role="columnheader">{w}</div>)}
            {grid.map((c) => cell(c.d, c.out))}
          </div>
        ) : (
          <div className="week">
            {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((d) => {
              const st = dayState(d, state.plan, state.verses, state.exclusions, today);
              const p = planDayOf(state.plan, d);
              const done = p ? p.ids.filter((id) => isDone(state.verses[id])).length : 0;
              return (
                <button key={d} className="week-row" style={{ textAlign: 'start', cursor: 'pointer', boxShadow: d === today ? '0 0 0 2px var(--blue) inset' : undefined }} onClick={() => setOpen(d)}>
                  <div className="wr-d"><b>{WEEKDAYS_AR[weekday(d)]}</b><div className="small muted">{fmtShortG(d)} · {fmtShortH(d)}</div></div>
                  <div className="num">{p ? rangeLabel(p.ids) : exclusionReason(d, state.exclusions) ?? '—'}</div>
                  <span className={`pill ${st === 'done' ? 'pill-2' : st === 'late' ? 'pill-weak' : st === 'excluded' || st === 'empty' ? 'pill-0' : 'pill-1'}`}>{st === 'partial' ? `${done}/${p!.ids.length}` : STATE_TXT[st]}</span>
                </button>
              );
            })}
          </div>
        )}
        <div className="legend" style={{ marginTop: 14 }}>
          <span><i style={{ background: 'var(--mint)' }} />منجز</span>
          <span><i style={{ background: 'var(--ice)' }} />مجدول</span>
          <span><i style={{ background: 'var(--rose-bg)' }} />متأخر</span>
          <span><i style={{ background: 'repeating-linear-gradient(-45deg, var(--paper), var(--paper) 3px, var(--paper-2) 3px, var(--paper-2) 6px)' }} />مستثنى</span>
        </div>
      </section>

      {open && (
        <Modal title={fmtBoth(open)} onClose={() => { setOpen(null); setNoteText(''); }}>
          <div className="stack">
            <div className="row"><span className="pill pill-1">{STATE_TXT[dayState(open, state.plan, state.verses, state.exclusions, today)]}</span>{reason && <span className="pill pill-0">{reason}</span>}</div>
            {pd ? (
              <div className="panel-quiet">
                <div className="small muted">الورد</div>
                <div className="wird-range num" style={{ fontSize: '1.2rem' }}>{rangeLabel(pd.ids)}</div>
                <div className="small muted num">محفوظ {pd.ids.filter((id) => isDone(state.verses[id])).length} من {pd.ids.length}</div>
                <button className="btn btn-sm btn-soft" style={{ marginTop: 8 }} onClick={() => go(open === today ? 'wird' : 'read', pd.ids[0])}>فتح الأبيات</button>
              </div>
            ) : <p className="muted" style={{ margin: 0 }}>لا ورد في هذا اليوم.</p>}
            <div className="row">
              {open >= today && !isDateEx && <button className="btn btn-sm" onClick={() => setExNext({ ...state.exclusions, dates: [...state.exclusions.dates, open].sort() })}>استثناء هذا اليوم</button>}
              {isDateEx && <button className="btn btn-sm" onClick={() => setExNext({ ...state.exclusions, dates: state.exclusions.dates.filter((x) => x !== open) })}>إلغاء استثناء هذا اليوم</button>}
            </div>
            <hr className="sep" />
            <div className="field">
              <label className="label" htmlFor="daynote"><INote width={16} height={16} style={{ verticalAlign: '-3px' }} /> ملاحظة على ورد هذا اليوم</label>
              {dayNotes.map((n) => <p key={n.id} className="src-note" style={{ margin: 0 }}>{n.text}</p>)}
              <textarea id="daynote" className="input" value={noteText} onChange={(e) => setNoteText(e.target.value)} maxLength={5000} />
              <div><button className="btn btn-sm btn-primary" disabled={!noteText.trim()} onClick={() => { update((s) => upsertNote(s, 'day', open, noteText.trim(), today)); setNoteText(''); toast('حُفظت الملاحظة'); }}>حفظ الملاحظة</button></div>
            </div>
          </div>
        </Modal>
      )}
      {exNext && <ExclusionApply next={exNext} title="تعديل الأيام المستثناة" onClose={() => { setExNext(null); setOpen(null); }} />}
    </div>
  );
}
