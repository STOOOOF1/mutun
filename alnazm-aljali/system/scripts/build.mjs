// البناء: يولّد بيانات المنظومة ويتحقق منها، ثم يحزم التطبيق بـ esbuild.
//  - dist/            نسخة الاستضافة الثابتة (Netlify) مع PWA.
//  - dist-single/     صفحة واحدة مكتفية بذاتها (الخطوط والشيفرة مضمّنة).
// الاستخدام: node scripts/build.mjs [--serve]
import { build, context } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const serve = process.argv.includes('--serve');
// قناة الإصدار: stable (افتراضي) أو beta — من متغير البيئة APP_CHANNEL
const CHANNEL = process.env.APP_CHANNEL === 'beta' ? 'beta' : 'stable';
const IS_BETA = CHANNEL === 'beta';
const PKG = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
function buildCommit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 12);
  try { return execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(); }
  catch { return 'غير معروف'; }
}
const BUILD = { version: PKG.version, channel: CHANNEL, commit: buildCommit(), date: new Date().toISOString().slice(0, 10) };
const DEFINES = {
  __APP_CHANNEL__: JSON.stringify(CHANNEL),
  __APP_VERSION__: JSON.stringify(BUILD.version),
  __BUILD_COMMIT__: JSON.stringify(BUILD.commit),
  __BUILD_DATE__: JSON.stringify(BUILD.date),
};
const DIST = join(root, 'dist');
const SINGLE = join(root, 'dist-single');

execFileSync(process.execPath, [join(root, 'scripts', 'parse-poem.mjs')], { stdio: 'inherit' });

const common = {
  entryPoints: [join(root, 'src', 'main.tsx')],
  bundle: true,
  jsx: 'automatic',
  target: ['es2020'],
  loader: { '.woff': 'file', '.json': 'json' },
  logLevel: 'warning',
  legalComments: 'none',
  charset: 'utf8',
};

const TITLE = IS_BETA ? 'رحلتي مع النظم الجلي — إصدار تجريبي' : 'رحلتي مع النظم الجلي';
const SEARCH = 'تطبيق لحفظ منظومة النظم الجلي في الفقه الحنبلي ومراجعتها: عرض المنظومة كاملة أو بابًا بابًا، وخطة حفظ مرنة بتقويم هجري وميلادي، وتسجيل الحفظ والمراجعة والملاحظات. واجهة تطبيق عربية بقائمة تبويبات جانبية تُظهر وتُخفى، وخط أميري يكبَّر ويصغَّر، وزخارف هندسية هادئة. يشبه دفتر الورد ومتابعة حفظ المتون.';
const DESC = 'منصة لحفظ منظومة النظم الجلي في الفقه الحنبلي ومراجعتها بخطة مرنة وتقويم هجري وميلادي.';

function htmlDoc(css, js) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${TITLE}</title>
<meta name="description" content="${DESC}">${IS_BETA ? '\n<meta name="robots" content="noindex,nofollow">' : ''}
<meta name="theme-color" content="#173B60">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${IS_BETA ? 'النظم الجلي تجريبي' : 'النظم الجلي'}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon-192.png">
<link rel="preload" href="fonts/Amiri-Regular.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="${css}">
</head>
<body>
<div id="root"></div>
<noscript>يحتاج هذا التطبيق إلى تفعيل JavaScript.</noscript>
<script src="${js}"></script>
</body>
</html>
`;
}

async function buildDist() {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(join(DIST, 'assets'), { recursive: true });
  cpSync(join(root, 'public'), DIST, { recursive: true });
  if (IS_BETA) {
    const mf = join(DIST, 'manifest.webmanifest');
    const m = JSON.parse(readFileSync(mf, 'utf8'));
    m.name = 'رحلتي مع النظم الجلي — إصدار تجريبي';
    m.short_name = 'النظم الجلي تجريبي';
    writeFileSync(mf, JSON.stringify(m, null, 2) + '\n');
  }
  const poemVersion = JSON.parse(readFileSync(join(root, 'src', 'data', 'poem.json'), 'utf8')).poemVersion;
  writeFileSync(join(DIST, 'version.json'), JSON.stringify({ ...BUILD, poemVersion }, null, 2) + '\n');
  const r = await build({
    ...common, outdir: join(DIST, 'assets'), entryNames: 'app-[hash]', assetNames: '[name]', minify: true, metafile: true,
    format: 'iife', define: { 'process.env.NODE_ENV': '"production"', __PWA__: 'true', ...DEFINES }, external: ['../fonts/*'],
  });
  const outs = Object.keys(r.metafile.outputs).map((p) => p.replace(/^.*dist\//, ''));
  const js = outs.find((p) => p.endsWith('.js'));
  const css = outs.find((p) => p.endsWith('.css'));
  writeFileSync(join(DIST, 'index.html'), htmlDoc(css, js));
  const files = ['./', 'index.html', js, css, 'manifest.webmanifest', 'icon.svg', ...readdirSync(join(DIST, 'fonts')).filter((f) => f.endsWith('.woff')).map((f) => 'fonts/' + f)];
  const ver = createHash('sha256').update(files.join('|') + readFileSync(join(DIST, js))).digest('hex').slice(0, 10);
  const sw = readFileSync(join(root, 'scripts', 'sw.template.js'), 'utf8').replace('__VERSION__', ver).replace('__FILES__', JSON.stringify(files));
  writeFileSync(join(DIST, 'sw.js'), sw);
  return { js, css };
}

async function buildSingle() {
  rmSync(SINGLE, { recursive: true, force: true });
  mkdirSync(SINGLE, { recursive: true });
  const r = await build({
    ...common, write: false, outdir: SINGLE, minify: true, format: 'iife',
    define: { 'process.env.NODE_ENV': '"production"', __PWA__: 'false', ...DEFINES }, external: ['../fonts/*'],
  });
  let js = '', css = '';
  for (const f of r.outputFiles) { if (f.path.endsWith('.js')) js = f.text; else if (f.path.endsWith('.css')) css = f.text; }
  css = css.replace(/url\((["']?)\.\.\/fonts\/([\w-]+\.woff)\1\)/g, (_, q, name) => {
    const b64 = readFileSync(join(root, 'public', 'fonts', name)).toString('base64');
    return `url(data:font/woff;base64,${b64})`;
  });
  js = js.replace(/<\/script/gi, '<\\/script');
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${TITLE}</title><meta name="claude:search" content="${SEARCH}"><meta name="claude:viewport-fit-sides" content="cover"><style>${css}</style>`;
  const doc = `<!DOCTYPE html><html lang="ar" dir="rtl"><head>${head}</head><body><div id="root"></div><script>${js}</script></body></html>`;
  writeFileSync(join(SINGLE, 'index.html'), doc);
}

if (serve) {
  await buildDist();
  const ctx = await context({ ...common, outdir: join(DIST, 'assets'), entryNames: 'app-dev', format: 'iife', define: { 'process.env.NODE_ENV': '"development"', __PWA__: 'false', ...DEFINES }, external: ['../fonts/*'] });
  writeFileSync(join(DIST, 'index.html'), htmlDoc('assets/app-dev.css', 'assets/app-dev.js'));
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: DIST, port: 5173 });
  console.log(`\n  ▶ http://localhost:${port}\n`);
} else {
  const d = await buildDist();
  await buildSingle();
  console.log(`✓ dist/ (${d.js}) و dist-single/index.html — القناة: ${CHANNEL}، الإصدار: ${BUILD.version}، الالتزام: ${BUILD.commit}`);
}
