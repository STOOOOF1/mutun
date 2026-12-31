// عمليات الحالة: دوال صافية تعيد حالة جديدة (لا تعديل في المكان).
import { ITEMS, babKey, byId, itemLabel, poem } from './poem';
import type { Day } from './dates';
import {
  DEFAULT_SETTINGS, SCHEMA_VERSION, STATUS_LABEL,
  type AppState, type LogEvent, type Note, type NoteTargetType, type Status, type VerseState,
} from './types';
import type { Unit } from './plan';

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function emptyState(): AppState {
  return {
    schemaVersion: SCHEMA_VERSION,
    poemVersion: poem.poemVersion,
    profile: null,
    settings: structuredCloneSafe(DEFAULT_SETTINGS),
    exclusions: { weekdays: [], dates: [], ranges: [] },
    plan: null,
    verses: {},
    events: [],
    notes: [],
    last: null,
  };
}

export function structuredCloneSafe<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

function ev(t: LogEvent['t'], ids: string[], d: Day, extra: Partial<LogEvent> = {}): LogEvent {
  return { id: uid(), t, ids, d, ts: new Date().toISOString(), ...extra };
}

/** ترتيب الجدولة: أبيات النظم، وأبيات الإحمرار في مواضعها إن طُلب إدراجها */
export function scheduleOrder(includeRed: boolean): string[] {
  return ITEMS.filter((x) => x.kind === 'v' || (includeRed && x.kind === 'r')).map((x) => x.id);
}

export function unitsToSchedule(state: AppState, includeRed: boolean): Unit[] {
  return scheduleOrder(includeRed)
    .filter((id) => !((state.verses[id]?.st ?? 0) >= 2))
    .map((id) => ({ id, group: babKey(byId.get(id)!) }));
}

export interface UndoEntry { label: string; prev: Record<string, VerseState | undefined>; eventId: string }

/** تغيير حالة بيت أو مجموعة أبيات. يعيد الحالة الجديدة ومدخل التراجع. */
export function setStatus(state: AppState, ids: string[], to: Status, today: Day, opts: { pre?: boolean } = {}): { state: AppState; undo: UndoEntry | null } {
  const verses = { ...state.verses };
  const prev: Record<string, VerseState | undefined> = {};
  const changed: string[] = [];
  let from: number | undefined;
  for (const id of ids) {
    const cur = verses[id];
    const curSt = cur?.st ?? 0;
    if (curSt === to && !opts.pre) continue;
    prev[id] = cur ? { ...cur } : undefined;
    from = curSt;
    const next: VerseState = { ...(cur ?? { st: 0 }), st: to };
    if (to >= 2 && (curSt < 2 || opts.pre)) {
      if (opts.pre) { next.pre = true; delete next.at; }
      else { next.at = today; delete next.pre; }
    }
    if (to < 2) { delete next.at; delete next.pre; delete next.mAt; }
    if (to === 3 && curSt !== 3) next.mAt = today;
    if (to === 2) delete next.mAt;
    verses[id] = next;
    changed.push(id);
  }
  if (!changed.length) return { state, undo: null };
  const e = ev(opts.pre ? 'pre' : 'status', changed, today, { from, to });
  return {
    state: { ...state, verses, events: [...state.events, e] },
    undo: { label: `${changed.length === 1 ? 'البيت ' + itemLabel(changed[0]) : changed.length + ' أبيات'}: ${STATUS_LABEL[to]}`, prev, eventId: e.id },
  };
}

export function applyUndo(state: AppState, u: UndoEntry, today: Day): AppState {
  const verses = { ...state.verses };
  for (const [id, v] of Object.entries(u.prev)) {
    if (v) verses[id] = v; else delete verses[id];
  }
  return { ...state, verses, events: [...state.events, ev('undo', Object.keys(u.prev), today, { meta: { of: u.eventId } })] };
}

export function recordReview(state: AppState, ids: string[], today: Day): { state: AppState; undo: UndoEntry | null } {
  if (!ids.length) return { state, undo: null };
  const verses = { ...state.verses };
  const prev: Record<string, VerseState | undefined> = {};
  for (const id of ids) {
    const cur = verses[id] ?? { st: 0 as Status };
    prev[id] = verses[id] ? { ...verses[id] } : undefined;
    verses[id] = { ...cur, rv: (cur.rv ?? 0) + 1, lastRv: today };
  }
  const e = ev('review', ids, today);
  return { state: { ...state, verses, events: [...state.events, e] }, undo: { label: `مراجعة ${ids.length} ${ids.length === 1 ? 'بيت' : 'أبيات'}`, prev, eventId: e.id } };
}

export function setWeak(state: AppState, ids: string[], weak: boolean, today: Day): { state: AppState; undo: UndoEntry | null } {
  const verses = { ...state.verses };
  const prev: Record<string, VerseState | undefined> = {};
  for (const id of ids) {
    prev[id] = verses[id] ? { ...verses[id] } : undefined;
    verses[id] = { ...(verses[id] ?? { st: 0 }), weak };
  }
  const e = ev('weak', ids, today, { to: weak ? 1 : 0 });
  return { state: { ...state, verses, events: [...state.events, e] }, undo: { label: weak ? 'تمييز «يحتاج تثبيتًا»' : 'إزالة «يحتاج تثبيتًا»', prev, eventId: e.id } };
}

export function upsertNote(state: AppState, type: NoteTargetType, key: string, text: string, today: Day, noteId?: string): AppState {
  const now = new Date().toISOString();
  let notes: Note[];
  if (noteId) {
    notes = state.notes.map((n) => (n.id === noteId ? { ...n, text, updatedAt: now } : n));
  } else {
    notes = [...state.notes, { id: uid(), target: { type, key }, text, createdAt: now, updatedAt: now }];
  }
  return { ...state, notes, events: [...state.events, ev('note', type === 'verse' ? [key] : [], today, { meta: { type, key } })] };
}

export function deleteNote(state: AppState, noteId: string): AppState {
  return { ...state, notes: state.notes.filter((n) => n.id !== noteId) };
}

export function logEvent(state: AppState, t: LogEvent['t'], today: Day, meta?: Record<string, unknown>): AppState {
  return { ...state, events: [...state.events, ev(t, [], today, { meta })] };
}

/** تحليل نطاقات مثل «1-120، 130-140، 200» إلى معرّفات أبيات */
export function parseRanges(text: string, max = 889): { ids: string[]; error?: string } {
  const clean = text.replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[–—]/g, '-').trim();
  if (!clean) return { ids: [] };
  const set = new Set<number>();
  for (const part of clean.split(/[،,\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return { ids: [], error: `صيغة غير مفهومة: «${part}»` };
    const a = +m[1], b = m[2] ? +m[2] : a;
    if (a < 1 || b > max || a > b) return { ids: [], error: `نطاق غير صالح: «${part}» (الأرقام من 1 إلى ${max})` };
    for (let i = a; i <= b; i++) set.add(i);
  }
  return { ids: [...set].sort((x, y) => x - y).map((n) => `v${String(n).padStart(3, '0')}`) };
}

/** ضغط أرقام إلى نطاقات: [1,2,3,7] → «1–3، 7» */
export function compressNums(nums: number[]): string {
  if (!nums.length) return '—';
  const s = [...nums].sort((a, b) => a - b);
  const out: string[] = [];
  let a = s[0], b = s[0];
  for (const n of s.slice(1)) {
    if (n === b + 1) b = n; else { out.push(a === b ? `${a}` : `${a}–${b}`); a = b = n; }
  }
  out.push(a === b ? `${a}` : `${a}–${b}`);
  return out.join('، ');
}
