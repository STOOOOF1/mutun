import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { todayLocal, type Day } from './lib/dates';
import { initStorage, requestPersist, saveState, type StorageMode } from './lib/db';
import { sanitizeState } from './lib/backup';
import { applyUndo, emptyState, type UndoEntry } from './lib/state';
import { FONT_MAX, FONT_MIN, type AppState } from './lib/types';

export type Route = 'home' | 'wird' | 'read' | 'whole' | 'review' | 'plan' | 'calendar' | 'stats' | 'notes' | 'appendix' | 'prefs';
const ROUTES: Route[] = ['home', 'wird', 'read', 'whole', 'review', 'plan', 'calendar', 'stats', 'notes', 'appendix', 'prefs'];

interface Toast { id: number; msg: string; undo?: UndoEntry; kind?: 'info' | 'error' }

interface Ctx {
  state: AppState;
  today: Day;
  ready: boolean;
  storage: { mode: StorageMode; persist: 'granted' | 'denied' | 'unsupported' | 'pending'; lastSaveOk: boolean };
  route: Route;
  target: string | null;
  go: (r: Route, target?: string | null) => void;
  update: (fn: (s: AppState) => AppState) => void;
  act: (fn: (s: AppState) => { state: AppState; undo: UndoEntry | null }) => void;
  replace: (s: AppState) => void;
  toast: (msg: string, kind?: 'info' | 'error') => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  undoToast: (t: Toast) => void;
  celebrating: string | null;
  celebrate: (msg: string) => void;
  zoom: (delta: number | 'reset') => void;
}

const C = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(C); if (!c) throw new Error('no ctx'); return c; };

function parseHash(): { route: Route; target: string | null } {
  const h = (typeof location !== 'undefined' ? location.hash : '').replace(/^#/, '');
  const [r, t] = h.split('-');
  const route = (ROUTES as string[]).includes(r) ? (r as Route) : 'home';
  return { route, target: t && /^[vra]\d+$/.test(t) ? t : null };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState<Day>(todayLocal());
  const [storage, setStorage] = useState<Ctx['storage']>({ mode: 'memory', persist: 'pending', lastSaveOk: true });
  const [{ route, target }, setNav] = useState(parseHash);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [celebrating, setCelebrating] = useState<string | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    let alive = true;
    initStorage().then(async ({ mode, state: saved }) => {
      if (!alive) return;
      if (saved) {
        const s = sanitizeState(saved as Record<string, unknown>, []);
        if (s) setState(s);
      }
      setStorage((x) => ({ ...x, mode }));
      setReady(true);
      const p = await requestPersist();
      if (alive) setStorage((x) => ({ ...x, persist: p }));
    });
    return () => { alive = false; };
  }, []);

  // الحفظ التلقائي بعد كل تغيير بمهلة قصيرة، وعند إخفاء الصفحة
  useEffect(() => {
    if (!ready) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveState(latest.current).then((ok) => setStorage((x) => (x.lastSaveOk === ok ? x : { ...x, lastSaveOk: ok })));
    }, 250);
  }, [state, ready]);
  useEffect(() => {
    const flush = () => { if (ready) void saveState(latest.current); };
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => { window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', onVis); };
  }, [ready]);

  useEffect(() => {
    const t = window.setInterval(() => setToday(todayLocal()), 30000);
    return () => window.clearInterval(t);
  }, []);

  // التوجيه بالـ hash (يعمل مع زر الرجوع)
  useEffect(() => {
    const on = () => { const n = parseHash(); setNav(n); if (!n.target) window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((r: Route, t: string | null = null) => {
    const h = '#' + r + (t ? '-' + t : '');
    if (location.hash !== h) {
      try { location.hash = h; } catch { setNav({ route: r, target: t }); }
    } else setNav({ route: r, target: t });
    if (!t) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const tid = useRef(0);
  const pushToast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = ++tid.current;
    setToasts((xs) => [...xs.slice(-1), { ...t, id }]);
    window.setTimeout(() => setToasts((xs) => xs.filter((x) => x.id !== id)), t.undo ? 7000 : 4000);
  }, []);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(s)), []);
  const act = useCallback((fn: (s: AppState) => { state: AppState; undo: UndoEntry | null }) => {
    const r = fn(latest.current);
    if (r.state !== latest.current) {
      latest.current = r.state;
      setState(r.state);
      if (r.undo) pushToast({ msg: r.undo.label, undo: r.undo });
    }
  }, [pushToast]);
  const replace = useCallback((s: AppState) => { latest.current = s; setState(s); }, []);
  const zoom = useCallback((delta: number | 'reset') => {
    setState((s) => {
      const cur = s.settings.fontScale;
      const next = delta === 'reset' ? 1 : Math.round(Math.min(FONT_MAX, Math.max(FONT_MIN, cur + delta)) * 100) / 100;
      return next === cur ? s : { ...s, settings: { ...s.settings, fontScale: next } };
    });
  }, []);

  const ctx = useMemo<Ctx>(() => ({
    state, today, ready, storage, route, target, go, update, act, replace, zoom,
    toast: (msg, kind = 'info') => pushToast({ msg, kind }),
    toasts,
    dismissToast: (id) => setToasts((xs) => xs.filter((x) => x.id !== id)),
    undoToast: (t) => {
      if (!t.undo) return;
      const u = t.undo;
      setState((s) => applyUndo(s, u, todayLocal()));
      setToasts((xs) => xs.filter((x) => x.id !== t.id));
      pushToast({ msg: 'تم التراجع' });
    },
    celebrating,
    celebrate: (msg) => { setCelebrating(msg); window.setTimeout(() => setCelebrating(null), 2300); },
  }), [state, today, ready, storage, route, target, go, update, act, replace, zoom, pushToast, toasts, celebrating]);

  return <C.Provider value={ctx}>{children}</C.Provider>;
}

/** حفظ ملف: عبر قدرة التنزيل في عارض Claude إن وُجدت، وإلا رابط تنزيل عادي */
export async function saveFile(filename: string, text: string): Promise<'saved' | 'declined' | 'fallback' | 'failed'> {
  const w = window as unknown as { claude?: { use?: (n: string) => Promise<any> } };
  if (w.claude?.use) {
    try {
      const dl = await Promise.race([w.claude.use('downloads'), new Promise((r) => setTimeout(() => r(null), 4000))]) as any;
      if (dl) {
        try { await dl.save({ filename, data: text }); return 'saved'; }
        catch (e: any) { if (e?.code === 'declined') return 'declined'; }
      }
    } catch { /* ننتقل للطريقة العادية */ }
  }
  try {
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'fallback';
  } catch { return 'failed'; }
}
