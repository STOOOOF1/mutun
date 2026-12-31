// يحلّل ملف المنظومة ويولّد src/data/poem.json و docs/SOURCE_REPORT.md
// يفشل (exit 1) إن لم تتحقق شروط سلامة المصدر.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'poem', 'النظم_الجلي_مع_الإحمرار.md');
const OUT = join(root, 'src', 'data', 'poem.json');
const REPORT = join(root, 'docs', 'SOURCE_REPORT.md');

const raw = readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n');
const lines = raw.split('\n');

const errors = [];
const warnings = [];

const sections = [];
const items = [];
const notes = [];
const appendix = { title: '', subtitle: '', intro: '', items: [], extraTitle: '', extraIntro: '', notes: [] };

let title = '';
const meta = {};
let mode = 'head';
let sec = -1;
let bab = -1;
let appSub = '';
let lastId = null;

function splitVerse(text, lineNo) {
  const parts = text.split('⁂');
  if (parts.length !== 2) {
    errors.push(`السطر ${lineNo}: يجب أن يحتوي البيت على علامة ⁂ واحدة (وُجد ${parts.length - 1}).`);
    return [text.trim(), ''];
  }
  return [parts[0].trim(), parts[1].trim()];
}

lines.forEach((line, i) => {
  const lineNo = i + 1;
  const t = line.trim();
  if (!t) return;

  if (mode === 'head') {
    if (t.startsWith('# ') && !title) { title = t.slice(2).trim(); return; }
    const m = t.match(/^- \*\*(.+?):\*\*\s*(.+)$/);
    if (m) { meta[m[1]] = m[2]; return; }
    if (t.startsWith('## ')) mode = 'body'; else return;
  }

  if (t === '---') { mode = 'appendix'; return; }

  if (t.startsWith('## ')) {
    const h = t.slice(3).trim();
    if (mode === 'appendix' || h === 'ملحق') { mode = 'appendix'; return; }
    sections.push({ id: `s${sections.length + 1}`, title: h, babs: [] });
    sec = sections.length - 1; bab = -1;
    return;
  }
  if (t.startsWith('### ')) {
    const h = t.slice(4).trim();
    if (mode === 'appendix') {
      if (!appendix.title) { appendix.title = h; appSub = 'jiwar'; }
      else { appendix.extraTitle = h; appSub = 'extra'; }
      return;
    }
    if (sec < 0) { errors.push(`السطر ${lineNo}: باب قبل أي قسم.`); return; }
    const s = sections[sec];
    s.babs.push({ id: `${s.id}b${s.babs.length + 1}`, title: h });
    bab = s.babs.length - 1;
    return;
  }

  if (mode === 'body') {
    let m = t.match(/^(\d+)\.\s+(.+)$/);
    if (m) {
      const n = +m[1];
      const [sadr, ajz] = splitVerse(m[2], lineNo);
      if (sec < 0) errors.push(`السطر ${lineNo}: بيت ${n} خارج أي قسم.`);
      const id = `v${String(n).padStart(3, '0')}`;
      items.push({ id, kind: 'v', n, sadr, ajz, sec, bab });
      lastId = id;
      return;
    }
    m = t.match(/^>\s*\[إحمرار\s+(\d+)\]\s+(.+)$/);
    if (m) {
      const n = +m[1];
      const [sadr, ajz] = splitVerse(m[2], lineNo);
      const id = `r${String(n).padStart(2, '0')}`;
      items.push({ id, kind: 'r', n, sadr, ajz, sec, bab, after: lastId });
      return;
    }
    if (t === '>') return;
    m = t.match(/^\*ملاحظة:\s*(.+)\*$/);
    if (m) { notes.push({ afterId: lastId, text: m[1].trim() }); return; }
    warnings.push(`السطر ${lineNo}: سطر غير معروف في المتن تُرك دون إدخال: «${t.slice(0, 60)}»`);
    return;
  }

  if (mode === 'appendix') {
    let m = t.match(/^>\s*\[(\d+)\]\s+(.+)$/);
    if (m) {
      const [sadr, ajz] = splitVerse(m[2], lineNo);
      appendix.items.push({ id: `a${m[1]}`, kind: 'a', n: +m[1], sadr, ajz });
      return;
    }
    if (t === '>') return;
    m = t.match(/^>\s+(.+)$/);
    if (m && appSub === 'extra') {
      const [sadr, ajz] = splitVerse(m[1], lineNo);
      appendix.items.push({ id: `a${appendix.items.length + 1}`, kind: 'a', n: 0, sadr, ajz, extra: true, relatedTo: 'v178' });
      return;
    }
    m = t.match(/^\*ملاحظة:\s*(.+)\*$/);
    if (m) { appendix.notes.push(m[1].trim()); return; }
    m = t.match(/^\*(.+)\*$/);
    if (m && appSub === 'jiwar' && !appendix.subtitle) { appendix.subtitle = m[1].trim(); return; }
    if (appSub === 'jiwar') appendix.intro = (appendix.intro ? appendix.intro + ' ' : '') + t;
    else if (appSub === 'extra') appendix.extraIntro = (appendix.extraIntro ? appendix.extraIntro + ' ' : '') + t;
  }
});

