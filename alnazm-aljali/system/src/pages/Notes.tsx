import { useState } from 'react';
import { noteTargetLabel } from '../lib/backup';
import { fmtGreg } from '../lib/dates';
import { deleteNote, upsertNote } from '../lib/state';
import type { NoteTargetType } from '../lib/types';
import { useApp } from '../store';
import { IEdit, INote, ITrash } from '../components/icons';
import { Confirm, Empty, Modal } from '../components/ui';

export function NotesPage() {
  const { state, today, update, go, toast } = useApp();
  const [filter, setFilter] = useState<'all' | NoteTargetType>('all');
  const [edit, setEdit] = useState<{ id?: string; text: string } | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const notes = [...state.notes].filter((n) => filter === 'all' || n.target.type === filter).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  return (
    <div className="wrap-narrow enter">
      <div className="page-head">
        <div><div className="eyebrow">فوائد وصعوبات</div><h1 className="page-title">ملاحظاتي</h1></div>
        <button className="btn btn-primary" onClick={() => setEdit({ text: '' })}>ملاحظة عامة</button>
      </div>
      <div className="chips" style={{ marginBottom: 16 }}>
        {([['all', 'الكل'], ['verse', 'على الأبيات'], ['bab', 'على الأبواب'], ['day', 'على الأوراد'], ['general', 'عامة']] as const).map(([v, t]) => (
          <button key={v} className="chip-toggle" aria-pressed={filter === v} onClick={() => setFilter(v)}>{t}</button>
        ))}
      </div>
      {!notes.length && <Empty icon={<INote />} title="لا ملاحظات">أضف ملاحظة بالضغط على رقم أي بيت، أو من أسفل الباب، أو من يوم في التقويم.</Empty>}
      <div className="stack">
        {notes.map((n) => (
          <article key={n.id} className="panel">
            <div className="row between">
              <button className="btn btn-sm btn-ghost" style={{ paddingInline: 0, color: 'var(--navy)', fontWeight: 700 }} onClick={() => n.target.type === 'verse' ? go('read', n.target.key) : n.target.type === 'day' ? go('calendar') : undefined}>{noteTargetLabel(n)}</button>
              <span className="small muted">{fmtGreg(n.updatedAt.slice(0, 10))}</span>
            </div>
            <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 10px' }}>{n.text}</p>
            <div className="row">
              <button className="btn btn-sm btn-ghost" onClick={() => setEdit({ id: n.id, text: n.text })}><IEdit /> تعديل</button>
              <button className="btn btn-sm btn-ghost" onClick={() => setDel(n.id)}><ITrash /> حذف</button>
            </div>
          </article>
        ))}
      </div>
      {edit && (
        <Modal title={edit.id ? 'تعديل الملاحظة' : 'ملاحظة عامة'} onClose={() => setEdit(null)} foot={<><button className="btn btn-ghost" onClick={() => setEdit(null)}>إلغاء</button>
          <button className="btn btn-primary" disabled={!edit.text.trim()} onClick={() => { const e = edit; update((s) => upsertNote(s, 'general', 'general', e.text.trim(), today, e.id)); setEdit(null); toast('حُفظت الملاحظة'); }}>حفظ</button></>}>
          <textarea className="input" aria-label="نص الملاحظة" value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} maxLength={5000} />
        </Modal>
      )}
      {del && <Confirm title="حذف الملاحظة" body="لا يمكن التراجع عن الحذف." confirmLabel="حذف" danger onConfirm={() => update((s) => deleteNote(s, del))} onClose={() => setDel(null)} />}
    </div>
  );
}
