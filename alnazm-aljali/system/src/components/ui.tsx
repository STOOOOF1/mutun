import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { H_MONTHS_AR, fmtGreg, fmtHijri, fromHijri, hijriMonthLength, hijriSupported, isDay, toHijri, WEEKDAYS_AR, weekday, type Day } from '../lib/dates';
import { FONT_MAX, FONT_MIN } from '../lib/types';
import { IX, Rosette } from './icons';
import { useApp } from '../store';

export function Modal({ title, onClose, children, foot, wide }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])');
    (first ?? el)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && el) {
        const f = [...el.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const ov = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ov; prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={'modal' + (wide ? ' modal-wide' : '')} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}>
        <div className="modal-head">
          <h2 id={id}>{title}</h2>
          <button className="btn btn-ghost icon-btn" onClick={onClose} aria-label="إغلاق" data-close><IX /></button>
        </div>
        {children}
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>
  );
}

export function Confirm({ title, body, confirmLabel, danger, onConfirm, onClose }: { title: string; body: ReactNode; confirmLabel: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose} foot={<>
      <button className="btn btn-ghost" onClick={onClose}>إلغاء</button>
      <button className={'btn ' + (danger ? 'btn-danger' : 'btn-primary')} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>
    </>}>
      <div className="prose">{body}</div>
    </Modal>
  );
}

export function Ring({ value, total, mastered, label, size = 168 }: { value: number; total: number; mastered?: number; label?: string; size?: number }) {
  const r = 70, c = 2 * Math.PI * r;
  const pct = total ? value / total : 0;
  const pctM = total && mastered ? mastered / total : 0;
  const [shown, setShown] = useState(0);
  const [shownM, setShownM] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => { setShown(pct); setShownM(pctM); }); return () => cancelAnimationFrame(t); }, [pct, pctM]);
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${label ?? 'الإنجاز'}: ${Math.round(pct * 1000) / 10}٪`}>
      <svg viewBox="0 0 160 160">
        <circle className="track" cx="80" cy="80" r={r} fill="none" strokeWidth="10" />
        <circle className="bar" cx="80" cy="80" r={r} fill="none" strokeWidth="10" strokeDasharray={c} strokeDashoffset={c * (1 - shown)} strokeLinecap="round" />
        {pctM > 0 && <circle cx="80" cy="80" r={r - 9} fill="none" strokeWidth="3" stroke="var(--gilt)" strokeDasharray={2 * Math.PI * (r - 9)} strokeDashoffset={2 * Math.PI * (r - 9) * (1 - shownM)} strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.2,.7,.2,1)' }} />}
      </svg>
      <div className="ring-label"><div><b>{(pct * 100).toFixed(pct > 0 && pct < 0.1 ? 1 : 0)}٪</b><span>{label ?? 'من المنظومة'}</span></div></div>
    </div>
  );
}

export function Progress({ value, total, thin, label }: { value: number; total: number; thin?: boolean; label?: string }) {
  const p = total ? Math.min(100, (value / total) * 100) : 0;
  return <div className={'progress' + (thin ? ' thin' : '')} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={value} aria-label={label}><i style={{ width: `${p}%` }} /></div>;
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; t: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}>{o.t}</button>)}
    </div>
  );
}

/** أزرار تكبير خط الأبيات وتصغيره */
export function FontControl() {
  const { state, zoom } = useApp();
  const fs = state.settings.fontScale;
  return (
    <div className="fontctl" role="group" aria-label="حجم خط الأبيات">
      <button type="button" className="sm" onClick={() => zoom(-0.1)} disabled={fs <= FONT_MIN + 0.001} aria-label="تصغير الخط" title="تصغير الخط">أ−</button>
      <output aria-live="polite" title="إعادة الحجم الافتراضي" onClick={() => zoom('reset')}>{Math.round(fs * 100)}٪</output>
      <button type="button" className="big" onClick={() => zoom(0.1)} disabled={fs >= FONT_MAX - 0.001} aria-label="تكبير الخط" title="تكبير الخط">أ+</button>
    </div>
  );
}

/** حقل تاريخ مزدوج: إدخال بالميلادي أو بالهجري (أم القرى)، مع عرض المقابل */
export function DateField({ id, label, value, onChange, min, hint }: { id: string; label: string; value: Day; onChange: (d: Day) => void; min?: Day; hint?: string }) {
  const { state } = useApp();
  const hOK = hijriSupported();
  const [cal, setCal] = useState<'g' | 'h'>(hOK ? state.settings.startCal : 'g');
  const h = toHijri(value) ?? { y: 1448, m: 1, d: 1 };
  const [err, setErr] = useState('');
  const setH = (y: number, m: number, d: number) => {
    const len = hijriMonthLength(y, m);
    const g = fromHijri({ y, m, d: Math.min(d, len) });
    if (!g) { setErr('تاريخ هجري غير صالح.'); return; }
    setErr('');
    onChange(g);
  };
  const years = [h.y - 2, h.y - 1, h.y, h.y + 1, h.y + 2, h.y + 3];
  const len = hOK ? hijriMonthLength(h.y, h.m) : 30;
  return (
    <div className="field">
      <div className="row between">
        <label className="label" htmlFor={cal === 'g' ? id : id + '-hd'}>{label}</label>
        {hOK && <Seg label="نوع التقويم" value={cal} onChange={setCal} options={[{ v: 'h', t: 'هجري' }, { v: 'g', t: 'ميلادي' }]} />}
      </div>
      {cal === 'g' || !hOK ? (
        <input id={id} className="input" type="date" value={value} min={min} onChange={(e) => { if (isDay(e.target.value)) onChange(e.target.value); }} />
      ) : (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <select id={id + '-hd'} aria-label="اليوم الهجري" className="input" value={h.d} onChange={(e) => setH(h.y, h.m, +e.target.value)}>
            {Array.from({ length: len }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
          <select aria-label="الشهر الهجري" className="input" value={h.m} onChange={(e) => setH(h.y, +e.target.value, h.d)} style={{ flex: 2 }}>
            {H_MONTHS_AR.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
          </select>
          <select aria-label="السنة الهجرية" className="input" value={h.y} onChange={(e) => setH(+e.target.value, h.m, h.d)}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      )}
      <span className="hint">{WEEKDAYS_AR[weekday(value)]} — {hOK ? fmtHijri(value) + ' — ' : ''}{fmtGreg(value)}{hint ? ' · ' + hint : ''}</span>
      {min && value < min && <span className="err">التاريخ قبل {fmtGreg(min)}.</span>}
      {err && <span className="err">{err}</span>}
    </div>
  );
}

export function Toasts() {
  const { toasts, undoToast, dismissToast } = useApp();
  return (
    <div className="toasts" aria-live="polite" role="status">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span>{t.msg}</span>
          {t.undo && <button onClick={() => undoToast(t)}>تراجع</button>}
          <button aria-label="إخفاء" onClick={() => dismissToast(t.id)}>×</button>
        </div>
      ))}
    </div>
  );
}

export function Celebration() {
  const { celebrating } = useApp();
  if (!celebrating) return null;
  return (
    <div className="celebrate" aria-live="assertive">
      <div className="burst"><div className="glow" /><Rosette /><div className="msg">{celebrating}</div></div>
    </div>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return <div className="empty">{icon}<p style={{ fontWeight: 700, color: 'var(--ink-2)', margin: '8px 0 4px' }}>{title}</p>{children}</div>;
}
