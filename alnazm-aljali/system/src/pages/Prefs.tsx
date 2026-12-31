import { useState } from 'react';
import { buildExport, exportFileName, sanitizeState } from '../lib/backup';
import { fmtGreg, hijriSupported, WEEKDAYS_AR, type Day } from '../lib/dates';
import { clearAll, listInternalBackups, loadInternalBackup, saveInternalBackup } from '../lib/db';
import { byId } from '../lib/poem';
import { emptyState } from '../lib/state';
import { FONT_MAX, FONT_MIN, type AppState, type Exclusions, type Settings } from '../lib/types';
import { saveFile, useApp } from '../store';
import { IAlert, ICopy, IDown, IShield, ITrash } from '../components/icons';
import { Confirm, DateField, Modal, Seg } from '../components/ui';
import { ExclusionApply } from '../components/ExclusionApply';
import { VerseText } from '../components/Verse';
import { ImportButtons } from '../components/ImportFlow';
import { AccountSection } from '../components/Account';
import { APP_VERSION, BUILD_COMMIT, BUILD_DATE, CHANNEL_LABEL } from '../lib/build';

export function PrefsPage() {
  const { state, today, update, replace, toast, storage, go, auth } = useApp();
  const [exNext, setExNext] = useState<Exclusions | null>(null);
  const [newDate, setNewDate] = useState<Day>(today);
  const [rFrom, setRFrom] = useState<Day>(today);
  const [rTo, setRTo] = useState<Day>(today);
  const [rLabel, setRLabel] = useState('');
  const [name, setName] = useState(state.profile?.name ?? '');
  const [exportText, setExportText] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [restore, setRestore] = useState<AppState | null>(null);
  const ex = state.exclusions;
  const setS = (p: Partial<Settings>) => update((s) => ({ ...s, settings: { ...s.settings, ...p } }));

  const doExport = async () => {
    const text = buildExport(state, today);
    const r = await saveFile(exportFileName(state, today), text);
    if (r === 'saved' || r === 'fallback') {
      update((s) => ({ ...s, lastExportAt: new Date().toISOString() }));
      toast(r === 'saved' ? 'حُفظ ملف إنجازاتك.' : 'بدأ تنزيل ملف إنجازاتك.');
      if (r === 'fallback' && window.self !== window.top) setExportText(text);
    } else if (r === 'declined') toast('أُلغي الحفظ.');
    else setExportText(text);
  };

  return (
    <div className="wrap-narrow enter">
      <div className="page-head"><div><div className="eyebrow">تخصيص وبيانات</div><h1 className="page-title">الإعدادات</h1></div></div>
      <div className="stack">

        <AccountSection />

        <section className="panel stack" aria-labelledby="p-data">
          <h2 id="p-data" className="h2"><IShield /> إنجازاتي ونسختي الاحتياطية</h2>
          <div className="banner banner-info"><IAlert /><span>{auth === 'user' ? 'تقدمك متزامن مع حسابك على الخادم، ونسخة منه في هذا المتصفح للعمل دون إنترنت.' : 'بياناتك محفوظة في هذا الجهاز فقط، وقد تضيع بمسح بيانات الموقع أو تغيير الجهاز.'} على iPhone قد يحذف Safari بيانات المواقع غير المستخدمة لمدة، ويقلّ ذلك عند إضافة الموقع إلى الشاشة الرئيسية. صدّر نسخة احتياطية بانتظام.</span></div>
          <div className="row">
            <button className="btn btn-primary" onClick={doExport}><IDown /> تحميل إنجازاتي</button>
            <ImportButtons />
          </div>
          <div className="small muted">
            آخر تصدير: {state.lastExportAt ? fmtGreg(state.lastExportAt.slice(0, 10)) : 'لم يحدث بعد'} ·
            طريقة التخزين: {storage.mode === 'indexeddb' ? 'IndexedDB' : storage.mode === 'localstorage' ? 'localStorage (احتياطية)' : 'الذاكرة فقط — لن تبقى البيانات'} ·
            التخزين الدائم: {storage.persist === 'granted' ? 'مفعّل' : storage.persist === 'denied' ? 'لم يمنحه المتصفح' : storage.persist === 'pending' ? '...' : 'غير مدعوم'}
          </div>
        </section>

        <section className="panel stack" aria-labelledby="p-ver">
          <h2 id="p-ver" className="h2">عن هذا الإصدار</h2>
          <div className="small muted">الإصدار: <span className="num">{APP_VERSION}</span> · القناة: {CHANNEL_LABEL} · الالتزام: <span className="num" dir="ltr">{BUILD_COMMIT}</span> · تاريخ البناء: <span className="num">{BUILD_DATE}</span></div>
        </section>

        <section className="panel stack" aria-labelledby="p-disp">
          <h2 id="p-disp" className="h2">العرض</h2>
          <div className="grid2">
            <div className="field"><label className="label" htmlFor="fs">حجم خط الأبيات: <span className="num">{Math.round(state.settings.fontScale * 100)}٪</span></label><input id="fs" type="range" min={FONT_MIN} max={FONT_MAX} step={0.05} value={state.settings.fontScale} onChange={(e) => setS({ fontScale: +e.target.value })} /></div>
            <div className="field"><label className="label" htmlFor="lh">ارتفاع السطر: <span className="num">{state.settings.lineHeight.toFixed(1)}</span></label><input id="lh" type="range" min={1.4} max={3.2} step={0.1} value={state.settings.lineHeight} onChange={(e) => setS({ lineHeight: +e.target.value })} /></div>
            <div className="field"><label className="label" htmlFor="gp">المسافة بين الأبيات</label><input id="gp" type="range" min={0} max={3} step={0.125} value={state.settings.gap} onChange={(e) => setS({ gap: +e.target.value })} /></div>
            <div className="field"><span className="label">المظهر</span><Seg label="المظهر" value={state.settings.theme} onChange={(theme) => setS({ theme })} options={[{ v: 'auto', t: 'تلقائي' }, { v: 'light', t: 'نهاري' }, { v: 'dark', t: 'ليلي' }]} /></div>
          </div>
          <div className="field"><span className="label">ترتيب الشطرين</span>
            <Seg label="ترتيب الشطرين" value={state.settings.layout} onChange={(layout) => setS({ layout })} options={[{ v: 'auto', t: 'تلقائي' }, { v: 'side', t: 'متقابلان دائمًا' }, { v: 'stacked', t: 'متتاليان دائمًا' }]} />
            <span className="hint">«متقابلان دائمًا» يضع الصدر والعجز في سطر واحد حتى على الجوال، فيتسع للمزيد من الأبيات (يناسبه خط أصغر).</span>
          </div>
          <label className="check"><input type="checkbox" checked={state.settings.navPinned} onChange={(e) => setS({ navPinned: e.target.checked })} /> إظهار قائمة التبويبات مثبتة بجانب الصفحة على الشاشات الواسعة</label>
          <div className="field"><span className="label">التقويم المفضل للإدخال</span><Seg label="التقويم المفضل" value={state.settings.startCal} onChange={(startCal) => setS({ startCal })} options={[{ v: 'h', t: 'هجري' }, { v: 'g', t: 'ميلادي' }]} />{!hijriSupported() && <span className="err">المتصفح لا يدعم أم القرى.</span>}</div>
          <div className={'panel-quiet lay-' + state.settings.layout}>
            <VerseText item={byId.get('v011')!} />
          </div>
        </section>

        <section className="panel stack" aria-labelledby="p-prof">
          <h2 id="p-prof" className="h2">الاسم</h2>
          <div className="row">
            <input className="input" style={{ flex: '1 1 220px', width: 'auto' }} aria-label="الاسم" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            <button className="btn" disabled={!name.trim() || name.trim() === state.profile?.name} onClick={() => { update((s) => ({ ...s, profile: { ...(s.profile ?? { createdAt: new Date().toISOString() }), name: name.trim() } })); toast('حُفظ الاسم'); }}>حفظ</button>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="p-ex">
          <h2 id="p-ex" className="h2">الأيام المستثناة</h2>
          <div className="field">
            <span className="label">أيام الحفظ الأسبوعية (المضيئة تُحفظ فيها)</span>
            <div className="chips">
              {WEEKDAYS_AR.map((w, i) => (
                <button key={i} type="button" className="chip-toggle" aria-pressed={!ex.weekdays.includes(i)}
                  onClick={() => { const wd = ex.weekdays.includes(i) ? ex.weekdays.filter((x) => x !== i) : [...ex.weekdays, i].sort(); if (wd.length < 7) setExNext({ ...ex, weekdays: wd }); else toast('لا بد من يوم حفظ واحد على الأقل.', 'error'); }}>{w}</button>
              ))}
            </div>
          </div>
          <hr className="sep" />
          <div className="field">
            <span className="label">أيام مستثناة بتواريخها</span>
            {ex.dates.length === 0 && <span className="hint">لا يوجد.</span>}
            <div className="chips">{ex.dates.map((d) => <span key={d} className="pill pill-0" style={{ padding: '4px 10px' }}>{fmtGreg(d)} <button className="btn btn-ghost btn-sm" style={{ minHeight: 24, padding: '0 4px' }} aria-label={`إلغاء استثناء ${fmtGreg(d)}`} onClick={() => setExNext({ ...ex, dates: ex.dates.filter((x) => x !== d) })}>×</button></span>)}</div>
            <DateField id="ex-date" label="إضافة يوم" value={newDate} onChange={setNewDate} />
            <div><button className="btn btn-sm" disabled={ex.dates.includes(newDate)} onClick={() => setExNext({ ...ex, dates: [...ex.dates, newDate].sort() })}>استثناء هذا اليوم</button></div>
          </div>
          <hr className="sep" />
          <div className="field">
            <span className="label">الإجازات</span>
            {ex.ranges.length === 0 && <span className="hint">لا يوجد.</span>}
            {ex.ranges.map((r, i) => (
              <div key={i} className="row between panel-quiet" style={{ padding: 10 }}>
                <span>{r.label ? <b>{r.label}: </b> : null}{fmtGreg(r.from)} ← {fmtGreg(r.to)}</span>
                <button className="btn btn-sm btn-ghost" onClick={() => setExNext({ ...ex, ranges: ex.ranges.filter((_, j) => j !== i) })}><ITrash /> إلغاء</button>
              </div>
            ))}
            <div className="grid2">
              <DateField id="r-from" label="من" value={rFrom} onChange={(d) => { setRFrom(d); if (rTo < d) setRTo(d); }} />
              <DateField id="r-to" label="إلى" value={rTo} min={rFrom} onChange={setRTo} />
            </div>
            <div className="row">
              <input className="input" style={{ flex: '1 1 200px', width: 'auto' }} aria-label="اسم الإجازة (اختياري)" placeholder="اسم الإجازة (اختياري)" value={rLabel} onChange={(e) => setRLabel(e.target.value)} maxLength={60} />
              <button className="btn btn-sm" disabled={rTo < rFrom} onClick={() => setExNext({ ...ex, ranges: [...ex.ranges, rLabel.trim() ? { from: rFrom, to: rTo, label: rLabel.trim() } : { from: rFrom, to: rTo }] })}>إضافة الإجازة</button>
            </div>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="p-rev">
          <h2 id="p-rev" className="h2">اقتراح المراجعة</h2>
          <label className="check"><input type="checkbox" checked={state.settings.review.enabled} onChange={(e) => setS({ review: { ...state.settings.review, enabled: e.target.checked } })} /> اقتراح مراجعة يومية تلقائيًا</label>
          <div className="grid2">
            <div className="field"><label className="label" htmlFor="rd">مراجعة محفوظ آخر (أيام)</label><input id="rd" className="input num" type="number" min={1} max={60} value={state.settings.review.recentDays} onChange={(e) => setS({ review: { ...state.settings.review, recentDays: Math.max(1, Math.min(60, +e.target.value || 1)) } })} /></div>
            <div className="field"><label className="label" htmlFor="cd">ختم المحفوظ القديم كل (يومًا)</label><input id="cd" className="input num" type="number" min={3} max={365} value={state.settings.review.cycleDays} onChange={(e) => setS({ review: { ...state.settings.review, cycleDays: Math.max(3, Math.min(365, +e.target.value || 30)) } })} /></div>
          </div>
        </section>

        <section className="panel stack" aria-labelledby="p-danger">
          <h2 id="p-danger" className="h2">إدارة البيانات</h2>
          <div className="row">
            <button className="btn btn-sm" onClick={async () => {
              const keys = await listInternalBackups();
              if (!keys.length) { toast('لا توجد نسخة داخلية سابقة.'); return; }
              const raw = await loadInternalBackup(keys[0]);
              const s = raw ? sanitizeState(raw as Record<string, unknown>) : null;
              if (s) setRestore(s); else toast('تعذرت قراءة النسخة الداخلية.', 'error');
            }}>استعادة النسخة السابقة لآخر استيراد</button>
            <button className="btn btn-sm btn-danger" onClick={() => setConfirmReset(true)}><ITrash /> حذف كل بياناتي من هذا المتصفح</button>
          </div>
        </section>
      </div>

      {exNext && <ExclusionApply next={exNext} title="تعديل الأيام المستثناة" onClose={() => setExNext(null)} />}

      {exportText !== null && (
        <Modal title="نص ملف الإنجازات" onClose={() => setExportText(null)} wide foot={<>
          <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(exportText); toast('نُسخ النص'); update((s) => ({ ...s, lastExportAt: new Date().toISOString() })); } catch { const t = document.getElementById('exp-text') as HTMLTextAreaElement | null; t?.select(); toast('حدّد النص وانسخه يدويًا'); } }}><ICopy /> نسخ النص</button>
          <button className="btn btn-primary" onClick={() => setExportText(null)}>تم</button>
        </>}>
          <p className="small muted" style={{ marginTop: 0 }}>إن لم يبدأ التنزيل في هذه البيئة، انسخ النص واحفظه في ملف بامتداد ‎.md‎، ويمكن استيراده لاحقًا بالرفع أو باللصق.</p>
          <textarea id="exp-text" className="input num" readOnly value={exportText} style={{ minHeight: 280, fontSize: '.8rem' }} />
        </Modal>
      )}
      {restore && (
        <Confirm title="استعادة النسخة الداخلية؟" danger confirmLabel="استعادة"
          body={<>ستُستبدل البيانات الحالية بالنسخة المحفوظة تلقائيًا قبل آخر استيراد أو حذف (الاسم: <b>{restore.profile?.name ?? '—'}</b>، المحفوظ: <b className="num">{Object.values(restore.verses).filter((v) => v.st >= 2).length}</b>).</>}
          onConfirm={async () => { await saveInternalBackup(state); replace(restore); toast('استُعيدت النسخة.'); }} onClose={() => setRestore(null)} />
      )}
      {confirmReset && (
        <Confirm title="حذف كل البيانات" danger confirmLabel="حذف نهائي"
          body="سيُحذف الاسم والخطة وكل الحفظ والملاحظات من هذا المتصفح. صدّر نسخة احتياطية أولًا إن أردت الاحتفاظ بها."
          onConfirm={async () => { await saveInternalBackup(state); await clearAll(); replace(emptyState()); go('home'); }} onClose={() => setConfirmReset(false)} />
      )}
    </div>
  );
}
