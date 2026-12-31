import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../store';

/** عدد الملاحظات على كل بيت */
export function useNoteCounts() {
  const { state } = useApp();
  return useMemo(() => {
    const m = new Map<string, number>();
    state.notes.forEach((n) => { if (n.target.type === 'verse') m.set(n.target.key, (m.get(n.target.key) ?? 0) + 1); });
    return m;
  }, [state.notes]);
}

/** تسجيل آخر موضع قراءة: أول بيت ظاهر قرب أعلى الشاشة */
export function useLastTracker(enabled: boolean, deps: unknown[]) {
  const { state, update } = useApp();
  const lastRef = useRef(state.last?.id);
  const setLast = useCallback((id: string) => {
    if (lastRef.current === id) return;
    lastRef.current = id;
    update((s) => (s.last?.id === id ? s : { ...s, last: { id } }));
  }, [update]);
  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === 'undefined') return;
    let t: number | undefined;
    const visible = new Set<string>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.id;
        if (!id) continue;
        if (e.isIntersecting) visible.add(id); else visible.delete(id);
      }
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        const els = [...visible].map((id) => document.getElementById('verse-' + id)).filter(Boolean) as HTMLElement[];
        els.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
        if (els[0]?.dataset.id) setLast(els[0].dataset.id);
      }, 900);
    }, { rootMargin: '-25% 0px -55% 0px' });
    document.querySelectorAll('.vr[data-id]').forEach((el) => io.observe(el));
    return () => { io.disconnect(); window.clearTimeout(t); };
  }, [enabled, setLast, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return setLast;
}

/** الانتقال إلى بيت وتمييزه */
export function scrollToVerse(id: string, smooth = true) {
  window.setTimeout(() => {
    const el = document.getElementById('verse-' + id);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
    el.classList.remove('is-target');
    void el.offsetWidth;
    el.classList.add('is-target');
  }, 80);
}
