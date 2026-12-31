import type { Day } from './dates';

export type Status = 0 | 1 | 2 | 3; // لم يبدأ، جارٍ، محفوظ، متقن
export const STATUS_LABEL: Record<Status, string> = { 0: 'لم يبدأ', 1: 'جارٍ الحفظ', 2: 'محفوظ', 3: 'متقن' };

export interface VerseState {
  st: Status;
  weak?: boolean; // يحتاج تثبيتًا
  at?: Day; // تاريخ صيرورته محفوظًا
  mAt?: Day; // تاريخ الإتقان
  pre?: boolean; // محفوظ قبل الخطة
  rv?: number; // عدد المراجعات
  lastRv?: Day;
}

export interface DateRange { from: Day; to: Day; label?: string }
export interface Exclusions { weekdays: number[]; dates: Day[]; ranges: DateRange[] }

export interface PlanDay { date: Day; ids: string[] }
export type PlanMode = 'daily' | 'date';
export interface Plan {
  mode: PlanMode;
  daily: number;
  target?: Day;
  start: Day;
  createdAt: string;
  respectBab: boolean;
  includeRed: boolean;
  days: PlanDay[];
}

export type EventType = 'status' | 'review' | 'weak' | 'note' | 'plan' | 'import' | 'undo' | 'pre' | 'settings' | 'exclusions';
export interface LogEvent {
  id: string;
  t: EventType;
  ids: string[];
  from?: number;
  to?: number;
  d: Day;
  ts: string;
  meta?: Record<string, unknown>;
}

export type NoteTargetType = 'verse' | 'bab' | 'day' | 'general';
export interface Note { id: string; target: { type: NoteTargetType; key: string }; text: string; createdAt: string; updatedAt: string }

/** auto: متقابلان على الشاشات الواسعة ومتتاليان على الجوال · side: متقابلان دائمًا · stacked: متتاليان دائمًا */
export type Layout = 'auto' | 'side' | 'stacked';

export interface Settings {
  fontScale: number; // 0.7 - 2
  lineHeight: number; // 1.4 - 3.2
  gap: number; // rem بين الأبيات
  theme: 'auto' | 'light' | 'dark';
  startCal: 'g' | 'h';
  includeRed: boolean;
  respectBab: boolean;
  layout: Layout;
  navPinned: boolean; // إظهار قائمة التبويبات ثابتة على الشاشات الواسعة
  ui: number; // إصدار تخطيط الواجهة (2 = الكثافة العالية)
  review: { enabled: boolean; recentDays: number; cycleDays: number };
}

export interface AppState {
  schemaVersion: 1;
  poemVersion: string;
  profile: { name: string; createdAt: string } | null;
  settings: Settings;
  exclusions: Exclusions;
  plan: Plan | null;
  verses: Record<string, VerseState>;
  events: LogEvent[];
  notes: Note[];
  last: { id: string } | null;
  lastExportAt?: string;
  lateDismissedOn?: Day;
}

export const SCHEMA_VERSION = 1 as const;

export const FONT_MIN = 0.7;
export const FONT_MAX = 2;

export const DEFAULT_SETTINGS: Settings = {
  fontScale: 1,
  lineHeight: 1.8,
  gap: 0.25,
  theme: 'auto',
  startCal: 'h',
  includeRed: false,
  respectBab: false,
  layout: 'auto',
  navPinned: true,
  ui: 2,
  review: { enabled: true, recentDays: 7, cycleDays: 30 },
};
