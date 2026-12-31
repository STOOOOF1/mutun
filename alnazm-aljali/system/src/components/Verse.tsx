import { memo, useEffect, useState } from 'react';
import { boldSegments, type PoemItem } from '../lib/poem';
import { STATUS_LABEL, type Status, type VerseState } from '../lib/types';
import { ICheck } from './icons';

export type HideMode = 'none' | 'ajz' | 'sadr' | 'all';

export function Hemistich({ text }: { text: string }) {
  return <>{boldSegments(text).map((p, i) => (p.b ? <span key={i} className="asl">{p.t}</span> : <span key={i}>{p.t}</span>))}</>;
}

function Part({ cls, text, hidden, resetKey }: { cls: string; text: string; hidden: boolean; resetKey: string }) {
  const [rev, setRev] = useState(false);
  useEffect(() => setRev(false), [resetKey, hidden]);
  if (!hidden) return <span className={'hemi ' + cls}><Hemistich text={text} /></span>;
  return (
    <span
      className={'hemi hidden-part ' + cls + (rev ? ' revealed' : '')} role="button" tabIndex={0} aria-pressed={rev}
      aria-label={rev ? 'إخفاء الشطر' : 'إظهار الشطر'}
      onClick={(e) => { e.stopPropagation(); setRev((r) => !r); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setRev((r) => !r); } }}
    >
      <span className="txt"><Hemistich text={text} /></span>
      <span className="veil" aria-hidden="true">اضغط للإظهار</span>
    </span>
  );
}

export function VerseText({ item, hide = 'none', resetKey }: { item: PoemItem; hide?: HideMode; resetKey?: string }) {
  const rk = resetKey ?? item.id;
  return (
    <div className="vtext" lang="ar">
      <Part cls="sadr" text={item.sadr} hidden={hide === 'sadr' || hide === 'all'} resetKey={rk} />
      <span className="vsep" aria-hidden="true">۞</span>
      <Part cls="ajz" text={item.ajz} hidden={hide === 'ajz' || hide === 'all'} resetKey={rk} />
    </div>
  );
}

export function numLabel(item: PoemItem): string {
  return item.kind === 'v' ? String(item.n) : item.kind === 'r' ? `إ${item.n}` : item.extra ? '+' : `ج${item.n}`;
}

/** رقم البيت: لونه يدل على حالته (أخضر محفوظ، إطار ذهبي متقن، أزرق جارٍ)، والنقطة الوردية «يحتاج تثبيتًا» */
export function VerseNum({ item, v, onClick, notes }: { item: PoemItem; v?: VerseState; onClick?: () => void; notes?: number }) {
  const st = (v?.st ?? 0) as Status;
  return (
    <button type="button" className={`vn st-${st}${item.kind !== 'v' ? ' red' : ''}`} onClick={onClick}
      aria-label={`البيت ${numLabel(item)}، ${STATUS_LABEL[st]}${v?.weak ? '، يحتاج تثبيتًا' : ''} — خيارات`} title={STATUS_LABEL[st]}>
      {numLabel(item)}
      {v?.weak && <i className="weak" />}
      {!!notes && <i className="note" />}
    </button>
  );
}

export function StatusPill({ v }: { v?: VerseState }) {
  const st = v?.st ?? 0;
  return (
    <>
      <span className={`pill pill-${st}`}><span className="dot" />{STATUS_LABEL[st]}</span>
      {v?.weak && <span className="pill pill-weak">يحتاج تثبيتًا</span>}
    </>
  );
}

interface Props {
  item: PoemItem;
  v?: VerseState;
  hide: HideMode;
  today?: boolean;
  selected?: boolean;
  selecting?: boolean;
  target?: boolean;
  noteCount?: number;
  onToggleSelect?: (id: string) => void;
  onQuick?: (id: string) => void;
  onOpen?: (id: string) => void;
}

/** صف بيت كثيف: الرقم، ثم الشطران، ثم زر «حفظته» */
export const VerseRow = memo(function VerseRow({ item, v, hide, today, selected, selecting, target, noteCount, onToggleSelect, onQuick, onOpen }: Props) {
  const st = v?.st ?? 0;
  const cls = ['vr', today && 'is-today', item.kind !== 'v' && 'is-red', selected && 'is-selected', target && 'is-target'].filter(Boolean).join(' ');
  return (
    <article className={cls} id={'verse-' + item.id} data-id={item.id} onClick={selecting ? () => onToggleSelect?.(item.id) : undefined}>
      <VerseNum item={item} v={v} notes={noteCount} onClick={() => (selecting ? onToggleSelect?.(item.id) : onOpen?.(item.id))} />
      <VerseText item={item} hide={hide} />
      {selecting
        ? <input type="checkbox" checked={!!selected} readOnly aria-label={`تحديد البيت ${numLabel(item)}`} style={{ width: 20, height: 20, accentColor: 'var(--blue)', alignSelf: 'center' }} />
        : st < 2
          ? <button type="button" className="vq st-btn s2" onClick={(e) => { e.stopPropagation(); onQuick?.(item.id); }} aria-label={`اعتماد البيت ${numLabel(item)} محفوظًا`} title="حفظته"><ICheck /></button>
          : <button type="button" className="vq done" onClick={(e) => { e.stopPropagation(); onOpen?.(item.id); }} aria-label={`البيت ${numLabel(item)} محفوظ — خيارات`} title={STATUS_LABEL[st as Status]}><ICheck /></button>}
    </article>
  );
});
