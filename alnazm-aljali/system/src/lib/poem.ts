import data from '../data/poem.json';

export interface PoemItem {
  id: string;
  kind: 'v' | 'r' | 'a';
  n: number;
  sadr: string;
  ajz: string;
  sec: number;
  bab: number;
  after?: string;
  extra?: boolean;
  relatedTo?: string;
}
export interface Section { id: string; title: string; babs: { id: string; title: string }[] }
export interface PoemData {
  poemVersion: string;
  title: string;
  meta: Record<string, string>;
  sections: Section[];
  items: PoemItem[];
  notes: { afterId: string; text: string }[];
  appendix: { title: string; subtitle: string; intro: string; items: PoemItem[]; extraTitle: string; extraIntro: string; notes: string[] };
}

export const poem = data as unknown as PoemData;
export const ITEMS = poem.items;
export const MAIN = ITEMS.filter((x) => x.kind === 'v');
export const RED = ITEMS.filter((x) => x.kind === 'r');
export const TOTAL_MAIN = MAIN.length;
export const TOTAL_RED = RED.length;

export const byId = new Map<string, PoemItem>();
ITEMS.forEach((x) => byId.set(x.id, x));
poem.appendix.items.forEach((x) => byId.set(x.id, x));

export const indexOf = new Map<string, number>();
ITEMS.forEach((x, i) => indexOf.set(x.id, i));

export const vid = (n: number) => `v${String(n).padStart(3, '0')}`;

export function babKey(it: Pick<PoemItem, 'sec' | 'bab'>) { return `${it.sec}:${it.bab}`; }

export function babTitle(it: Pick<PoemItem, 'sec' | 'bab'>): string {
  const s = poem.sections[it.sec];
  if (!s) return '';
  return it.bab >= 0 ? s.babs[it.bab].title : s.title;
}
export function sectionTitle(it: Pick<PoemItem, 'sec'>): string { return poem.sections[it.sec]?.title ?? ''; }

export function itemLabel(id: string): string {
  const it = byId.get(id);
  if (!it) return id;
  if (it.kind === 'v') return `${it.n}`;
  if (it.kind === 'r') return `إحمرار ${it.n}`;
  return it.extra ? 'زيادة الناظم' : `الجوار ${it.n}`;
}

/** قائمة الأبواب المسطحة (مع «قسم بلا باب» عند وجود أبيات تحت القسم مباشرة) */
export interface BabRef { key: string; sec: number; bab: number; title: string; secTitle: string; ids: string[]; mainIds: string[] }
export const BABS: BabRef[] = (() => {
  const map = new Map<string, BabRef>();
  for (const it of ITEMS) {
    const k = babKey(it);
    let b = map.get(k);
    if (!b) {
      b = { key: k, sec: it.sec, bab: it.bab, title: babTitle(it), secTitle: sectionTitle(it), ids: [], mainIds: [] };
      map.set(k, b);
    }
    b.ids.push(it.id);
    if (it.kind === 'v') b.mainIds.push(it.id);
  }
  return [...map.values()];
})();

export function babRange(b: BabRef): string {
  if (!b.mainIds.length) return '';
  const a = byId.get(b.mainIds[0])!.n, z = byId.get(b.mainIds[b.mainIds.length - 1])!.n;
  return a === z ? `${a}` : `${a}–${z}`;
}

/** ملاحظات المصدر التحريرية مفهرسة بالبيت الذي تليه */
export const SOURCE_NOTES = new Map<string, string[]>();
poem.notes.forEach((n) => {
  const a = SOURCE_NOTES.get(n.afterId) ?? [];
  a.push(n.text);
  SOURCE_NOTES.set(n.afterId, a);
});

// ---------------- البحث ----------------
const DIAC = /[ً-ٰٟۖ-ۭـ]/g;
export function normalizeAr(s: string): string {
  return s
    .replace(/\*\*/g, '')
    .replace(DIAC, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^ء-ي0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
let searchIndex: { id: string; text: string }[] | null = null;
export function search(q: string, limit = 60): PoemItem[] {
  const nq = normalizeAr(q.replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))));
  if (!nq) return [];
  if (/^\d+$/.test(nq)) {
    const it = byId.get(vid(+nq));
    return it ? [it] : [];
  }
  if (!searchIndex) searchIndex = [...ITEMS, ...poem.appendix.items].map((x) => ({ id: x.id, text: normalizeAr(x.sadr + ' ' + x.ajz) }));
  const terms = nq.split(' ');
  const out: PoemItem[] = [];
  for (const e of searchIndex) {
    if (terms.every((t) => e.text.includes(t))) {
      out.push(byId.get(e.id)!);
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** تقسيم نص الشطر إلى مقاطع عادية وعريضة (أصول المسائل) */
export function boldSegments(s: string): { t: string; b: boolean }[] {
  const parts = s.split('**');
  return parts.map((t, i) => ({ t, b: i % 2 === 1 })).filter((p) => p.t);
}
