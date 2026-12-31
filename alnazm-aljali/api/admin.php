<?php
declare(strict_types=1);
// لوحة مدير بسيطة: قائمة الطلاب وتعيين كلمة سر مؤقتة مع إجبار تغييرها.
// الدخول بكلمة سر المدير (تجزئتها في private/config.php على الخادم فقط).
require __DIR__ . '/lib.php';
session_name('jly_admin');
session_start();
$cfg = null; $store = null; $fatal = null;
try { $cfg = load_config(); $store = make_store($cfg); } catch (Throwable $e) { $fatal = 'الخدمة غير مهيأة: أنشئ private/config.php على الخادم.'; }
$msg = null;
if (!$fatal && $_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!hash_equals((string)($_SESSION['csrf'] ?? ''), (string)($_POST['csrf'] ?? ''))) {
        $msg = 'انتهت الجلسة، حدّث الصفحة.';
    } elseif (isset($_POST['login'])) {
        if (password_verify((string)($_POST['password'] ?? ''), (string)($cfg['admin_pass_hash'] ?? ''))) $_SESSION['admin'] = true;
        else $msg = 'كلمة السر غير صحيحة.';
    } elseif (!empty($_SESSION['admin']) && isset($_POST['reset'])) {
        $uid = (int)$_POST['user_id']; $temp = (string)$_POST['temp'];
        if (strlen($temp) < 8) $msg = 'الكلمة المؤقتة 8 أحرف على الأقل.';
        else {
            $store->updateUser($uid, ['pass_hash'=>password_hash($temp, PASSWORD_ARGON2ID),'must_change'=>1]);
            $store->deleteUserSessions($uid);
            $msg = 'عُيّنت الكلمة المؤقتة، وسيُجبر الطالب على تغييرها عند دخوله.';
        }
    } elseif (isset($_POST['logout'])) { $_SESSION = []; session_destroy(); }
}
$_SESSION['csrf'] = $_SESSION['csrf'] ?? bin2hex(random_bytes(16));
$h = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
header('Cache-Control: no-store');
?>
<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>إدارة حسابات النظم الجلي</title>
<style>body{font-family:Tajawal,system-ui,sans-serif;margin:24px;background:#faf7f0;color:#222}table{border-collapse:collapse;width:100%;background:#fff}td,th{border:1px solid #ddd;padding:8px;text-align:right}input,button{padding:8px;font:inherit}.msg{background:#fff3cd;padding:10px;border-radius:8px}</style>
</head><body>
<h1>إدارة حسابات «رحلتي مع النظم الجلي»</h1>
<?php if ($fatal): ?><p class="msg"><?= $h($fatal) ?></p>
<?php elseif (empty($_SESSION['admin'])): ?>
<?php if ($msg): ?><p class="msg"><?= $h($msg) ?></p><?php endif; ?>
<form method="post"><input type="hidden" name="csrf" value="<?= $h($_SESSION['csrf']) ?>">
<label>كلمة سر المدير <input type="password" name="password" required autocomplete="current-password"></label>
<button name="login" value="1">دخول</button></form>
<?php else: ?>
<?php if ($msg): ?><p class="msg"><?= $h($msg) ?></p><?php endif; ?>
<form method="post" style="margin-bottom:12px"><input type="hidden" name="csrf" value="<?= $h($_SESSION['csrf']) ?>">
<button name="logout" value="1">خروج</button></form>
<table><tr><th>الاسم</th><th>اسم المستخدم</th><th>الجوال</th><th>البريد</th><th>آخر دخول</th><th>كلمة مؤقتة</th></tr>
<?php foreach ($store->listUsers() as $u): ?>
<tr><td><?= $h($u['full_name']) ?></td><td><?= $h($u['username']) ?></td><td dir="ltr"><?= $h($u['phone']) ?></td>
<td><?= $h($u['email'] ?? '—') ?></td><td><?= $h($u['last_login_at'] ?? '—') ?></td>
<td><form method="post"><input type="hidden" name="csrf" value="<?= $h($_SESSION['csrf']) ?>">
<input type="hidden" name="user_id" value="<?= (int)$u['id'] ?>">
<input name="temp" minlength="8" required placeholder="كلمة مؤقتة" autocomplete="off">
<button name="reset" value="1">تعيين</button></form></td></tr>
<?php endforeach; ?></table>
<?php endif; ?></body></html>
