// التصدير إلى Markdown (تقرير مقروء + كتلة بيانات) والاستيراد الآمن منه.
import { WEEKDAYS_AR, fmtBoth, fmtGreg, fmtHijri, isDay, type Day } from './dates';
import { BABS, MAIN, RED, TOTAL_MAIN, byId, itemLabel, poem, babTitle } from './poem';
import { isDone, planFinish } from './plan';
import { sha256Hex } from './sha256';
import { compressNums } from './state';
import { bySection, summarize } from './stats';
import { DEFAULT_SETTINGS, FONT_MAX, FONT_MIN, SCHEMA_VERSION, type AppState, type LogEvent, type Note, type Plan, type Settings, type Status, type VerseState } from './types';

export const BEGIN = '<!-- RAHLATI-DATA-BEGIN -->';
export const END = '<!-- RAHLATI-DATA-END -->';
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024;

export interface BackupEnvelope {
  format: 'rahlati-backup';
  schemaVersion: number;
  poemVersion: string;
  exportedAt: string;
  checksum: string; // sha256:<hex> لـ JSON.stringify(state)
  state: AppState;
}

const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/[<>]/g, (c) => (c === '<' ? '‹' : '›'));

export function exportFileName(_state: AppState, today: Day): string {
  // اسم لاتيني: بعض المتصفحات تُسقط الأسماء العربية في التنزيل وتسمّي الملف «download»
  return `rahlati-nazm-jali-${today}.md`;
}

