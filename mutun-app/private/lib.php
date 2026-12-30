<?php
// الدوال المشتركة: الإعدادات، والقاعدة، والجلسات، والحماية، والسجل.
declare(strict_types=1);
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('zend.exception_ignore_args', '1');
const STORE = __DIR__ . '/storage';

class ApiError extends Exception {
  public function __construct(public string $slug, string $message, public int $http = 400, public array $extra = []) { parent::__construct($message); }
}
function fail(string $slug, string $msg, int $http = 400, array $extra = []): never { throw new ApiError($slug, $msg, $http, $extra); }

function cfg(?string $k = null): mixed {
  static $c = null;
  if ($c === null) {
    $f = __DIR__ . '/config.php';
    $c = (is_file($f) ? (array)require $f : []) + ['__missing' => !is_file($f)] + (array)require __DIR__ . '/config.sample.php';
    date_default_timezone_set((string)$c['timezone']);
  }
  return $k === null ? $c : ($c[$k] ?? null);
}
function log_error(string $m): void {
  // الامتداد php مع سطر الخروج يمنع قراءة السجل من الويب حتى لو لم تعمل ملفات .htaccess
  $f = STORE . '/error-log.php';
  if (!is_file($f) || filesize($f) > 2000000) @file_put_contents($f, "<?php exit; ?>\n");
  @file_put_contents($f, date('c') . ' ' . str_replace(["\r", "\n", '<?'], ' ', $m) . "\n", FILE_APPEND | LOCK_EX);
  @chmod($f, 0600);
}
function db(): PDO {
  static $p = null;
  if (!$p) {
    $p = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', cfg('db_host'), cfg('db_port'), cfg('db_name')), (string)cfg('db_user'), (string)cfg('db_pass'),
      [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
    $p->exec("SET time_zone='+00:00', sql_mode='STRICT_TRANS_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE,ERROR_FOR_DIVISION_BY_ZERO'");
  }
  return $p;
}
function q(string $sql, array $a = []): PDOStatement { $s = db()->prepare($sql); $s->execute($a); return $s; }
function row(string $sql, array $a = []): ?array { return q($sql, $a)->fetch() ?: null; }
function val(string $sql, array $a = []): mixed { $v = q($sql, $a)->fetchColumn(); return $v === false ? null : $v; }
function now(int $shift = 0): string { return gmdate('Y-m-d H:i:s', time() + $shift); }   // كل الأوقات في القاعدة بتوقيت UTC
function dup(PDOException $e): bool { return ($e->errorInfo[1] ?? 0) === 1062; }

/* ---------- الطلب ---------- */
function is_https(): bool { return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https' || (int)($_SERVER['SERVER_PORT'] ?? 0) === 443; }
function ip(): string {
  $ip = $_SERVER['REMOTE_ADDR'] ?? '';
  if (cfg('trust_proxy')) { $h = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? trim(explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')[0]); if (filter_var($h, FILTER_VALIDATE_IP)) $ip = $h; }
  return substr($ip, 0, 45);
}
function clean(string $s): string { return mb_check_encoding($s, 'UTF-8') ? $s : mb_convert_encoding($s, 'UTF-8', 'UTF-8'); }
function ua(): string { return mb_substr(clean((string)($_SERVER['HTTP_USER_AGENT'] ?? '')), 0, 255); }
function digits(string $s): string { return strtr($s, ['٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9','۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9']); }
/** نص من الطلب: يرفض غير النص، ويحذف محارف التحكم، ويلزم بالطول */
function str_in(array $in, string $k, int $max, bool $multi = false): string {
  $v = $in[$k] ?? '';
  if (!is_string($v)) fail('bad', 'طلب غير صحيح.');
  $v = preg_replace($multi ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u' : '/[\x00-\x1F\x7F]/u', '', $v) ?? '';
  $v = trim($v);
  if (mb_strlen($v) > $max) fail('long', 'النص أطول من المسموح (' . $max . ' حرف).');
  return $v;
}
function id_in(array $in, string $k = 'id'): string { $v = $in[$k] ?? ''; if (!is_string($v) || !preg_match('/^[A-Za-z0-9_-]{4,40}$/', $v)) fail('bad', 'معرّف غير صحيح.'); return $v; }

/* ---------- بيانات الحساب ---------- */
function name_key(string $u): string { return mb_strtolower($u, 'UTF-8'); }
function norm_phone(string $p): ?string {
  $p = preg_replace('/[\s().\-\x{200e}\x{200f}]/u', '', digits($p)) ?? '';
  if (str_starts_with($p, '00')) $p = '+' . substr($p, 2);
  if (preg_match('/^0?(5\d{8})$/', $p, $m)) return '+966' . $m[1];
  if (preg_match('/^\+?966/', $p)) return preg_match('/^\+?9660?(5\d{8})$/', $p, $m) ? '+966' . $m[1] : null;
  return preg_match('/^\+[1-9]\d{7,14}$/', $p) ? $p : null;
}
function check_username(string $u): void {
  if (!preg_match('/^[\p{L}\p{M}\p{N}_.]{3,30}$/u', $u) || mb_strlen($u) < 3) fail('username', 'اسم المستخدم من ٣ إلى ٣٠ حرفًا: حروف وأرقام ونقطة وشرطة سفلية، دون مسافات.');
  if (!preg_match('/\p{L}/u', $u)) fail('username', 'اسم المستخدم يحتاج إلى حرف واحد على الأقل.');
}
function check_email(string $e): void { if (!filter_var($e, FILTER_VALIDATE_EMAIL) || strlen($e) > 190) fail('email', 'صيغة البريد الإلكتروني غير صحيحة.'); }
function check_phone(string $p): string { return norm_phone($p) ?? fail('phone', 'رقم الجوال غير صحيح. اكتبه مثل 05xxxxxxxx، أو بالصيغة الدولية التي تبدأ بعلامة +.'); }
function check_pass(string $p): void { if (mb_strlen($p) < 8) fail('password', 'كلمة السر ٨ أحرف فأكثر.'); if (strlen($p) > 200) fail('password', 'كلمة السر طويلة جدًا.'); }
function hash_pass(string $p): string {
  // bcrypt يتجاهل ما بعد 72 بايت، فنختصر كلمة السر قبله
  return defined('PASSWORD_ARGON2ID') ? password_hash($p, PASSWORD_ARGON2ID) : password_hash(base64_encode(hash('sha384', $p, true)), PASSWORD_BCRYPT, ['cost' => 12]);
}
function verify_pass(string $p, string $h): bool { return str_starts_with($h, '$2') ? password_verify(base64_encode(hash('sha384', $p, true)), $h) : password_verify($p, $h); }
function suggest(string $u): array {
  $out = []; $b = mb_substr($u, 0, 24);
  foreach ([$b . '_' . random_int(10, 99), $b . '.' . random_int(100, 999), $b . date('y'), $b . random_int(1000, 9999)] as $c) if (!val('SELECT 1 FROM users WHERE username_key=?', [name_key($c)])) $out[] = $c;
  return array_slice(array_values(array_unique($out)), 0, 3);
}
/** يرمي رسالة واضحة إن كان أحد الحقول مستعملًا */
function check_unique(string $u, string $e, string $p, int $self = 0): void {
  if (val('SELECT 1 FROM users WHERE username_key=? AND id<>?', [name_key($u), $self])) fail('username_taken', 'اسم المستخدم مأخوذ. اختر غيره.', 409, ['suggest' => suggest($u)]);
  if (val('SELECT 1 FROM users WHERE email_key=? AND id<>?', [mb_strtolower($e), $self])) fail('email_taken', 'هذا البريد مسجّل في حساب آخر.', 409);
  if (val('SELECT 1 FROM users WHERE phone=? AND id<>?', [$p, $self])) fail('phone_taken', 'رقم الجوال هذا مسجّل في حساب آخر.', 409);
}

/* ---------- حد المحاولات: يُحتسب قبل الفحص حتى لا تتجاوزه الطلبات المتزامنة ---------- */
function throttle_hit(string $key, int $free, int $window = 3600, int $base = 30, int $max = 900): void {
  $k = hash('sha256', $key); $p = db(); $p->beginTransaction();
  try {
    q('INSERT IGNORE INTO throttle (k,hits,first_at) VALUES (?,0,?)', [$k, now()]);
    $r = row('SELECT * FROM throttle WHERE k=? FOR UPDATE', [$k]);
    if ($r['until_at'] && $r['until_at'] > now()) { $s = strtotime($r['until_at'] . ' UTC') - time(); $p->commit(); fail('wait', 'محاولات كثيرة. انتظر ' . ($s > 90 ? ceil($s / 60) . ' دقيقة' : $s . ' ثانية') . ' ثم حاول مرة أخرى.', 429, ['wait' => $s]); }
    $n = $r['first_at'] < now(-$window) ? 1 : $r['hits'] + 1;
    $until = $n >= $free ? now((int)min($max, $base * 2 ** min(10, $n - $free))) : null;
    q('UPDATE throttle SET hits=?, first_at=IF(?=1,?,first_at), until_at=? WHERE k=?', [$n, $n, now(), $until, $k]);
    $p->commit();
  } catch (Throwable $e) { if ($p->inTransaction()) $p->rollBack(); throw $e; }
}
function throttle_clear(string $key): void { q('DELETE FROM throttle WHERE k=?', [hash('sha256', $key)]); }

/* ---------- الجلسات و«تذكرني» ---------- */
function base_path(): string { return rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/x/y'))), '/') . '/'; }
function cookie(string $n, string $v, int $exp): void { setcookie($n, $v, ['expires' => $exp, 'path' => base_path(), 'secure' => is_https() || cfg('https_only'), 'httponly' => true, 'samesite' => 'Lax']); if ($v === '') unset($_COOKIE[$n]); else $_COOKIE[$n] = $v; }
function open_session(int $uid, ?string $selector): array {
  $t = bin2hex(random_bytes(32)); $c = bin2hex(random_bytes(20));
  q('INSERT INTO sessions (id,user_id,csrf,selector,ip,ua,created_at,seen_at) VALUES (?,?,?,?,?,?,?,?)', [hash('sha256', $t), $uid, $c, $selector, ip(), ua(), now(), now()]);
  cookie('mutun_s', $t, 0);
  return ['id' => hash('sha256', $t), 'csrf' => $c, 'selector' => $selector];
}
function remember_new(int $uid): string {
  $s = bin2hex(random_bytes(12)); $t = bin2hex(random_bytes(32)); $d = (int)cfg('remember_days') * 86400;
  q('INSERT INTO remember_tokens (selector,user_id,token_hash,rotated_at,expires_at) VALUES (?,?,?,?,?)', [$s, $uid, hash('sha256', $t), now(), now($d)]);
  cookie('mutun_r', "$s.$t", time() + $d);
  return $s;
}
/** يعيد [المستخدم، الجلسة] أو null */
function current_user(): ?array {
  static $me = false;
  if ($me !== false) return $me;
  $t = $_COOKIE['mutun_s'] ?? '';
  if (is_string($t) && preg_match('/^[0-9a-f]{64}$/', $t)) {
    $s = row('SELECT * FROM sessions WHERE id=? AND seen_at>?', [hash('sha256', $t), now(-3600 * (int)cfg('idle_hours'))]);
    $u = $s ? row('SELECT * FROM users WHERE id=?', [$s['user_id']]) : null;
    if ($u && $u['status'] === 'active') {
      if ($s['seen_at'] < now(-60)) { q('UPDATE sessions SET seen_at=?, ip=?, ua=? WHERE id=?', [now(), ip(), ua(), $s['id']]); q('UPDATE users SET last_seen_at=? WHERE id=?', [now(), $u['id']]); }
      return $me = [$u, $s];
    }
  }
  $r = $_COOKIE['mutun_r'] ?? '';
  if (is_string($r) && preg_match('/^([0-9a-f]{24})\.([0-9a-f]{64})$/', $r, $m)) {
    $p = db(); $p->beginTransaction();
    $k = row('SELECT * FROM remember_tokens WHERE selector=? AND expires_at>? FOR UPDATE', [$m[1], now()]);
    $h = hash('sha256', $m[2]); $u = $k ? row('SELECT * FROM users WHERE id=?', [$k['user_id']]) : null;
    if ($u && $u['status'] === 'active') {
      $cur = hash_equals($k['token_hash'], $h); $grace = !$cur && hash_equals($k['prev_hash'], $h) && $k['rotated_at'] > now(-60);
      if ($cur || $grace) {
        if ($cur) {   // تدوير الرمز. أما الطلبات المتزامنة بالرمز السابق فتُقبل دقيقة واحدة
          $n = bin2hex(random_bytes(32)); $d = (int)cfg('remember_days') * 86400;
          q('UPDATE remember_tokens SET prev_hash=token_hash, token_hash=?, rotated_at=?, expires_at=? WHERE selector=?', [hash('sha256', $n), now(), now($d), $m[1]]);
          cookie('mutun_r', $m[1] . '.' . $n, time() + $d);
        }
        $p->commit();
        $s = open_session((int)$u['id'], $m[1]); q('UPDATE users SET last_seen_at=? WHERE id=?', [now(), $u['id']]);
        event('login_remember', '', (int)$u['id']);
        return $me = [$u, $s];
      }
      // رمز قديم أُعيد استعماله: قد يكون مسروقًا، فتُلغى السلسلة كلها
      q('DELETE FROM sessions WHERE selector=?', [$m[1]]); q('DELETE FROM remember_tokens WHERE selector=?', [$m[1]]);
    }
    $p->commit(); cookie('mutun_r', '', 1);
  }
  return $me = null;
}
function end_session(array $s): void { q('DELETE FROM sessions WHERE id=?', [$s['id']]); if ($s['selector']) q('DELETE FROM remember_tokens WHERE selector=?', [$s['selector']]); }
function end_all(int $uid, ?array $except = null): void {
  q('DELETE FROM sessions WHERE user_id=? AND id<>?', [$uid, $except['id'] ?? '']);
  q('DELETE FROM remember_tokens WHERE user_id=? AND selector<>?', [$uid, $except['selector'] ?? '']);
}

/* ---------- السجلات والصيانة ---------- */
function event(string $type, string $detail = '', ?int $uid = null): void { q('INSERT INTO events (user_id,type,detail,ip,ua,created_at) VALUES (?,?,?,?,?,?)', [$uid, $type, mb_substr($detail, 0, 255), ip(), ua(), now()]); }
function admin_act(int $admin, string $action, string $target, ?string $reason = null): void { q('INSERT INTO admin_log (admin_id,action,target,reason,ip,created_at) VALUES (?,?,?,?,?,?)', [$admin, $action, mb_substr($target, 0, 255), $reason ?: null, ip(), now()]); }
function setting(string $k, ?string $set = null): ?string {
  if ($set !== null) { q('REPLACE INTO settings (k,v) VALUES (?,?)', [$k, $set]); return $set; }
  $v = val('SELECT v FROM settings WHERE k=?', [$k]); return $v === null ? null : (string)$v;
}
function purge(): void {
  q('DELETE FROM events WHERE created_at<?', [now(-86400 * max(1, (int)cfg('log_days')))]);
  q('DELETE FROM sessions WHERE seen_at<?', [now(-3600 * (int)cfg('idle_hours'))]);
  q('DELETE FROM remember_tokens WHERE expires_at<?', [now()]);
  q('DELETE FROM throttle WHERE first_at<? AND (until_at IS NULL OR until_at<?)', [now(-86400), now()]);
  setting('last_purge', now());
}
function save_privacy(): string { $v = privacy_version(); q('INSERT IGNORE INTO privacy_versions (version,body,created_at) VALUES (?,?,?)', [$v, privacy_html(), now()]); return $v; }

/** نسخة احتياطية SQL مضغوطة تُكتب قطعة قطعة. الجلسات ورموز «تذكرني» لا تدخل فيها */
function dump_sql(callable $write): void {
  $z = deflate_init(ZLIB_ENCODING_GZIP); $w = fn(string $s) => $write(deflate_add($z, $s, ZLIB_NO_FLUSH)); $p = db();
  $w("-- نسخة احتياطية من نظام متون، " . now() . " UTC\n-- تُستورد في قاعدة فارغة\nSET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\nSET time_zone='+00:00';\n\n" . file_get_contents(__DIR__ . '/schema.sql') . "\n");
  $p->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ'); $p->beginTransaction();
  foreach (['users' => 'id', 'privacy_versions' => 'version', 'notes' => 'user_id,id', 'books' => 'id', 'messages' => 'id', 'events' => 'id', 'admin_log' => 'id', 'settings' => 'k'] as $t => $o) {
    for ($off = 0; ; $off += 100) {
      $rows = q("SELECT * FROM $t ORDER BY $o LIMIT 100 OFFSET $off")->fetchAll();
      foreach ($rows as $r) $w("INSERT INTO $t (" . implode(',', array_keys($r)) . ') VALUES (' . implode(',', array_map(fn($v) => $v === null ? 'NULL' : (is_int($v) ? (string)$v : $p->quote((string)$v)), $r)) . ");\n");
      if (count($rows) < 100) break;
    }
  }
  $p->commit();
  $w("SET FOREIGN_KEY_CHECKS=1;\n"); $write(deflate_add($z, '', ZLIB_FINISH));
}
require __DIR__ . '/privacy.php';
cfg();
