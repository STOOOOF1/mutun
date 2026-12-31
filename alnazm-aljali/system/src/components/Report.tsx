import { useMemo, useState } from 'react';
import { APP_CHANNEL, APP_VERSION, BUILD_COMMIT } from '../lib/build';
import { useApp } from '../store';
import { Modal } from './ui';

const KINDS = ['خطأ في النص', 'خلل', 'اقتراح'] as const;

/** زر «أبلغ عن ملاحظة» — يظهر في النسخة التجريبية فقط، ويفتح بلاغ GitHub معبأً مسبقًا دون أي رمز وصول. */
function ReportButtonImpl({ verse, className }: { verse?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className ?? 'btn btn-sm'} onClick={() => setOpen(true)}>أبلغ عن ملاحظة</button>
      {open && <ReportDialog verse={verse} onClose={() => setOpen(false)} />}
    </>
  );
}

function browserKind(): string {
  const u = navigator.userAgent;
  const b = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /SamsungBrowser/.test(u) ? 'Samsung Internet'
    : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'غير معروف';
  const os = /iPhone|iPad/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows'
    : /Mac OS/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : 'غير معروف';
  return `${b} على ${os}`;
}

function ReportDialog({ verse, onClose }: { verse?: string; onClose: () => void }) {
  const { route, toast } = useApp();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('خلل');
  const [desc, setDesc] = useState('');
  const [verseNo, setVerseNo] = useState(verse ?? '');

  const body = useMemo(() => [
    `نوع الملاحظة: ${kind}`,
    verseNo.trim() ? `رقم البيت: ${verseNo.trim()}` : null,
    '',
    desc.trim() || '(اكتب الوصف هنا)',
    '',
    '---',
    `الصفحة: ${route}`,
    `الإصدار: ${APP_VERSION} (${APP_CHANNEL}) · الالتزام: ${BUILD_COMMIT}`,
    `المتصفح: ${browserKind()}`,
    `مقاس الشاشة: ${window.innerWidth}×${window.innerHeight}`,
  ].filter((x) => x !== null).join('\n'), [kind, desc, verseNo, route]);

  const title = `[تجريبي] ${kind}${verseNo.trim() ? ' — البيت ' + verseNo.trim() : ''}`;
  const issueUrl = 'https://github.com/STOOOOF1/mutun/issues/new?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);

  const copy = async () => {
    try { await navigator.clipboard.writeText(title + '\n\n' + body); toast('نُسخ البلاغ، الصقه حيث تشاء'); }
    catch { toast('تعذّر النسخ التلقائي، حدّد النص وانسخه يدويًا'); }
  };

  return (
    <Modal title="أبلغ عن ملاحظة" onClose={onClose} wide>
      <div className="stack">
        <p className="small muted">هذا بلاغ عن النسخة التجريبية. لن يُرسل اسمك ولا محفوظك ولا ملاحظاتك الخاصة، والنص الذي سيُرسل معروض لك كاملًا أسفل قبل أي إرسال.</p>
        <div className="field">
          <span className="label">نوع الملاحظة</span>
          <div className="seg" role="group" aria-label="نوع الملاحظة">
            {KINDS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{k}</button>)}
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="rep-verse">رقم البيت (إن وُجد)</label>
          <input id="rep-verse" className="input" value={verseNo} onChange={(e) => setVerseNo(e.target.value)} maxLength={20} placeholder="مثال: ٤٦" />
        </div>
        <div className="field">
          <label className="label" htmlFor="rep-desc">الوصف</label>
          <textarea id="rep-desc" className="input" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={3000} placeholder="ماذا لاحظت؟ وماذا كنت تتوقع؟" />
        </div>
        <div className="field">
          <span className="label">نص البلاغ كما سيُرسل</span>
          <pre className="panel-quiet" style={{ whiteSpace: 'pre-wrap', padding: 12, margin: 0, fontFamily: 'inherit', fontSize: '.9rem' }}>{title + '\n\n' + body}</pre>
        </div>
        <div className="row">
          <a className="btn btn-primary" href={issueUrl} target="_blank" rel="noopener noreferrer">فتح بلاغ في GitHub</a>
          <button type="button" className="btn" onClick={copy}>نسخ البلاغ</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button>
        </div>
        <p className="small muted">فتح البلاغ يحتاج حساب GitHub. إن لم يكن لديك حساب فانسخ البلاغ وأرسله للإدارة بأي وسيلة.</p>
      </div>
    </Modal>
  );
}

// في النسخة الثابتة يُستبعد زر البلاغ ونافذته من الحزمة أصلًا وقت البناء
export const ReportButton = __APP_CHANNEL__ === 'beta' ? ReportButtonImpl : (_: { verse?: string; className?: string }) => null;
