import { useEffect, useRef, useState } from 'react';
import { fmtGreg, fmtHijri, WEEKDAYS_AR, weekday } from './lib/dates';
import { isDone, planDayOf } from './lib/plan';
import { TOTAL_MAIN } from './lib/poem';
import { useApp, type Route } from './store';
import { BrandMark, IBook, ICal, IChart, IHome, IMenu, INote, IPlan, IRepeat, IScroll, ISliders, ISun, Pattern } from './components/icons';
import { Celebration, FontControl, Toasts } from './components/ui';
import { Onboarding } from './pages/Onboarding';
import { Home } from './pages/Home';
import { Read } from './pages/Read';
import { Whole } from './pages/Whole';
import { PlanPage } from './pages/Plan';
import { CalendarPage } from './pages/Calendar';
import { ReviewPage } from './pages/Review';
import { StatsPage } from './pages/Stats';
import { NotesPage } from './pages/Notes';
import { PrefsPage } from './pages/Prefs';
import { AppendixPage } from './pages/Appendix';
import { ReportButton } from './components/Report';
import { AccountForms } from './components/Account';

type NavItem = { r: Route; t: string; I: typeof IHome };
const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'الحفظ', items: [
    { r: 'home', t: 'الرئيسية', I: IHome },
    { r: 'wird', t: 'ورد اليوم', I: ISun },
    { r: 'read', t: 'الحفظ بالأبواب', I: IBook },
    { r: 'whole', t: 'المنظومة كاملة', I: IScroll },
    { r: 'review', t: 'المراجعة', I: IRepeat },
  ] },
  { group: 'التنظيم', items: [
    { r: 'plan', t: 'الخطة', I: IPlan },
    { r: 'calendar', t: 'التقويم', I: ICal },
    { r: 'stats', t: 'الإحصاءات', I: IChart },
    { r: 'notes', t: 'ملاحظاتي', I: INote },
  ] },
  { group: 'أخرى', items: [
    { r: 'appendix', t: 'الملحق', I: IBook },
    { r: 'prefs', t: 'الإعدادات', I: ISliders },
  ] },
];
const TITLE: Record<Route, string> = Object.fromEntries(NAV.flatMap((g) => g.items.map((i) => [i.r, i.t]))) as Record<Route, string>;

const isWide = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;

