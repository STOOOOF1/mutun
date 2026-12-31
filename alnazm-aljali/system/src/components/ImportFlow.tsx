import { useRef, useState, type ReactNode } from 'react';
import { parseImport, type ImportPreview } from '../lib/backup';
import { fmtGreg } from '../lib/dates';
import { saveInternalBackup } from '../lib/db';
import { logEvent } from '../lib/state';
import { useApp } from '../store';
import { IAlert, IUp } from './icons';
import { Confirm, Modal } from './ui';

/** استيراد ملف الإنجازات: رفع ملف أو لصق نص ← تحقق ← ملخص ← تأكيد الاستبدال ← استعادة */
export function ImportFlow({ children }: { children?: (open: { file: () => void; paste: () => void }) => ReactNode }) {
  const { state, today, replace, toast, go } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [imp, setImp] = useState<ImportPreview | null>(null);
  const [paste, setPaste] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const hasData = !!state.profile;

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) setImp({ ok: false, errors: ['حجم الملف أكبر من المعقول لملف إنجاز.'], warnings: [] });
    else setImp(parseImport(await f.text()));
    if (fileRef.current) fileRef.current.value = '';
  };

  const doImport = async () => {
    if (!imp?.state) return;
    if (hasData) await saveInternalBackup(state);
    const s = logEvent(imp.state, 'import', today, { from: imp.info?.exportedAt });
    replace(s);
    setImp(null); setConfirm(false);
    toast('استُعيدت إنجازاتك كاملة.');
    go('read', s.last?.id ?? null);
  };

  return (
    <>
      {children?.({ file: () => fileRef.current?.click(), paste: () => setPaste('') })}
      <input ref={fileRef} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={(e) => onFile(e.target.files?.[0])} aria-label="ملف الإنجازات" data-testid="import-file" />

      {paste !== null && (
        <Modal title="استيراد بلصق النص" onClose={() => setPaste(null)} wide foot={<><button className="btn btn-ghost" onClick={() => setPaste(null)}>إلغاء</button><button className="btn btn-primary" disabled={!paste.trim()} onClick={() => { setImp(parseImport(paste)); setPaste(null); }}>تحقق</button></>}>
          <textarea className="input" aria-label="نص ملف الإنجازات" value={paste} onChange={(e) => setPaste(e.target.value)} style={{ minHeight: 240 }} placeholder="الصق محتوى ملف الإنجازات كاملًا هنا" />
        </Modal>
      )}

      {imp && !confirm && (
        <Modal title={imp.ok ? 'ملخص ما سيُستعاد' : 'تعذر الاستيراد'} onClose={() => setImp(null)} foot={<>
          <button className="btn btn-ghost" onClick={() => setImp(null)}>إلغاء</button>
          {imp.ok && <button className="btn btn-good" onClick={() => (hasData ? setConfirm(true) : doImport())}>استعادة</button>}
        </>}>
          <div className="stack">
            {imp.errors.map((e, i) => <div key={i} className="banner banner-warn"><IAlert /><span>{e}</span></div>)}
            {imp.warnings.map((e, i) => <div key={i} className="banner banner-info"><IAlert /><span>{e}</span></div>)}
            {imp.ok && imp.info && (
              <div className="grid3">
                <div><div className="small muted">الاسم</div><b>{imp.info.name}</b></div>
                <div><div className="small muted">المحفوظ</div><b className="num">{imp.info.memorized}</b></div>
                <div><div className="small muted">المتقن</div><b className="num">{imp.info.mastered}</b></div>
                <div><div className="small muted">الملاحظات</div><b className="num">{imp.info.notes}</b></div>
                <div><div className="small muted">السجلات</div><b className="num">{imp.info.events}</b></div>
                <div><div className="small muted">تاريخ التصدير</div><b>{imp.info.exportedAt ? fmtGreg(imp.info.exportedAt.slice(0, 10)) : '—'}</b></div>
              </div>
            )}
          </div>
        </Modal>
      )}
      {imp?.ok && confirm && (
        <Confirm title="استبدال البيانات الحالية؟" danger confirmLabel="استبدال واستعادة"
          body={<>توجد بيانات حالية لـ <b>{state.profile?.name}</b>. ستُستبدل ببيانات الملف، وتُحفظ نسخة داخلية من الحالية تحسّبًا (يمكن استعادتها من «إدارة البيانات»).</>}
          onConfirm={doImport} onClose={() => setConfirm(false)} />
      )}
    </>
  );
}

export function ImportButtons() {
  return (
    <ImportFlow>{({ file, paste }) => (<>
      <button className="btn" onClick={file}><IUp /> استيراد إنجازاتي</button>
      <button className="btn btn-ghost btn-sm" onClick={paste}>استيراد بلصق النص</button>
    </>)}</ImportFlow>
  );
}