export function buildExport(state: AppState, today: Day, nowISO = new Date().toISOString()): string {
  const s = summarize(state, today);
  const p = state.plan;
  const ex = state.exclusions;
  const L: string[] = [];
  const name = state.profile?.name ?? '—';
  L.push(`# سجل إنجاز: ${esc(name)}`, '', `**${poem.title}** — منصة «رحلتي مع النظم الجلي»`, '');
  L.push('| البيان | القيمة |', '|---|---|');
  const row = (k: string, v: string) => L.push(`| ${k} | ${esc(v)} |`);
  row('اسم الطالب', name);
  row('المنظومة', `النظم الجلي في الفقه الحنبلي (${TOTAL_MAIN} بيتًا + ${RED.length} من الإحمرار)`);
  row('تاريخ بدء الخطة', p ? fmtBoth(p.start) : 'لم تُنشأ خطة');
  row('طريقة التخطيط', p ? (p.mode === 'daily' ? 'بحسب الورد اليومي' : 'بحسب تاريخ الختم') : '—');
  row('مقدار الحفظ', p ? (p.mode === 'daily' ? `${p.daily} أبيات يوميًا` : `ختم في ${p.target ? fmtBoth(p.target) : '—'} (نحو ${p.daily} يوميًا)`) : '—');
  row('أبيات الإحمرار في الخطة', p?.includeRed ? 'مُدرجة' : 'غير مُدرجة');
  const studyDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => !ex.weekdays.includes(d)).map((d) => WEEKDAYS_AR[d]).join('، ');
  row('أيام الحفظ الأسبوعية', studyDays || 'لا يوجد');
  row('أيام مستثناة', ex.dates.length ? ex.dates.map((d) => fmtGreg(d)).join('، ') : 'لا يوجد');
  row('إجازات', ex.ranges.length ? ex.ranges.map((r) => `${r.label ? r.label + ': ' : ''}${fmtGreg(r.from)} إلى ${fmtGreg(r.to)}`).join('؛ ') : 'لا يوجد');
  row('المحفوظ', `${s.memorized} من ${TOTAL_MAIN}`);
  row('المتقن', `${s.mastered}`);
  row('المتبقي', `${s.remaining}`);
  row('نسبة الإنجاز', `${s.pct.toFixed(1)}٪`);
  row('محفوظ الإحمرار', `${s.redMemorized} من ${s.redTotal}`);
  row('الختم المتوقع وفق الخطة', p ? (planFinish(p, state.verses) ? fmtBoth(planFinish(p, state.verses)!) : '—') : '—');
  const last = state.last ? byId.get(state.last.id) : undefined;
  row('موضع الاستكمال', last ? `البيت ${itemLabel(last.id)} — ${babTitle(last)}` : '—');
  row('تاريخ التصدير', `${fmtHijri(today)} — ${fmtGreg(today)}`);
  L.push('');

  L.push('## التقدم بحسب الأقسام', '', '| القسم | المحفوظ | المتقن | المجموع | النسبة |', '|---|---|---|---|---|');
  for (const g of bySection(state)) L.push(`| ${esc(g.title)} | ${g.memorized} | ${g.mastered} | ${g.total} | ${Math.round((g.memorized / g.total) * 100)}٪ |`);
  L.push('');

  L.push('## التقدم بحسب الأبواب', '', '| القسم | الباب | المحفوظ | المجموع |', '|---|---|---|---|');
  for (const b of BABS) {
    if (!b.mainIds.length) continue;
    const m = b.mainIds.filter((id) => isDone(state.verses[id])).length;
    L.push(`| ${esc(b.secTitle)} | ${esc(b.bab >= 0 ? b.title : '—')} | ${m} | ${b.mainIds.length} |`);
  }
  L.push('');

  const nums = (pred: (v?: VerseState) => boolean) => MAIN.filter((x) => pred(state.verses[x.id])).map((x) => x.n);
  L.push('## الأبيات تفصيلًا (بالأرقام)', '');
  L.push(`- **المحفوظ:** ${compressNums(nums((v) => !!v && v.st >= 2))}`);
  L.push(`- **المتقن:** ${compressNums(nums((v) => v?.st === 3))}`);
  L.push(`- **جارٍ الحفظ:** ${compressNums(nums((v) => v?.st === 1))}`);
  L.push(`- **محفوظ قبل الخطة:** ${compressNums(nums((v) => !!v?.pre))}`);
  L.push(`- **يحتاج تثبيتًا:** ${compressNums(nums((v) => !!v?.weak))}`);
  L.push(`- **الإحمرار المحفوظ:** ${compressNums(RED.filter((x) => isDone(state.verses[x.id])).map((x) => x.n))}`);
  L.push('');

  L.push('## الملاحظات', '');
  if (!state.notes.length) L.push('لا توجد ملاحظات.');
  for (const n of state.notes) L.push(`- **${esc(noteTargetLabel(n))}:** ${esc(n.text.replace(/\n+/g, ' '))}`);
  L.push('');

  L.push('## سجل المراجعة', '');
  const rev = new Map<Day, number>();
  for (const e of state.events) if (e.t === 'review') rev.set(e.d, (rev.get(e.d) ?? 0) + e.ids.length);
  if (!rev.size) L.push('لا توجد مراجعات مسجلة.');
  else {
    L.push('| اليوم | عدد الأبيات المراجعة |', '|---|---|');
    [...rev.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).forEach(([d, n]) => L.push(`| ${fmtGreg(d, true)} | ${n} |`));
  }
  L.push('');

  const json = JSON.stringify(state);
  const env: BackupEnvelope = {
    format: 'rahlati-backup', schemaVersion: SCHEMA_VERSION, poemVersion: poem.poemVersion, exportedAt: nowISO,
    checksum: 'sha256:' + sha256Hex(json), state,
  };
  L.push('---', '', '## بيانات الاستعادة', '', 'الكتلة التالية تستعملها المنصة لاستعادة حالتك كاملة. لا تعدّلها يدويًا.', '');
  L.push(BEGIN, '```json', JSON.stringify(env, null, 1), '```', END, '');
  return L.join('\n');
}

export function noteTargetLabel(n: Note): string {
  const { type, key } = n.target;
  if (type === 'verse') return `البيت ${itemLabel(key)}`;
  if (type === 'bab') { const b = BABS.find((x) => x.key === key); return b ? `باب: ${b.title}` : 'باب'; }
  if (type === 'day') return isDay(key) ? `ورد ${fmtGreg(key)}` : 'ورد';
  return 'عامة';
}

// ---------------- الاستيراد ----------------

export interface ImportPreview {
  ok: boolean;
  errors: string[];
  warnings: string[];
  state?: AppState;
  info?: { name: string; memorized: number; mastered: number; notes: number; events: number; exportedAt: string; poemVersion: string; schemaVersion: number };
}