export function App() {
  const { state, ready, route, go, today, celebrate, update, auth, user, enterGuest } = useApp();
  const [drawer, setDrawer] = useState(false);
  const [wide, setWide] = useState(isWide);
  const pinned = wide && state.settings.navPinned;
  const open = pinned || drawer;

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const on = () => setWide(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);

  // المظهر المختار داخل التطبيق
  useEffect(() => {
    const el = document.documentElement;
    if (state.settings.theme === 'auto') el.removeAttribute('data-app-theme');
    else el.setAttribute('data-app-theme', state.settings.theme);
  }, [state.settings.theme]);

  // حجم الخط وارتفاع السطر والمسافة: متغيرات عامة تطبَّق على كل الصفحات
  useEffect(() => {
    const st = document.documentElement.style;
    st.setProperty('--fs', String(state.settings.fontScale));
    st.setProperty('--vlh', String(state.settings.lineHeight));
    st.setProperty('--vgap', state.settings.gap + 'rem');
  }, [state.settings.fontScale, state.settings.lineHeight, state.settings.gap]);

  // إغلاق القائمة المنبثقة عند الانتقال أو بمفتاح Escape
  useEffect(() => { setDrawer(false); }, [route]);
  useEffect(() => {
    if (!drawer || pinned) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [drawer, pinned]);

  // احتفال هادئ عند إتمام ورد اليوم
  const wird = planDayOf(state.plan, today);
  const done = wird ? wird.ids.filter((id) => isDone(state.verses[id])).length : 0;
  const prev = useRef<{ d: string; done: number } | null>(null);
  useEffect(() => {
    if (!wird) { prev.current = null; return; }
    const p = prev.current;
    if (p && p.d === today && p.done < wird.ids.length && done === wird.ids.length) celebrate('أتممت ورد اليوم\nبارك الله فيك');
    prev.current = { d: today, done };
  }, [done, wird, today, celebrate]);

  if (!ready) {
    return <div className="onb" aria-busy="true"><Pattern /><div style={{ textAlign: 'center' }}><BrandMark className="brand-mark" /><p className="muted">جارٍ تحميل رحلتك…</p></div></div>;
  }
  // مستخدم جديد بلا ملف محلي: خيار الدخول أو إنشاء حساب أو الدخول كزائر
  if (!state.profile && auth === 'unknown') {
    return (<><Pattern /><main className="onb"><div className="onb-card enter stack">
      <BrandMark className="brand-mark" style={{ margin: '0 auto' }} />
      <h1 className="onb-title">رحلتي مع النظم الجلي</h1>
      <p className="muted small" style={{ textAlign: 'center', margin: 0 }}>سجّل دخولك ليصلك تقدمك من أي جهاز، أو ادخل كزائر وبياناتك في جهازك فقط.</p>
      <AccountForms />
      <button className="btn btn-block" onClick={enterGuest}>الدخول كزائر</button>
      <p className="hint" style={{ textAlign: 'center' }}>الزائر يستعمل المنصة كاملة محليًا، ويمكنه إنشاء حساب لاحقًا من الإعدادات فيُرفع تقدمه كما هو.</p>
    </div></main><Toasts /></>);
  }
  if (!state.profile) return (<><Pattern /><Onboarding /><Toasts /></>);

  const toggleNav = () => {
    if (wide) update((s) => ({ ...s, settings: { ...s.settings, navPinned: !s.settings.navPinned } }));
    else setDrawer((d) => !d);
  };
  const memorized = Object.entries(state.verses).filter(([id, v]) => id.startsWith('v') && v.st >= 2).length;

  const page = (() => {
    switch (route) {
      case 'wird': return <Read key="wird" initialScope="wird" />;
      case 'read': return <Read key="read" />;
      case 'whole': return <Whole />;
      case 'plan': return <PlanPage />;
      case 'calendar': return <CalendarPage />;
      case 'review': return <ReviewPage />;
      case 'stats': return <StatsPage />;
      case 'notes': return <NotesPage />;
      case 'prefs': return <PrefsPage />;
      case 'appendix': return <AppendixPage />;
      default: return <Home />;
    }
  })();

  return (
    <>
      <Pattern />
      <header className="appbar">
        <button className="bar-btn" onClick={toggleNav} aria-expanded={open} aria-controls="tabs" aria-label={open ? 'إخفاء قائمة التبويبات' : 'إظهار قائمة التبويبات'} title="قائمة التبويبات"><IMenu /></button>
        <div className="appbar-title"><BrandMark className="brand-mark" style={{ width: 24, height: 24 }} /><span>{TITLE[route]}</span>{__APP_CHANNEL__ === 'beta' && <span className="beta-badge">إصدار تجريبي</span>}</div>
        <div className="appbar-date"><b style={{ color: 'var(--ink-2)', fontWeight: 500 }}>{WEEKDAYS_AR[weekday(today)]} {fmtHijri(today)}</b><br />{fmtGreg(today)}</div>
        <FontControl />
      </header>

      <div className="layout">
        {drawer && !pinned && <div className="scrim" onClick={() => setDrawer(false)} aria-hidden="true" />}
        <nav id="tabs" className={'drawer' + (open ? ' open' : '') + (pinned ? ' pinned' : '')} aria-label="قائمة التبويبات" aria-hidden={!open} hidden={wide && !pinned}>
          <div className="drawer-head">
            <BrandMark className="brand-mark" />
            <div><div className="brand-t">رحلتي مع النظم الجلي</div><div className="brand-s">في الفقه الحنبلي · {state.profile.name}</div></div>
          </div>
          {NAV.map((g) => (
            <div key={g.group} role="group" aria-label={g.group}>
              <div className="navgroup">{g.group}</div>
              {g.items.map(({ r, t, I }) => (
                <a key={r} href={'#' + r} className="navlink" aria-current={route === r ? 'page' : undefined} tabIndex={open ? 0 : -1}
                  onClick={(e) => { e.preventDefault(); go(r); setDrawer(false); }}>
                  <I />{t}
                  {r === 'wird' && wird && <span className="cnt">{done}/{wird.ids.length}</span>}
                  {r === 'whole' && <span className="cnt">{TOTAL_MAIN}</span>}
                </a>
              ))}
            </div>
          ))}
          {__APP_CHANNEL__ === 'beta' && <div style={{ padding: '8px 12px' }}><ReportButton className="btn btn-sm" /></div>}
          <div className="drawer-foot">
            <span className="num">محفوظ {memorized} من {TOTAL_MAIN}</span>
            <span>{auth === 'user' ? 'تقدمك متزامن مع حسابك' : 'بياناتك في هذا الجهاز فقط'} · <a href="#prefs" onClick={(e) => { e.preventDefault(); go('prefs'); }} style={{ color: 'var(--navy)' }}>نسخة احتياطية</a></span>
          </div>
        </nav>
        <main className="main" id="main">
          {auth === 'guest' && (
            <div className="banner banner-info" style={{ margin: '12px 16px 0' }} role="note">
              <span>أنت زائر: تقدمك محفوظ في هذا الجهاز فقط وقد يضيع بتغييره. <a href="#prefs" onClick={(e) => { e.preventDefault(); go('prefs'); }}>أنشئ حسابًا من الإعدادات</a> ليُحفظ على الخادم ويظهر في أي جهاز.</span>
            </div>
          )}
          {auth === 'user' && user?.mustChange && (
            <div className="banner banner-info" style={{ margin: '12px 16px 0' }} role="alert">
              <span>كلمة سرك مؤقتة من الإدارة. <a href="#prefs" onClick={(e) => { e.preventDefault(); go('prefs'); }}>غيّرها من الإعدادات</a> لتستمر المزامنة.</span>
            </div>
          )}
          <div key={route}>{page}</div>
        </main>
      </div>
      <Toasts />
      <Celebration />
    </>
  );
}
