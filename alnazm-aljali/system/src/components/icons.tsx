import type { CSSProperties, ReactNode, SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const S = ({ children, ...p }: P & { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);

export const IHome = (p: P) => <S {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /><path d="M10 20v-5h4v5" /></S>;
export const IBook = (p: P) => <S {...p}><path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z" /><path d="M12 6.5v13" /></S>;
export const IScroll = (p: P) => <S {...p}><path d="M7 4h11a2 2 0 0 1 2 2v1H9" /><path d="M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7" /><path d="M9 10h7M9 13.5h7M9 17h4" /></S>;
export const ISun = (p: P) => <S {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></S>;
export const ICal = (p: P) => <S {...p}><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="M8 14h2M14 14h2M8 17h2" /></S>;
export const IPlan = (p: P) => <S {...p}><path d="M4 19V5" /><path d="M4 5h11l-2 3.5L15 12H4" /><circle cx="18" cy="17" r="2.5" /><path d="M7 19h6" /></S>;
export const IRepeat = (p: P) => <S {...p}><path d="M17 2.5 20.5 6 17 9.5" /><path d="M3.5 11V9a3 3 0 0 1 3-3h14" /><path d="M7 21.5 3.5 18 7 14.5" /><path d="M20.5 13v2a3 3 0 0 1-3 3h-14" /></S>;
export const IChart = (p: P) => <S {...p}><path d="M4 20V4" /><path d="M4 20h16" /><rect x="7" y="11" width="3" height="6" rx="1" /><rect x="12" y="7" width="3" height="10" rx="1" /><rect x="17" y="13" width="3" height="4" rx="1" /></S>;
export const ISliders = (p: P) => <S {...p}><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></S>;
export const INote = (p: P) => <S {...p}><path d="M5 3.5h10l4 4v13H5z" /><path d="M15 3.5v4h4M8.5 12h7M8.5 15.5h7M8.5 8.5h3" /></S>;
export const ISearch = (p: P) => <S {...p}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></S>;
export const IChevL = (p: P) => <S {...p}><path d="m14.5 6-6 6 6 6" /></S>;
export const IChevR = (p: P) => <S {...p}><path d="m9.5 6 6 6-6 6" /></S>;
export const ICheck = (p: P) => <S {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></S>;
export const IX = (p: P) => <S {...p}><path d="M6 6l12 12M18 6 6 18" /></S>;
export const IMenu = (p: P) => <S {...p}><path d="M4 6.5h16M4 12h16M4 17.5h16" /></S>;
export const IDown = (p: P) => <S {...p}><path d="M12 4v11M7 10.5l5 5 5-5" /><path d="M4.5 19.5h15" /></S>;
export const IUp = (p: P) => <S {...p}><path d="M12 15.5v-11M7 9l5-5 5 5" /><path d="M4.5 19.5h15" /></S>;
export const IAlert = (p: P) => <S {...p}><path d="M12 3.5 21.5 20h-19z" /><path d="M12 10v4.5M12 17.2v.1" /></S>;
export const IInfo = (p: P) => <S {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.8v.1" /></S>;
export const IPlus = (p: P) => <S {...p}><path d="M12 5v14M5 12h14" /></S>;
export const ITrash = (p: P) => <S {...p}><path d="M4.5 7h15M10 7V4.5h4V7M6.5 7l1 13h9l1-13" /></S>;
export const IEdit = (p: P) => <S {...p}><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-4-4L4 16z" /></S>;
export const IFocus = (p: P) => <S {...p}><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" /><circle cx="12" cy="12" r="3" /></S>;
export const IList = (p: P) => <S {...p}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></S>;
export const IMore = (p: P) => <S {...p}><circle cx="5.5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="18.5" cy="12" r="1.2" /></S>;
export const IPlay = (p: P) => <S {...p}><path d="M8 5.5v13L18.5 12z" /></S>;
export const IShield = (p: P) => <S {...p}><path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></S>;
export const ICopy = (p: P) => <S {...p}><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" /></S>;
export const IToTop = (p: P) => <S {...p}><path d="M6 15l6-6 6 6" /><path d="M5 4.5h14" /></S>;

/** نجمة ثمانية — للاحتفال والعناصر الزخرفية */
export function Star8({ className, fill }: { className?: string; fill?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <rect x="10" y="10" width="28" height="28" rx="1.5" fill={fill ? 'currentColor' : 'var(--surface)'} fillOpacity={fill ? 0.12 : 1} />
        <rect x="10" y="10" width="28" height="28" rx="1.5" transform="rotate(45 24 24)" fill={fill ? 'currentColor' : 'var(--surface)'} fillOpacity={fill ? 0.12 : 1} />
        <rect x="10" y="10" width="28" height="28" rx="1.5" />
        <circle cx="24" cy="24" r="10.5" strokeWidth="0.8" opacity=".55" />
      </g>
    </svg>
  );
}

export function BrandMark({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 48 48" className={className} style={style} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="9" y="9" width="30" height="30" rx="2" />
        <rect x="9" y="9" width="30" height="30" rx="2" transform="rotate(45 24 24)" />
        <circle cx="24" cy="24" r="8" />
        <path d="M24 16v16M16 24h16" strokeWidth="1" opacity=".6" />
      </g>
    </svg>
  );
}

/** نسيج هندسي خفيف للخلفية */
export function Pattern() {
  return (
    <div className="pattern" aria-hidden="true">
      <svg>
        <defs>
          <pattern id="girih" width="96" height="96" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="currentColor" strokeWidth="1">
              <rect x="28" y="28" width="40" height="40" />
              <rect x="28" y="28" width="40" height="40" transform="rotate(45 48 48)" />
              <path d="M0 0l20 20M96 0 76 20M0 96l20-20M96 96 76 76M48 0v8M48 88v8M0 48h8M88 48h8" />
              <circle cx="48" cy="48" r="9" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#girih)" />
      </svg>
    </div>
  );
}

/** زهرة الاحتفال */
export function Rosette() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.6">
        {Array.from({ length: 12 }, (_, i) => (
          <ellipse key={i} cx="100" cy="100" rx="22" ry="86" transform={`rotate(${i * 15} 100 100)`} opacity={0.55} />
        ))}
        <circle cx="100" cy="100" r="30" />
        <circle cx="100" cy="100" r="92" strokeWidth="0.8" />
      </g>
    </svg>
  );
}
