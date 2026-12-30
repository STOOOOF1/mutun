<?php
// تثبيت النظام مرة واحدة: ينشئ الجداول وحساب المدير ويستورد تعليقاته، ثم يقفل نفسه.
declare(strict_types=1);
require __DIR__ . '/private/lib.php';
header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-store'); header("Content-Security-Policy: default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; form-action 'self'; frame-ancestors 'none'"); header('X-Frame-Options: DENY');
$h = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES); $err = ''; $done = ''; $lock = STORE . '/installed.lock'; $f = $_POST;
function page(string $body): never { echo '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تثبيت متون</title><link rel="stylesheet" href="system/ui.css"></head><body class="plain"><main class="card"><h1>تثبيت النظام</h1>' . $body . '</main></body></html>'; exit; }
if (is_file($lock)) { http_response_code(403); page('<p>النظام مثبّت، وصفحة التثبيت مقفلة. احذف الملف <code>install.php</code> من الاستضافة.</p><p><a href="system/">افتح النظام</a></p>'); }
if (cfg('__missing')) page('<p>انسخ الملف <code>private/config.sample.php</code> باسم <code>private/config.php</code> واملأ بياناته، ثم حدّث هذه الصفحة.</p>');
if (strlen((string)cfg('install_key')) < 16) page('<p>اكتب في <code>private/config.php</code> قيمة <code>install_key</code> من ١٦ حرفًا فأكثر، ثم حدّث الصفحة.</p>');
if (cfg('https_only') && !is_https()) page('<p>افتح هذه الصفحة عبر https.</p>');
if (!is_writable(STORE)) page('<p>المجلد <code>private/storage</code> غير قابل للكتابة. عدّل صلاحيته إلى 750 أو 770 ثم حدّث الصفحة.</p>');
try { db(); if (val("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='users'") && val("SELECT COUNT(*) FROM users WHERE role='admin'")) { file_put_contents($lock, now()); page('<p>في القاعدة حساب مدير من قبل، فأُقفل التثبيت. <a href="system/">افتح النظام</a></p>'); } }
catch (PDOException $e) { log_error('install: ' . $e->getMessage()); page('<p>تعذّر الاتصال بقاعدة البيانات. راجع بياناتها في <code>private/config.php</code>. والتفاصيل في سجل الأخطاء.</p>'); }
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  try {
    $s = fn($k, $m = 190) => str_in($f, $k, $m);
    if (!hash_equals((string)cfg('install_key'), (string)($f['key'] ?? ''))) { sleep(2); fail('key', 'مفتاح التثبيت غير صحيح.'); }
    $n = $s('name', 80); $u = $s('username', 60); $e = $s('email'); $ph = check_phone($s('phone', 40)); $p = (string)($f['password'] ?? ''); if ($n === '') fail('name', 'اكتب الاسم الظاهر.');
    check_username($u); check_email($e); check_pass($p); if ($p !== ($f['password2'] ?? '')) fail('p', 'كلمتا السر غير متطابقتين.');
    $notes = []; $up = $_FILES['notes'] ?? null;
    if ($up && $up['error'] !== UPLOAD_ERR_NO_FILE) {
      if ($up['error'] !== UPLOAD_ERR_OK || $up['size'] > 5000000) fail('file', 'تعذّر رفع ملف التعليقات.');
      $j = json_decode((string)file_get_contents($up['tmp_name']), true); if (!is_array($j['notes'] ?? null)) fail('file', 'ملف التعليقات غير صحيح. المطلوب ملف نسخة احتياطية (backup.json).');
      foreach ($j['notes'] as $x) if (is_string($x['body'] ?? null) && is_array(json_decode($x['body'], true, 200))) $notes[] = [mb_substr((string)($x['title'] ?? ''), 0, 300), $x['body'], (int)($x['updated'] ?? 0)];
    }
    foreach (explode(";\n", preg_replace('/^--.*$/m', '', (string)file_get_contents(__DIR__ . '/private/schema.sql'))) as $q) if (trim($q) !== '') db()->exec($q);
    $v = save_privacy(); db()->beginTransaction();
    q("INSERT INTO users (display_name,username,username_key,email,email_key,phone,pass_hash,role,privacy_version,privacy_at,created_at,rev) VALUES (?,?,?,?,?,?,?,'admin',?,?,?,?)", [$n, $u, name_key($u), $e, mb_strtolower($e), $ph, hash_pass($p), $v, now(), now(), count($notes)]);
    $id = (int)db()->lastInsertId();
    foreach ($notes as $i => $x) q('INSERT INTO notes (user_id,id,title,body,updated,rev,created_at,changed_at) VALUES (?,?,?,?,?,?,?,?)', [$id, 'import' . ($i + 1), $x[0], $x[1], $x[2], $i + 1, now(), now()]);
    db()->commit(); file_put_contents($lock, now()); @unlink(__FILE__);
    page('<p>تم التثبيت، وأُنشئ حساب المدير' . ($notes ? '، واستُوردت ' . count($notes) . ' تعليقات إلى حسابه' : '') . '.</p>' . (is_file(__FILE__) ? '<p>احذف الآن الملف <code>install.php</code> من الاستضافة.</p>' : '') . '<p><a class="btn" href="system/login.html">تسجيل الدخول</a></p>');
  } catch (ApiError $x) { $err = $x->getMessage(); }
  catch (Throwable $x) { if (db()->inTransaction()) db()->rollBack(); log_error('install: ' . $x->getMessage()); $err = 'حدث خطأ أثناء التثبيت. راجع private/storage/error-log.php'; }
}
$i = fn($k, $l, $t = 'text', $x = '') => "<label>$l<input name=\"$k\" type=\"$t\" value=\"" . ($t === 'password' ? '' : $h(is_string($f[$k] ?? null) ? $f[$k] : '')) . "\" required $x></label>";
page(($err ? '<p class="err" role="alert">' . $h($err) . '</p>' : '') . '<form method="post" enctype="multipart/form-data">' . $i('key', 'مفتاح التثبيت (install_key من ملف الإعدادات)', 'password') . '<h2>حساب المدير</h2>' . $i('name', 'الاسم الظاهر') . $i('username', 'اسم المستخدم', 'text', 'dir="ltr" autocapitalize="none"') . $i('email', 'البريد الإلكتروني', 'email', 'dir="ltr"') . $i('phone', 'رقم الجوال', 'tel', 'dir="ltr"') . $i('password', 'كلمة السر (٨ أحرف فأكثر)', 'password', 'minlength="8"') . $i('password2', 'تأكيد كلمة السر', 'password') . '<label>تعليقات المدير السابقة (ملف backup.json، اختياري)<input type="file" name="notes" accept=".json,application/json"></label><button class="btn">تثبيت</button></form>');
