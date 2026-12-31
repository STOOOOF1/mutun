import { useState } from 'react';
import { apiForgot } from '../lib/auth';
import { useApp } from '../store';

const PRIVACY = 'بحسابك تُحفظ على خادم المنصة بيانات التسجيل (الاسم واسم المستخدم والجوال والبريد إن أدخلته) وتقدمك وملاحظاتك وخطتك لتزامن أجهزتك، ولا يراها طالب آخر. كزائر لا تغادر بياناتك هذا الجهاز أبدًا.';

export function AccountForms({ onDone }: { onDone?: () => void }) {
  const { login, register } = useApp();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [f, setF] = useState({ username: '', fullName: '', phone: '', email: '', password: '', identifier: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      if (tab === 'login') await login(f.identifier, f.password);
      else await register({ username: f.username, fullName: f.fullName, phone: f.phone, email: f.email || undefined, password: f.password });
      onDone?.();
    } catch (e) { setErr(e instanceof Error ? e.message : 'حدث خطأ.'); }
    setBusy(false);
  };
  const forgot = async () => {
    try { const d = await apiForgot(); if (d.whatsapp) window.open(d.whatsapp, '_blank'); else setErr('تواصل مع الإدارة لاستعادة كلمة السر.'); }
    catch { setErr('تعذر الاتصال، حاول لاحقًا.'); }
  };
  return (
    <div className="stack">
      <div className="seg" role="group" aria-label="الدخول أو إنشاء حساب">
        <button type="button" aria-pressed={tab === 'login'} onClick={() => setTab('login')}>تسجيل الدخول</button>
        <button type="button" aria-pressed={tab === 'register'} onClick={() => setTab('register')}>إنشاء حساب</button>
      </div>
      {tab === 'register' && (<>
        <div className="field"><label className="label" htmlFor="ac-name">الاسم الكامل</label>
          <input id="ac-name" className="input" value={f.fullName} onChange={set('fullName')} autoComplete="name" maxLength={80} /></div>
        <div className="field"><label className="label" htmlFor="ac-user">اسم المستخدم</label>
          <input id="ac-user" className="input" dir="ltr" value={f.username} onChange={set('username')} autoComplete="username" maxLength={32} placeholder="ahmad_1" /></div>
        <div className="field"><label className="label" htmlFor="ac-phone">رقم الجوال</label>
          <input id="ac-phone" className="input num" dir="ltr" inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="05xxxxxxxx" /></div>
        <div className="field"><label className="label" htmlFor="ac-email">البريد (اختياري)</label>
          <input id="ac-email" className="input" dir="ltr" type="email" value={f.email} onChange={set('email')} autoComplete="email" /></div>
      </>)}
      {tab === 'login' && (
        <div className="field"><label className="label" htmlFor="ac-id">اسم المستخدم أو الجوال أو البريد</label>
          <input id="ac-id" className="input" value={f.identifier} onChange={set('identifier')} autoComplete="username" /></div>
      )}
      <div className="field"><label className="label" htmlFor="ac-pass">كلمة السر</label>
        <input id="ac-pass" className="input" type="password" value={f.password} onChange={set('password')}
          autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
          onKeyDown={(e) => { if (e.key === 'Enter' && !busy) void submit(); }} /></div>
      {err && <span className="err" role="alert">{err}</span>}
      <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void submit()}>
        {busy ? 'جارٍ…' : tab === 'login' ? 'دخول' : 'إنشاء الحساب ومزامنة تقدمي'}
      </button>
      {tab === 'login' && <button className="btn btn-ghost btn-sm" onClick={() => void forgot()}>نسيت كلمة السر؟ راسل الإدارة واتساب</button>}
      <p className="hint">{PRIVACY}</p>
    </div>
  );
}

export function AccountSection() {
  const { auth, user, syncStatus, syncNow, logout, changePassword, enterGuest } = useApp();
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [err, setErr] = useState('');
  if (auth !== 'user' || !user) return (
    <section className="panel stack" aria-labelledby="p-account">
      <h2 id="p-account" className="h2">حسابي والمزامنة</h2>
      <div className="banner banner-info"><span>أنت الآن <b>زائر</b>: بياناتك في هذا الجهاز فقط وقد تضيع بتغييره أو مسح بيانات الموقع. أنشئ حسابًا أو سجّل دخولك ليُحفظ تقدمك على الخادم ويظهر في أي جهاز، ويُرفع تقدمك الحالي كما هو دون أن يضيع.</span></div>
      <AccountForms />
    </section>
  );
  return (
    <section className="panel stack" aria-labelledby="p-account">
      <h2 id="p-account" className="h2">حسابي والمزامنة</h2>
      <div className="small">
        {user.fullName} · <span dir="ltr">@{user.username}</span> · <span className="num" dir="ltr">{user.phone}</span>
        {user.email ? <> · <span dir="ltr">{user.email}</span></> : null}
      </div>
      <div className="small muted" role="status">
        {syncStatus === 'syncing' ? 'جارٍ المزامنة…' : syncStatus === 'ok' ? 'متزامن مع الخادم ✓'
          : syncStatus === 'offline' ? 'لا اتصال الآن؛ سيُزامَن تقدمك تلقائيًا عند عودة الإنترنت.'
          : syncStatus === 'error' ? 'تعذرت المزامنة الأخيرة؛ بياناتك محفوظة في جهازك وستُرفع لاحقًا.' : ''}
      </div>
      {user.mustChange && <div className="banner banner-info"><span>كلمة سرك مؤقتة من الإدارة، غيّرها الآن لتستمر المزامنة.</span></div>}
      <div className="row">
        <button className="btn btn-sm" onClick={() => void syncNow()}>مزامنة الآن</button>
        <button className="btn btn-sm btn-ghost" onClick={() => { void logout(); enterGuest(); }}>تسجيل الخروج</button>
      </div>
      <details open={user.mustChange}>
        <summary className="label" style={{ cursor: 'pointer' }}>تغيير كلمة السر</summary>
        <div className="stack" style={{ marginTop: 8 }}>
          <div className="field"><label className="label" htmlFor="ac-cur">الحالية</label>
            <input id="ac-cur" className="input" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></div>
          <div className="field"><label className="label" htmlFor="ac-new">الجديدة (8 أحرف على الأقل)</label>
            <input id="ac-new" className="input" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></div>
          {err && <span className="err" role="alert">{err}</span>}
          <button className="btn btn-sm" onClick={async () => {
            setErr('');
            try { await changePassword(cur, next); setCur(''); setNext(''); }
            catch (e) { setErr(e instanceof Error ? e.message : 'حدث خطأ.'); }
          }}>تغيير</button>
        </div>
      </details>
      <p className="hint">{PRIVACY}</p>
    </section>
  );
}