// ---------- التحقق ----------
const vs = items.filter((x) => x.kind === 'v');
const rs = items.filter((x) => x.kind === 'r');
function checkSeq(arr, expected, label) {
  if (arr.length !== expected) errors.push(`${label}: العدد ${arr.length} والمتوقع ${expected}.`);
  const seen = new Set();
  arr.forEach((x, i) => {
    if (seen.has(x.n)) errors.push(`${label}: تكرار الرقم ${x.n}.`);
    seen.add(x.n);
    if (x.n !== i + 1) errors.push(`${label}: انقطاع في التسلسل عند ${x.n} (المتوقع ${i + 1}).`);
  });
}
checkSeq(vs, 889, 'أبيات النظم');
checkSeq(rs, 74, 'أبيات الإحمرار');
items.forEach((x) => {
  if (x.sec < 0) errors.push(`${x.id}: غير مرتبط بقسم.`);
  if (!x.sadr || !x.ajz) errors.push(`${x.id}: صدر أو عجز فارغ.`);
  const stars = ((x.sadr + x.ajz).match(/\*\*/g) || []).length;
  if (stars % 2) errors.push(`${x.id}: علامات ** غير متوازنة.`);
});
rs.forEach((x) => { if (!x.after) errors.push(`${x.id}: لا يسبقه بيت من النظم.`); });
if (appendix.items.filter((a) => !a.extra).length !== 7) errors.push('الملحق: المتوقع 7 أبيات في أحكام الجوار.');
if (appendix.items.filter((a) => a.extra).length !== 1) errors.push('الملحق: المتوقع بيت واحد زاده الناظم.');

const canonical = JSON.stringify([...items, ...appendix.items].map((x) => [x.id, x.sadr, x.ajz]));
const hash = createHash('sha256').update(canonical).digest('hex');
const poemVersion = `nazm-jali-ihmirar-${hash.slice(0, 16)}`;

function compress(nums) {
  if (!nums.length) return '—';
  const out = []; let a = nums[0], b = nums[0];
  for (const n of nums.slice(1)) { if (n === b + 1) b = n; else { out.push(a === b ? `${a}` : `${a}–${b}`); a = b = n; } }
  out.push(a === b ? `${a}` : `${a}–${b}`);
  return out.join('، ');
}
const stripBold = (s) => s.replace(/\*\*/g, '');
const enjambed = vs.filter((x) => /ـ$/.test(stripBold(x.sadr)) || /^ـ/.test(stripBold(x.ajz))).map((x) => x.n);
const boldCount = items.reduce((a, x) => a + ((x.sadr + x.ajz).match(/\*\*/g) || []).length / 2, 0);
const noBab = vs.filter((x) => x.bab < 0).map((x) => x.n);

const report = `# تقرير فحص مصدر المنظومة

- الملف: \`poem/النظم_الجلي_مع_الإحمرار.md\`
- بصمة النسخة (poemVersion): \`${poemVersion}\`
- SHA-256 الكامل لنص الأبيات: \`${hash}\`
- تاريخ التوليد: ${new Date().toISOString()}

## النتيجة: ${errors.length ? '❌ فشل' : '✅ سليم'}

| الفحص | النتيجة |
|---|---|
| أبيات النظم | ${vs.length} (المتوقع 889) — تسلسل ${errors.some((e) => e.startsWith('أبيات النظم')) ? 'به خلل' : 'سليم بلا تكرار ولا فجوة'} |
| أبيات الإحمرار | ${rs.length} (المتوقع 74) — تسلسل ${errors.some((e) => e.startsWith('أبيات الإحمرار')) ? 'به خلل' : 'سليم'} |
| الأقسام (##) | ${sections.length} |
| الأبواب (###) | ${sections.reduce((a, s) => a + s.babs.length, 0)} |
| أبيات النظم الواقعة تحت قسم مباشرة دون باب | ${noBab.length} (${compress(noBab)}) |
| أبيات الملحق | ${appendix.items.length} (7 في أحكام الجوار + 1 زيادة الناظم) |
| ملاحظات تحريرية في المتن | ${notes.length} |
| مواضع «أصول المسائل» (نص عريض) | ${boldCount} |
| أبيات تتصل فيها الكلمة بين الشطرين (تطويل) | ${enjambed.length} |
| كل بيت يحتوي على ⁂ واحدة | ${errors.some((e) => e.includes('⁂')) ? 'لا' : 'نعم'} |

## الأخطاء
${errors.length ? errors.map((e) => `- ${e}`).join('\n') : '- لا يوجد.'}

## تنبيهات
${warnings.length ? warnings.map((e) => `- ${e}`).join('\n') : '- لا يوجد.'}

## ملاحظات على المصدر (لم يُغيَّر النص)
${notes.map((n) => `- بعد ${n.afterId}: ${n.text}`).join('\n')}
${appendix.notes.map((n) => `- في الملحق: ${n}`).join('\n')}
- الأقسام التي لا أبواب تحتها أو تبدأ بأبيات قبل أول باب: تُعرض أبياتها تحت اسم القسم مباشرة.
- التشكيل محفوظ كما ورد ولم يُوحَّد.
- البحث يستخدم نسخة مطبّعة منفصلة، والعرض بالنص الأصلي دائمًا.
`;

mkdirSync(dirname(OUT), { recursive: true });
mkdirSync(dirname(REPORT), { recursive: true });
writeFileSync(REPORT, report);

if (errors.length) {
  console.error('فشل فحص المصدر:\n' + errors.join('\n'));
  process.exit(1);
}

const data = { poemVersion, title, meta, sections, items, notes, appendix };
writeFileSync(OUT, JSON.stringify(data));
console.log(`✓ poem.json: ${vs.length} بيتًا + ${rs.length} إحمرار + ${appendix.items.length} ملحق — ${poemVersion}`);
if (warnings.length) console.warn(warnings.join('\n'));
