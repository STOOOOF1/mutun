import { useState } from 'react';
import { babTitle, byId, itemLabel, sectionTitle } from '../lib/poem';
import { deleteNote, recordReview, setStatus, setWeak, upsertNote } from '../lib/state';
import { STATUS_LABEL, type Status } from '../lib/types';
import { fmtGreg } from '../lib/dates';
import { useApp } from '../store';
import { Modal } from './ui';
import { VerseText } from './Verse';
import { IEdit, IRepeat, ITrash } from './icons';
import { ReportButton } from './Report';

export function VerseSheet({ id, onClose, onFocus }: { id: string; onClose: () => void; onFocus?: (id: string) => void }) {
  const { state, today, act, update, toast } = useApp();
  const it = byId.get(id)!;
  const v = state.verses[id];
  const st = (v?.st ?? 0) as Status;
  const notes = state.notes.filter((n) => n.target.type === 'verse' && n.target.key === id);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);

  const saveNote = () => {
    const t = text.trim();
    if (!t) return;
    update((s) => upsertNote(s, 'verse', id, t, today, editing ?? undefined));
    setText(''); setEditing(null);
    toast('حُفظت الملاحظة');
  };

  return (
    <Modal title={`البيت ${itemLabel(id)}`} onClose={onClose} wide>
      <div className="stack">
        <div className="small muted">{sectionTitle(it)}{it.bab >= 0 ? ' · ' + babTitle(it) : ''}{it.kind === 'r' ? ' · من الإحمرار' : ''}</div>
        <div className={'sheet-verse' + (it.kind !== 'v' ? ' is-red' : '')}><VerseText item={it} /></div>

        <div className="field">
          <span className="label">حالة الحفظ</span>
          <div className="seg" role="group" aria-label="حالة الحفظ">
            {([0, 1, 2, 3] as Status[]).map((s) => (
              <button key={s} type="button" aria-pressed={st === s} onClick={() => act((x) => setStatus(x, [id], s, today))}>{STATUS_LABEL[s]}</button>
            ))}
          </div>
          {v?.at && <span className="hint">حُفظ في {fmtGreg(v.at)}{v.mAt ? ` · أُتقن في ${fmtGreg(v.mAt)}` : ''}</span>}
          {v?.pre && <span className="hint">محفوظ قبل الخطة</span>}
        </div>

        <div className="row">
          <button className={'btn btn-sm ' + (v?.weak ? 'btn-danger' : '')} aria-pressed={!!v?.weak} onClick={() => act((x) => setWeak(x, [id], !v?.weak, today))}>
            {v?.weak ? 'إزالة «يحتاج تثبيتًا»' : 'يحتاج تثبيتًا'}
          </button>
          {st >= 2 && <button className="btn btn-sm btn-soft" onClick={() => act((x) => recordReview(x, [id], today))}><IRepeat /> راجعتُه</button>}
          {onFocus && <button className="btn btn-sm" onClick={() => { onClose(); onFocus(id); }}>فتح في الحفظ المركّز</button>}
          {__APP_CHANNEL__ === 'beta' && <ReportButton verse={String(it.n || itemLabel(id))} />}
          <span className="small muted">المراجعات: {v?.rv ?? 0}{v?.lastRv ? ` · آخرها ${fmtGreg(v.lastRv)}` : ''}</span>
        </div>

        <hr className="sep" />
        <div className="field">
          <label className="label" htmlFor="vnote">ملاحظة على البيت</label>
          <textarea id="vnote" className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="معنى، أو صعوبة في الحفظ، أو ربط بمسألة..." maxLength={5000} />
          <div className="row">
            <button className="btn btn-sm btn-primary" onClick={saveNote} disabled={!text.trim()}>{editing ? 'حفظ التعديل' : 'إضافة الملاحظة'}</button>
            {editing && <button className="btn btn-sm btn-ghost" onClick={() => { setEditing(null); setText(''); }}>إلغاء</button>}
          </div>
        </div>
        {notes.map((n) => (
          <div key={n.id} className="panel-quiet row between" style={{ alignItems: 'flex-start', padding: 12 }}>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap', flex: '1 1 200px', minWidth: 0 }}>{n.text}</p>
            <div className="row">
              <button className="btn btn-ghost icon-btn" aria-label="تعديل" onClick={() => { setEditing(n.id); setText(n.text); }}><IEdit /></button>
              <button className="btn btn-ghost icon-btn" aria-label="حذف" onClick={() => update((s) => deleteNote(s, n.id))}><ITrash /></button>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