export function parseImport(text: string): ImportPreview {
  const errors: string[] = [], warnings: string[] = [];
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, errors: ['حجم الملف أكبر من المعقول لملف إنجاز.'], warnings };
  const b = text.indexOf(BEGIN), e = text.indexOf(END);
  if (b < 0 || e < 0 || e < b) return { ok: false, errors: ['لم يُعثر على كتلة بيانات الاستعادة في الملف. تأكد أنه ملف صدّرته المنصة.'], warnings };
  const block = text.slice(b + BEGIN.length, e);
  const m = block.match(/```json\s*([\s\S]*?)```/);
  if (!m) return { ok: false, errors: ['كتلة البيانات غير مكتملة.'], warnings };
  let env: unknown;
  try { env = JSON.parse(m[1]); } catch { return { ok: false, errors: ['بيانات الاستعادة ليست JSON صالحًا (ربما عُدّل الملف).'], warnings }; }
  if (!isObj(env) || env.format !== 'rahlati-backup') return { ok: false, errors: ['صيغة الملف غير معروفة.'], warnings };
  if (typeof env.schemaVersion !== 'number') return { ok: false, errors: ['رقم إصدار البيانات مفقود.'], warnings };
  if (env.schemaVersion > SCHEMA_VERSION) return { ok: false, errors: [`الملف من إصدار أحدث للمنصة (${env.schemaVersion}). حدّث الصفحة ثم أعد المحاولة.`], warnings };
  if (!isObj(env.state)) return { ok: false, errors: ['لا توجد حالة في الملف.'], warnings };
  const rawJson = JSON.stringify(env.state);
  if (typeof env.checksum !== 'string' || env.checksum !== 'sha256:' + sha256Hex(rawJson)) {
    errors.push('بصمة التحقق لا تطابق البيانات؛ يبدو أن الملف عُدّل أو تلف.');
    return { ok: false, errors, warnings };
  }
  if (env.poemVersion !== poem.poemVersion) warnings.push('الملف صُدِّر من نسخة مختلفة من نص المنظومة. ستُستعاد الأبيات بمعرّفاتها الثابتة، وتُتجاهل المعرّفات غير الموجودة.');
  const migrated = migrate(env.state as Record<string, unknown>, env.schemaVersion);
  const st = sanitizeState(migrated, warnings);
  if (!st) return { ok: false, errors: ['بنية البيانات غير صالحة.'], warnings };
  const memorized = MAIN.filter((x) => isDone(st.verses[x.id])).length;
  return {
    ok: true, errors, warnings, state: st,
    info: {
      name: st.profile?.name ?? '—', memorized, mastered: MAIN.filter((x) => st.verses[x.id]?.st === 3).length,
      notes: st.notes.length, events: st.events.length, exportedAt: String(env.exportedAt ?? ''), poemVersion: String(env.poemVersion), schemaVersion: env.schemaVersion,
    },
  };
}

/** ترحيل الإصدارات الأقدم (لا يوجد قبل 1 حاليًا) */
export function migrate(s: Record<string, unknown>, from: number): Record<string, unknown> {
  let out = { ...s };
  if (from < 1) out = { ...out, schemaVersion: 1 };
  return out;
}

function isObj(x: unknown): x is Record<string, any> { return typeof x === 'object' && x !== null && !Array.isArray(x); }
const clamp = (n: unknown, a: number, b: number, d: number) => (typeof n === 'number' && isFinite(n) ? Math.min(b, Math.max(a, n)) : d);
const str = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');

export function sanitizeState(s: Record<string, any>, warnings: string[] = []): AppState | null {
  if (!isObj(s)) return null;
  const known = (id: unknown): id is string => typeof id === 'string' && byId.has(id);
  let dropped = 0;

  const profile = isObj(s.profile) && typeof s.profile.name === 'string' && s.profile.name.trim()
    ? { name: str(s.profile.name, 80).trim(), createdAt: str(s.profile.createdAt, 40) || new Date().toISOString() } : null;

  const se = isObj(s.settings) ? s.settings : {};
  const rv = isObj(se.review) ? se.review : {};
  // واجهة الكثافة العالية (ui 2): إعدادات الإصدار الأول للمسافات تُستبدل بالقيم المضغوطة الجديدة
  const v2 = se.ui === 2;
  const settings: Settings = {
    fontScale: clamp(se.fontScale, FONT_MIN, FONT_MAX, DEFAULT_SETTINGS.fontScale),
    lineHeight: v2 ? clamp(se.lineHeight, 1.4, 3.2, DEFAULT_SETTINGS.lineHeight) : DEFAULT_SETTINGS.lineHeight,
    gap: v2 ? clamp(se.gap, 0, 3, DEFAULT_SETTINGS.gap) : DEFAULT_SETTINGS.gap,
    theme: ['auto', 'light', 'dark'].includes(se.theme) ? se.theme : 'auto',
    startCal: se.startCal === 'g' ? 'g' : 'h',
    includeRed: !!se.includeRed,
    respectBab: !!se.respectBab,
    layout: se.layout === 'stacked' || se.layout === 'side' ? se.layout : 'auto',
    navPinned: se.navPinned !== false,
    ui: 2,
    review: { enabled: rv.enabled !== false, recentDays: Math.round(clamp(rv.recentDays, 1, 60, 7)), cycleDays: Math.round(clamp(rv.cycleDays, 3, 365, 30)) },
  };

  const ex = isObj(s.exclusions) ? s.exclusions : {};
  const exclusions = {
    weekdays: Array.isArray(ex.weekdays) ? [...new Set(ex.weekdays.filter((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))] as number[] : [],
    dates: Array.isArray(ex.dates) ? [...new Set(ex.dates.filter(isDay))] as Day[] : [],
    ranges: Array.isArray(ex.ranges) ? ex.ranges.filter((r: any) => isObj(r) && isDay(r.from) && isDay(r.to) && r.from <= r.to).map((r: any) => (str(r.label, 60) ? { from: r.from, to: r.to, label: str(r.label, 60) } : { from: r.from, to: r.to })) : [],
  };

  let plan: Plan | null = null;
  if (isObj(s.plan) && Array.isArray(s.plan.days) && isDay(s.plan.start)) {
    const days = s.plan.days.filter((d: any) => isObj(d) && isDay(d.date) && Array.isArray(d.ids)).map((d: any) => {
      const ids = d.ids.filter(known); dropped += d.ids.length - ids.length; return { date: d.date as Day, ids };
    }).filter((d: any) => d.ids.length);
    plan = {
      mode: s.plan.mode === 'date' ? 'date' : 'daily', daily: Math.round(clamp(s.plan.daily, 1, 889, 5)),
      start: s.plan.start, createdAt: str(s.plan.createdAt, 40),
      respectBab: !!s.plan.respectBab, includeRed: !!s.plan.includeRed, days,
    };
    if (isDay(s.plan.target)) plan.target = s.plan.target;
  }

  const verses: Record<string, VerseState> = {};
  if (isObj(s.verses)) for (const [id, v] of Object.entries(s.verses)) {
    if (!known(id)) { dropped++; continue; }
    if (!isObj(v) || ![0, 1, 2, 3].includes(v.st)) continue;
    const o: VerseState = { st: v.st as Status };
    if (v.weak) o.weak = true;
    if (isDay(v.at)) o.at = v.at;
    if (isDay(v.mAt)) o.mAt = v.mAt;
    if (v.pre) o.pre = true;
    if (Number.isInteger(v.rv) && v.rv > 0) o.rv = Math.min(v.rv, 1e6);
    if (isDay(v.lastRv)) o.lastRv = v.lastRv;
    verses[id] = o;
  }

  const TYPES = ['status', 'review', 'weak', 'note', 'plan', 'import', 'undo', 'pre', 'settings', 'exclusions'];
  const events: LogEvent[] = Array.isArray(s.events) ? s.events.slice(0, 500000).filter((e: any) => isObj(e) && TYPES.includes(e.t) && isDay(e.d) && Array.isArray(e.ids)).map((e: any) => ({
    id: str(e.id, 40) || Math.random().toString(36).slice(2), t: e.t, ids: e.ids.filter(known), d: e.d, ts: str(e.ts, 40),
    ...(Number.isInteger(e.from) ? { from: e.from } : {}), ...(Number.isInteger(e.to) ? { to: e.to } : {}),
    ...(isObj(e.meta) ? { meta: JSON.parse(JSON.stringify(e.meta)) } : {}),
  })) : [];

  const notes: Note[] = Array.isArray(s.notes) ? s.notes.filter((n: any) => isObj(n) && isObj(n.target) && typeof n.text === 'string' && ['verse', 'bab', 'day', 'general'].includes(n.target.type)).map((n: any) => ({
    id: str(n.id, 40) || Math.random().toString(36).slice(2), target: { type: n.target.type, key: str(n.target.key, 40) },
    text: str(n.text, 5000), createdAt: str(n.createdAt, 40), updatedAt: str(n.updatedAt, 40),
  })) : [];

  const last = isObj(s.last) && known(s.last.id) ? { id: s.last.id } : null;
  if (dropped) warnings.push(`تُجوهلت ${dropped} إشارة إلى أبيات غير موجودة في هذه النسخة.`);
  const out: AppState = { schemaVersion: SCHEMA_VERSION, poemVersion: poem.poemVersion, profile, settings, exclusions, plan, verses, events, notes, last };
  if (str(s.lastExportAt, 40)) out.lastExportAt = str(s.lastExportAt, 40);
  if (isDay(s.lateDismissedOn)) out.lateDismissedOn = s.lateDismissedOn;
  return out;
}
