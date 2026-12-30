<?php
// واجهة النظام كلها: api/index.php?a=اسم_الإجراء. الطلبات التي تغيّر بيانات POST بصيغة JSON مع ترويسة X-CSRF.
declare(strict_types=1);
require __DIR__ . '/../private/lib.php';

function out(array $d, int $http = 200): never {
  http_response_code($http); header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
  echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit;
}
function pub(array $u): array { return ['id' => (int)$u['id'], 'name' => $u['display_name'], 'username' => $u['username'], 'email' => $u['email'], 'phone' => $u['phone'], 'role' => $u['role'], 'must_change' => (bool)$u['must_change'], 'created' => $u['created_at']]; }
function need_admin(array $me): void { if ($me['role'] !== 'admin') fail('forbidden', 'هذه الصفحة للإدارة فقط.', 403); }
function student(array $in): array { return row('SELECT * FROM users WHERE id=?', [(int)($in['id'] ?? 0)]) ?? fail('gone', 'الحساب غير موجود.', 404); }
function label(array $u): string { return $u['display_name'] . ' (' . $u['username'] . ')'; }
/** نص الكتاب يُفحص بمحتواه: نص UTF-8 صالح بلا محارف ثنائية، مهما كان الملف الذي جاء منه */
function book_text(array $in): string {
  $t = $in['text'] ?? '';
  if (!is_string($t) || trim($t) === '' || !mb_check_encoding($t, 'UTF-8') || preg_match('/[\x00-\x08\x0E-\x1F]/', $t)) fail('book', 'نص الكتاب غير صالح.');
  if (strlen($t) > (int)cfg('max_book_bytes')) fail('book_big', 'حجم الكتاب أكبر من المسموح. قسّمه إلى مجلدات.');
  if (preg_match_all('/\[(?:ج \d+ )?ص \d+\]/u', $t) > 1000) fail('book_big', 'الكتاب أكثر من ١٠٠٠ صفحة. قسّمه إلى مجلدات.');
  return $t;
}
function book_fields(array $in): array {
  $b = ['title' => str_in($in, 'title', 200), 'author' => str_in($in, 'author', 200), 'source' => str_in($in, 'source', 300), 'note' => str_in($in, 'note', 3000, true)];
  if ($b['title'] === '') fail('title', 'اكتب عنوان الكتاب.');
  if ($b['source'] === '') fail('source', 'اكتب مصدر الكتاب أو طبعته.');
  if (mb_strlen($b['note']) < 10) fail('note', 'اكتب ملاحظتك للإدارة: من أين أخذت الكتاب، ولماذا تريد اعتماده.');
  return $b;
}
function next_rev(int $uid): int { val('SELECT rev FROM users WHERE id=? FOR UPDATE', [$uid]); q('UPDATE users SET rev=rev+1 WHERE id=?', [$uid]); return (int)val('SELECT rev FROM users WHERE id=?', [$uid]); }
function note_row(array $n): array { return ['id' => $n['id'], 'title' => $n['title'], 'body' => $n['deleted'] ? '' : $n['body'], 'updated' => (int)$n['updated'], 'rev' => (int)$n['rev'], 'op' => $n['op'], 'deleted' => (bool)$n['deleted']]; }
function tx(callable $f): mixed {
  for ($i = 0; ; $i++) { $p = db(); $p->beginTransaction();
    try { $r = $f(); $p->commit(); return $r; }
    catch (Throwable $e) { if ($p->inTransaction()) $p->rollBack(); if ($i < 2 && $e instanceof PDOException && in_array($e->errorInfo[1] ?? 0, [1213, 1205], true)) { usleep(50000 * ($i + 1)); continue; } throw $e; } }
}
function like(string $s): string { return '%' . addcslashes($s, '%_\\') . '%'; }

const EVENTS = ['login' => 'دخول', 'login_remember' => 'دخول تلقائي', 'login_fail' => 'محاولة فاشلة', 'login_blocked' => 'دخول حساب موقوف', 'logout' => 'خروج', 'register' => 'تسجيل', 'pw_change' => 'تغيير كلمة السر', 'profile' => 'تعديل البيانات', 'open_app' => 'فتح النظام', 'open_book' => 'فتح كتاب', 'note_create' => 'إنشاء تعليق', 'note_update' => 'تعديل تعليق', 'note_delete' => 'حذف تعليق', 'note_export' => 'تصدير تعليق', 'book_submit' => 'إرفاق كتاب', 'message' => 'ملاحظة للإدارة', 'data_export' => 'تنزيل البيانات'];

$GET = [   // الاسم => [الصلاحية، الدالة]
  'info' => ['any', function () {
    $w = preg_replace('/\D/', '', digits((string)cfg('admin_whatsapp')));
    return ['whatsapp' => $w, 'review' => PRIVACY_REVIEW, 'log_days' => (int)cfg('log_days')];
  }],
  'me' => ['any', function ($in, $c) {
    if (!$c) return ['user' => null];
    return ['user' => pub($c[0]), 'csrf' => $c[1]['csrf'], 'replies' => (int)val('SELECT COUNT(*) FROM messages WHERE user_id=? AND seen=0', [$c[0]['id']])];
  }],
  'notes.pull' => ['user', function ($in, $c) {
    $since = max(0, (int)($in['since'] ?? 0)); $out = []; $size = 0; $more = false; $rev = $since;
    $s = q('SELECT * FROM notes WHERE user_id=? AND rev>? ORDER BY rev LIMIT 200', [$c[0]['id'], $since]);
    while ($n = $s->fetch()) { $size += strlen($n['body']); if ($out && $size > 4000000) { $more = true; break; } $out[] = note_row($n); $rev = (int)$n['rev']; }
    return ['notes' => $out, 'rev' => $rev, 'more' => $more || count($out) === 200];
  }],
  'books.list' => ['any', function ($in, $c) {   // الزائر يرى الكتب المعتمدة وحدها
    $uid = $c ? (int)$c[0]['id'] : 0;
    $r = q("SELECT b.id,b.user_id,b.title,b.author,b.source,b.pages,b.status,b.version,b.reason,b.note,b.created_at,b.updated_at,b.decided_at,u.display_name owner FROM books b LEFT JOIN users u ON u.id=b.user_id WHERE b.status='approved' OR b.user_id=? ORDER BY b.title", [$uid])->fetchAll();
    return ['books' => array_map(function ($b) use ($uid) {
      $mine = $uid && (int)$b['user_id'] === $uid;
      return ['id' => $b['id'], 'title' => $b['title'], 'author' => $b['author'], 'source' => $b['source'], 'pages' => (int)$b['pages'], 'status' => $b['status'], 'version' => (int)$b['version'], 'owner' => $b['owner'] ?? '', 'mine' => $mine, 'created' => $b['created_at']] + ($mine ? ['note' => $b['note'], 'reason' => $b['reason'] ?? '', 'decided' => $b['decided_at']] : []);
    }, $r)];
  }],
  'books.text' => ['any', function ($in, $c) {   // الزائر يقرأ المعتمد وحده
    $b = row("SELECT body,version FROM books WHERE id=? AND (status='approved' OR user_id=? OR ?='admin')", [id_in($in), $c ? (int)$c[0]['id'] : 0, $c ? $c[0]['role'] : '']) ?? fail('gone', 'الكتاب غير متاح.', 404);
    return ['text' => $b['body'], 'version' => (int)$b['version']];
  }],
  'messages.list' => ['user', function ($in, $c) {
    $m = q('SELECT id,book_title,place,quote,body,reply,status,created_at,replied_at FROM messages WHERE user_id=? ORDER BY created_at DESC LIMIT 100', [$c[0]['id']])->fetchAll();
    return ['messages' => $m];
  }],
  'account' => ['user', function ($in, $c) {
    $s = q('SELECT id,ip,ua,created_at,seen_at,selector IS NOT NULL remembered FROM sessions WHERE user_id=? ORDER BY seen_at DESC', [$c[0]['id']])->fetchAll();
    // جهاز محفوظ بـ«تذكرني» وانتهت جلسته يبقى قادرًا على الدخول، فيظهر أيضًا
    $r = q('SELECT selector id, rotated_at seen_at FROM remember_tokens t WHERE user_id=? AND expires_at>? AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.selector=t.selector)', [$c[0]['id'], now()])->fetchAll();
    return ['user' => pub($c[0]), 'sessions' => array_map(fn($x) => ['id' => substr($x['id'], 0, 24), 'ip' => $x['ip'], 'ua' => $x['ua'], 'created' => $x['created_at'], 'seen' => $x['seen_at'], 'current' => $x['id'] === $c[1]['id'], 'remembered' => (bool)$x['remembered']], $s), 'devices' => array_map(fn($x) => ['id' => $x['id'], 'seen' => $x['seen_at']], $r),
      'privacy' => ['version' => $c[0]['privacy_version'], 'at' => $c[0]['privacy_at']]];
  }],

  /* ---------- المدير ---------- */
  'admin.overview' => ['admin', function () {
    $day = (new DateTime('today'))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'); $week = now(-7 * 86400);
    $n = fn(string $s, array $a = []) => (int)val($s, $a); $st = "role='student'";
    $off = (int)(new DateTime())->getOffset(); $from = (new DateTime('today -29 days'))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    $rows = q("SELECT DATE(DATE_ADD(created_at, INTERVAL $off SECOND)) d, COUNT(*) n, COUNT(DISTINCT user_id) u FROM events WHERE created_at>=? AND type NOT IN ('login_fail','login_blocked') GROUP BY d", [$from])->fetchAll();
    $by = array_column($rows, null, 'd'); $days = [];
    for ($i = 29; $i >= 0; $i--) { $d = date('Y-m-d', strtotime("-$i days")); $days[] = ['d' => $d, 'n' => (int)($by[$d]['n'] ?? 0), 'u' => (int)($by[$d]['u'] ?? 0)]; }
    return ['students' => $n("SELECT COUNT(*) FROM users WHERE $st"), 'new_day' => $n("SELECT COUNT(*) FROM users WHERE $st AND created_at>=?", [$day]), 'new_week' => $n("SELECT COUNT(*) FROM users WHERE $st AND created_at>=?", [$week]),
      'active_day' => $n("SELECT COUNT(*) FROM users WHERE $st AND last_seen_at>=?", [$day]), 'active_week' => $n("SELECT COUNT(*) FROM users WHERE $st AND last_seen_at>=?", [$week]),
      'logins_day' => $n("SELECT COUNT(*) FROM events WHERE type IN ('login','login_remember') AND created_at>=?", [$day]), 'logins_week' => $n("SELECT COUNT(*) FROM events WHERE type IN ('login','login_remember') AND created_at>=?", [$week]),
      'notes' => $n('SELECT COUNT(*) FROM notes WHERE deleted=0'), 'books' => $n('SELECT COUNT(*) FROM books'), 'pending' => $n("SELECT COUNT(*) FROM books WHERE status='pending'"), 'messages' => $n("SELECT COUNT(*) FROM messages WHERE status='open'"),
      'db_bytes' => $n('SELECT SUM(data_length+index_length) FROM information_schema.tables WHERE table_schema=DATABASE()'), 'last_backup' => setting('last_backup'), 'days' => $days];
  }],
  'admin.students' => ['admin', function ($in) {
    $s = str_in($in, 'q', 100); $w = '1'; $a = [];
    if ($s !== '') { $ph = ltrim(digits($s), '+0'); $w = '(u.display_name LIKE ? OR u.username_key LIKE ? OR u.email_key LIKE ? OR (?<>\'\' AND u.phone LIKE ?))'; $a = [like($s), like(name_key($s)), like(mb_strtolower($s)), preg_match('/^\d{3,}$/', $ph) ? '1' : '', like($ph)]; }
    $sort = ['name' => 'u.display_name', 'username' => 'u.username_key', 'created' => 'u.created_at', 'login' => 'u.last_login_at', 'seen' => 'u.last_seen_at', 'notes' => 'notes', 'books' => 'books', 'status' => 'u.status'][$in['sort'] ?? ''] ?? 'u.created_at'; $dir = ($in['dir'] ?? '') === 'asc' ? 'ASC' : 'DESC';
    $page = max(0, (int)($in['page'] ?? 0)) * 50;
    return ['total' => (int)val("SELECT COUNT(*) FROM users u WHERE $w", $a), 'students' => q("SELECT u.id,u.display_name name,u.username,u.email,u.phone,u.role,u.status,u.created_at,u.last_login_at,u.last_seen_at,(SELECT COUNT(*) FROM notes n WHERE n.user_id=u.id AND n.deleted=0) notes,(SELECT COUNT(*) FROM books b WHERE b.user_id=u.id) books FROM users u WHERE $w ORDER BY $sort $dir, u.id LIMIT 50 OFFSET $page", $a)->fetchAll()];
  }],
  'admin.student' => ['admin', function ($in) {
    $u = student($in); $id = $u['id'];
    return ['student' => pub($u) + ['status' => $u['status'], 'last_login' => $u['last_login_at'], 'last_seen' => $u['last_seen_at'], 'privacy_version' => $u['privacy_version'], 'privacy_at' => $u['privacy_at']],
      'notes' => q('SELECT id,title,CHAR_LENGTH(body) size,created_at,changed_at FROM notes WHERE user_id=? AND deleted=0 ORDER BY changed_at DESC', [$id])->fetchAll(),
      'books' => q('SELECT id,title,status,created_at FROM books WHERE user_id=? ORDER BY created_at DESC', [$id])->fetchAll(),
      'sessions' => q('SELECT ip,ua,created_at,seen_at FROM sessions WHERE user_id=? ORDER BY seen_at DESC', [$id])->fetchAll(),
      'remembered' => (int)val('SELECT COUNT(*) FROM remember_tokens WHERE user_id=? AND expires_at>?', [$id, now()]),
      'events' => q('SELECT type,detail,ip,ua,created_at FROM events WHERE user_id=? ORDER BY id DESC LIMIT 100', [$id])->fetchAll()];
  }],
  'admin.books' => ['admin', function () {
    return ['books' => q("SELECT b.id,b.title,b.author,b.source,b.note,b.pages,b.bytes,b.status,b.reason,b.version,b.created_at,b.updated_at,b.decided_at,u.id uid,u.display_name name,u.username,u.email,u.phone FROM books b LEFT JOIN users u ON u.id=b.user_id ORDER BY b.status='pending' DESC, b.updated_at DESC LIMIT 500")->fetchAll()];
  }],
  'admin.messages' => ['admin', function () {
    return ['messages' => q("SELECT m.*,u.id uid,u.display_name name,u.username,u.email,u.phone FROM messages m JOIN users u ON u.id=m.user_id ORDER BY m.status='open' DESC, m.created_at DESC LIMIT 300")->fetchAll(),
      'books' => q("SELECT b.id,b.title,b.note,b.status,b.created_at,u.id uid,u.display_name name,u.username,u.email,u.phone FROM books b JOIN users u ON u.id=b.user_id ORDER BY b.created_at DESC LIMIT 200")->fetchAll()];
  }],
  'admin.events' => ['admin', function ($in) {
    [$w, $a] = event_filter($in); $page = max(0, (int)($in['page'] ?? 0)) * 100;
    return ['types' => EVENTS, 'total' => (int)val("SELECT COUNT(*) FROM events e LEFT JOIN users u ON u.id=e.user_id WHERE $w", $a), 'events' => q("SELECT e.type,e.detail,e.ip,e.ua,e.created_at,u.id uid,u.display_name name,u.username,u.email,u.phone FROM events e LEFT JOIN users u ON u.id=e.user_id WHERE $w ORDER BY e.id DESC LIMIT 100 OFFSET $page", $a)->fetchAll()];
  }],
  'admin.events.csv' => ['admin', function ($in, $c) {
    [$w, $a] = event_filter($in); admin_act((int)$c[0]['id'], 'log_export', 'تصدير سجل التتبع');
    header('Content-Type: text/csv; charset=utf-8'); header('Cache-Control: no-store'); header('Content-Disposition: attachment; filename="mutun-log-' . date('Y-m-d') . '.csv"');
    $o = fopen('php://output', 'w'); fwrite($o, "\xEF\xBB\xBF");
    $safe = fn($v) => preg_match('/^[=+\-@\t\r]/', (string)$v) ? "'" . $v : (string)$v;   // يمنع تنفيذ الصيغ في برامج الجداول
    fputcsv($o, ['الوقت', 'الحدث', 'التفاصيل', 'الاسم', 'اسم المستخدم', 'البريد', 'الجوال', 'عنوان الشبكة', 'الجهاز والمتصفح'], ',', '"', '');
    $s = q("SELECT e.*,u.display_name,u.username,u.email,u.phone FROM events e LEFT JOIN users u ON u.id=e.user_id WHERE $w ORDER BY e.id DESC LIMIT 50000", $a);
    while ($r = $s->fetch()) fputcsv($o, array_map($safe, [date('Y-m-d H:i:s', strtotime($r['created_at'] . ' UTC')), EVENTS[$r['type']] ?? $r['type'], $r['detail'], $r['display_name'], $r['username'], $r['email'], $r['phone'], $r['ip'], $r['ua']]), ',', '"', '');
    exit;
  }],
  'admin.log' => ['admin', function ($in) { $page = max(0, (int)($in['page'] ?? 0)) * 100;
    return ['total' => (int)val('SELECT COUNT(*) FROM admin_log'), 'log' => q("SELECT l.action,l.target,l.reason,l.ip,l.created_at,u.display_name name FROM admin_log l LEFT JOIN users u ON u.id=l.admin_id ORDER BY l.id DESC LIMIT 100 OFFSET $page")->fetchAll()]; }],
];
function event_filter(array $in): array {
  $w = ['1']; $a = []; $s = str_in($in, 'q', 100);
  if ($s !== '') { $w[] = '(u.display_name LIKE ? OR u.username_key LIKE ? OR u.email_key LIKE ? OR e.ip LIKE ?)'; array_push($a, like($s), like(name_key($s)), like(mb_strtolower($s)), like($s)); }
  if ((int)($in['uid'] ?? 0)) { $w[] = 'e.user_id=?'; $a[] = (int)$in['uid']; }
  if (isset(EVENTS[$in['type'] ?? ''])) { $w[] = 'e.type=?'; $a[] = $in['type']; }
  foreach (['from' => '>=', 'to' => '<'] as $k => $op) if (preg_match('/^\d{4}-\d\d-\d\d$/', (string)($in[$k] ?? ''))) { $t = strtotime($in[$k] . ($k === 'to' ? ' +1 day' : '')); if ($t) { $w[] = "e.created_at$op?"; $a[] = gmdate('Y-m-d H:i:s', $t); } }
  return [implode(' AND ', $w), $a];
}

$POST = [
  'register' => ['any', function ($in, $c) {
    if ($c) fail('in', 'أنت مسجّل الدخول بالفعل.');
    throttle_hit('reg:' . ip(), (int)cfg('register_per_hour_ip'), 3600, 300, 3600);
    $n = str_in($in, 'name', 80); $u = str_in($in, 'username', 60); $e = str_in($in, 'email', 190); $ph = str_in($in, 'phone', 40); $p = is_string($in['password'] ?? null) ? $in['password'] : '';
    if (class_exists('Normalizer')) $u = Normalizer::normalize($u) ?: $u;
    if ($n === '') fail('name', 'اكتب اسمك الظاهر.');
    check_username($u); if ($e === '') fail('email', 'البريد الإلكتروني مطلوب.'); check_email($e); if ($ph === '') fail('phone', 'رقم الجوال مطلوب.'); $ph = check_phone($ph); check_pass($p);
    if ($p !== ($in['password2'] ?? '')) fail('password2', 'كلمتا السر غير متطابقتين.');
    if (($in['agree'] ?? false) !== true) fail('agree', 'التسجيل يتطلب الموافقة على الشروط والإفصاح.');
    check_unique($u, $e, $ph); $v = save_privacy();
    try { q('INSERT INTO users (display_name,username,username_key,email,email_key,phone,pass_hash,privacy_version,privacy_at,created_at,last_login_at,last_seen_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [$n, $u, name_key($u), $e, mb_strtolower($e), $ph, hash_pass($p), $v, now(), now(), now(), now()]); }
    catch (PDOException $x) { if (dup($x)) { check_unique($u, $e, $ph); } throw $x; }
    $id = (int)db()->lastInsertId(); event('register', '', $id); $s = open_session($id, null);
    return ['user' => pub(row('SELECT * FROM users WHERE id=?', [$id])), 'csrf' => $s['csrf']];
  }],
  'login' => ['any', function ($in, $c) {
    $id = str_in($in, 'login', 190); $p = is_string($in['password'] ?? null) ? substr($in['password'], 0, 200) : '';
    if ($id === '' || $p === '') fail('login', 'اكتب اسم المستخدم أو البريد أو الجوال، وكلمة السر.');
    if (class_exists('Normalizer')) $id = Normalizer::normalize($id) ?: $id;
    $ph = norm_phone($id);
    $u = str_contains($id, '@') ? row('SELECT * FROM users WHERE email_key=?', [mb_strtolower($id)]) : ($ph ? row('SELECT * FROM users WHERE phone=?', [$ph]) : row('SELECT * FROM users WHERE username_key=?', [name_key($id)]));
    // الحد على الحساب نفسه مهما اختلفت صيغة الدخول، وعلى عنوان الشبكة
    $key = 'acc:' . ($u ? $u['id'] : name_key($ph ?? $id)); throttle_hit('ip:' . ip(), (int)cfg('login_tries_ip'), 900); throttle_hit($key, (int)cfg('login_tries_account'));
    static $dummy = null; $ok = verify_pass($p, $u['pass_hash'] ?? ($dummy ??= dummy_hash()));
    if (!$u || !$ok) { event('login_fail', $u ? '' : 'حساب غير معروف', $u ? (int)$u['id'] : null); fail('login', 'بيانات الدخول غير صحيحة.', 401); }
    if ($u['status'] !== 'active') { event('login_blocked', '', (int)$u['id']); fail('suspended', 'حسابك موقوف حاليًا. نأمل التواصل مع الإدارة لمعرفة التفاصيل.', 403); }
    throttle_clear($key); q('UPDATE throttle SET hits=GREATEST(1,hits)-1 WHERE k=?', [hash('sha256', 'ip:' . ip())]);
    if ($c) end_session($c[1]);
    q('UPDATE users SET last_login_at=?, last_seen_at=? WHERE id=?', [now(), now(), $u['id']]); event('login', '', (int)$u['id']);
    $s = open_session((int)$u['id'], ($in['remember'] ?? false) === true ? remember_new((int)$u['id']) : null);
    return ['user' => pub($u), 'csrf' => $s['csrf']];
  }],
  'logout' => ['locked', function ($in, $c) { event('logout', '', (int)$c[0]['id']); end_session($c[1]); cookie('mutun_s', '', 1); cookie('mutun_r', '', 1); return []; }],
  'password' => ['locked', function ($in, $c) {
    $u = $c[0]; $old = is_string($in['old'] ?? null) ? $in['old'] : ''; $p = is_string($in['password'] ?? null) ? $in['password'] : '';
    throttle_hit('pw:' . $u['id'], 6); if (!verify_pass($old, $u['pass_hash'])) fail('old', 'كلمة السر الحالية غير صحيحة.');
    check_pass($p); if ($p !== ($in['password2'] ?? '')) fail('password2', 'كلمتا السر غير متطابقتين.'); if ($p === $old) fail('password', 'اختر كلمة سر تختلف عن الحالية.');
    q('UPDATE users SET pass_hash=?, must_change=0 WHERE id=?', [hash_pass($p), $u['id']]); end_all((int)$u['id'], $c[1]); throttle_clear('pw:' . $u['id']); event('pw_change', '', (int)$u['id']); return [];
  }],
  'profile' => ['user', function ($in, $c) {
    $u = $c[0]; $n = str_in($in, 'name', 80); $e = str_in($in, 'email', 190); $ph = check_phone(str_in($in, 'phone', 40)); if ($n === '') fail('name', 'اكتب اسمك الظاهر.'); check_email($e);
    check_unique($u['username'], $e, $ph, (int)$u['id']);
    try { q('UPDATE users SET display_name=?, email=?, email_key=?, phone=? WHERE id=?', [$n, $e, mb_strtolower($e), $ph, $u['id']]); } catch (PDOException $x) { if (dup($x)) check_unique($u['username'], $e, $ph, (int)$u['id']); throw $x; }
    event('profile', '', (int)$u['id']); return ['user' => pub(row('SELECT * FROM users WHERE id=?', [$u['id']]))];
  }],
  'session.end' => ['user', function ($in, $c) {
    $id = $in['id'] ?? ''; if (!is_string($id) || !preg_match('/^[0-9a-f]{24}$/', $id)) fail('bad', 'جلسة غير صحيحة.');
    $s = row('SELECT * FROM sessions WHERE user_id=? AND LEFT(id,24)=?', [$c[0]['id'], $id]); if ($s) end_session($s); else q('DELETE FROM remember_tokens WHERE user_id=? AND selector=?', [$c[0]['id'], $id]); return [];
  }],
  'sessions.end' => ['user', function ($in, $c) { end_all((int)$c[0]['id'], $c[1]); return []; }],
  'export' => ['user', function ($in, $c) {
    $id = $c[0]['id']; event('data_export', '', (int)$id);
    return ['app' => 'sharh-sunnah', 'v' => 1, 'account' => pub($c[0]), 'notes' => q('SELECT title,body,updated FROM notes WHERE user_id=? AND deleted=0', [$id])->fetchAll(), 'books' => q('SELECT title,author,source,note,status,reason,created_at,body text FROM books WHERE user_id=?', [$id])->fetchAll(), 'messages' => q('SELECT book_title,place,quote,body,reply,created_at FROM messages WHERE user_id=?', [$id])->fetchAll(), 'events' => q('SELECT type,detail,ip,ua,created_at FROM events WHERE user_id=? ORDER BY id', [$id])->fetchAll()];
  }],
  'track' => ['user', function ($in, $c) {
    $t = $in['type'] ?? ''; if (!in_array($t, ['open_app', 'open_book', 'note_export'], true)) fail('bad', 'حدث غير معروف.');
    if ((int)val('SELECT COUNT(*) FROM events WHERE user_id=? AND created_at>?', [$c[0]['id'], now(-60)]) < 60) event($t, str_in($in, 'detail', 255), (int)$c[0]['id']); return [];
  }],

  /* ---------- التعليقات: base هي آخر نسخة رآها الجهاز. إن تغيّر التعليق بعدها رُدّت النسخة الأخرى ليُبقي الجهاز الاثنتين ---------- */
  'notes.save' => ['user', function ($in, $c) {
    $id = id_in($in); $t = str_in($in, 'title', 300); $b = $in['body'] ?? ''; $op = id_in($in, 'op'); $base = (int)($in['base'] ?? 0); $uid = (int)$c[0]['id'];
    if (!is_string($b) || strlen($b) > 1000000) fail('note_big', 'التعليق أكبر من المسموح. قسّمه إلى ملفين.', 413);
    $j = json_decode($b, true, 200); if (!is_array($j) || ($j['type'] ?? '') !== 'doc') fail('bad', 'صيغة التعليق غير صحيحة.');
    return tx(function () use ($id, $t, $b, $op, $base, $uid, $in) {
      $rev = next_rev($uid); $o = row('SELECT * FROM notes WHERE user_id=? AND id=?', [$uid, $id]); $up = max(0, (int)($in['updated'] ?? 0));
      if (!$o) {
        if ((int)val('SELECT COUNT(*) FROM notes WHERE user_id=?', [$uid]) >= 3000) fail('note_many', 'بلغت الحد الأعلى لعدد التعليقات.');
        q('INSERT INTO notes (user_id,id,title,body,updated,rev,op,created_at,changed_at,logged_at) VALUES (?,?,?,?,?,?,?,?,?,NULL)', [$uid, $id, $t, $b, $up, $rev, $op, now(), now()]); event('note_create', $t, $uid); return ['rev' => $rev];
      }
      if ($o['op'] === $op) return ['rev' => (int)$o['rev']];          // وصل الطلب نفسه من قبل وضاع رده
      if ((int)$o['rev'] !== $base) return ['conflict' => note_row($o)];
      $log = !$o['logged_at'] || $o['logged_at'] < now(-600);          // حدث تعديل واحد لكل تعليق كل عشر دقائق
      q('UPDATE notes SET title=?, body=?, updated=?, rev=?, op=?, deleted=0, changed_at=?, logged_at=IF(?,?,logged_at) WHERE user_id=? AND id=?', [$t, $b, $up, $rev, $op, now(), (int)$log, now(), $uid, $id]);
      if ($log) event('note_update', $t, $uid); return ['rev' => $rev];
    });
  }],
  'notes.delete' => ['user', function ($in, $c) {
    $id = id_in($in); $uid = (int)$c[0]['id']; $base = (int)($in['base'] ?? 0);
    return tx(function () use ($id, $uid, $base) {
      $rev = next_rev($uid); $o = row('SELECT * FROM notes WHERE user_id=? AND id=?', [$uid, $id]); if (!$o || $o['deleted']) return ['rev' => (int)($o['rev'] ?? 0)];
      if ((int)$o['rev'] !== $base) return ['conflict' => note_row($o)];
      q("UPDATE notes SET deleted=1, body='', title='', rev=?, op='', changed_at=? WHERE user_id=? AND id=?", [$rev, now(), $uid, $id]); event('note_delete', $o['title'], $uid); return ['rev' => $rev];
    });
  }],

  'books.save' => ['user', function ($in, $c) {
    $id = id_in($in); $f = book_fields($in); $t = book_text($in); $uid = (int)$c[0]['id']; $adm = $c[0]['role'] === 'admin'; $pages = (int)preg_match_all('/\[(?:ج \d+ )?ص \d+\]/u', $t);
    return tx(function () use ($id, $f, $t, $uid, $adm, $pages) {
      val('SELECT id FROM users WHERE id=? FOR UPDATE', [$uid]); $o = row('SELECT user_id,status,version,body FROM books WHERE id=? FOR UPDATE', [$id]);
      if ($o && (int)$o['user_id'] !== $uid) fail('forbidden', 'هذا الكتاب ليس من كتبك.', 403);
      if ($o && !$adm && !in_array($o['status'], ['pending', 'rejected'], true)) { if ($o['body'] === $t) return ['status' => $o['status'], 'version' => (int)$o['version']]; fail('locked', 'الكتاب المعتمد لا يُعدَّل. أرفق النسخة المعدلة كتابًا جديدًا.', 409); }
      $z = row('SELECT COUNT(*) n, COALESCE(SUM(bytes),0) s FROM books WHERE user_id=? AND id<>?', [$uid, $id]);
      if (!$adm && ((int)$z['n'] >= (int)cfg('max_books') || (int)$z['s'] + strlen($t) > (int)cfg('max_books_bytes'))) fail('book_many', 'بلغت الحد الأعلى للكتب المرفقة. احذف كتابًا، أو راسل الإدارة.');
      $st = $adm ? 'approved' : 'pending'; $d = $adm ? now() : null;
      if ($o) q('UPDATE books SET title=?,author=?,source=?,note=?,pages=?,bytes=?,body=?,status=?,reason=NULL,version=version+1,updated_at=?,decided_at=? WHERE id=?', [$f['title'], $f['author'], $f['source'], $f['note'], $pages, strlen($t), $t, $st, now(), $d, $id]);
      else q('INSERT INTO books (id,user_id,title,author,source,note,pages,bytes,body,status,created_at,updated_at,decided_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [$id, $uid, $f['title'], $f['author'], $f['source'], $f['note'], $pages, strlen($t), $t, $st, now(), now(), $d]);
      event('book_submit', $f['title'], $uid); return ['status' => $st, 'version' => $o ? (int)$o['version'] + 1 : 1];
    });
  }],
  'books.delete' => ['user', function ($in, $c) {
    $b = row('SELECT status FROM books WHERE id=? AND user_id=?', [id_in($in), $c[0]['id']]); if (!$b) return [];
    if (!in_array($b['status'], ['pending', 'rejected'], true) && $c[0]['role'] !== 'admin') fail('locked', 'الكتاب المعتمد لا يُحذف إلا من الإدارة.', 409);
    q('DELETE FROM books WHERE id=? AND user_id=?', [$in['id'], $c[0]['id']]); return [];
  }],
  'messages.send' => ['user', function ($in, $c) {
    $id = id_in($in); $b = str_in($in, 'body', 3000, true); if (mb_strlen($b) < 3) fail('body', 'اكتب الملاحظة أولًا.');
    if ((int)val('SELECT COUNT(*) FROM messages WHERE user_id=? AND created_at>?', [$c[0]['id'], now(-3600)]) >= 30) fail('wait', 'أرسلت ملاحظات كثيرة. حاول بعد ساعة.', 429);
    $n = q('INSERT IGNORE INTO messages (id,user_id,book_id,book_title,place,quote,body,created_at) VALUES (?,?,?,?,?,?,?,?)', [$id, $c[0]['id'], str_in($in, 'book_id', 40), str_in($in, 'book_title', 200), str_in($in, 'place', 200), mb_substr(str_in($in, 'quote', 5000, true), 0, 1000), $b, now()])->rowCount();
    if ($n) event('message', str_in($in, 'book_title', 200), (int)$c[0]['id']); return [];
  }],
  'messages.seen' => ['user', function ($in, $c) { q('UPDATE messages SET seen=1 WHERE user_id=?', [$c[0]['id']]); return []; }],

  /* ---------- المدير ---------- */
  'admin.reset' => ['admin', function ($in, $c) {
    $u = student($in); if ($u['role'] === 'admin') fail('forbidden', 'كلمة سر المدير تُغيَّر من صفحة حسابي.');
    $abc = 'abcdefghjkmnpqrstuvwxyz23456789'; $p = ''; for ($i = 0; $i < 10; $i++) $p .= $abc[random_int(0, strlen($abc) - 1)];
    q('UPDATE users SET pass_hash=?, must_change=1 WHERE id=?', [hash_pass($p), $u['id']]); end_all((int)$u['id']); throttle_clear('acc:' . $u['id']); throttle_clear('pw:' . $u['id']); admin_act((int)$c[0]['id'], 'reset', label($u), str_in($in, 'reason', 500, true));
    return ['password' => $p, 'site' => (string)cfg('site_url')];
  }],
  'admin.status' => ['admin', function ($in, $c) {
    $u = student($in); if ($u['role'] === 'admin') fail('forbidden', 'لا يمكن إيقاف حساب المدير.'); $s = ($in['status'] ?? '') === 'active' ? 'active' : 'suspended';
    q('UPDATE users SET status=? WHERE id=?', [$s, $u['id']]); if ($s === 'suspended') end_all((int)$u['id']); admin_act((int)$c[0]['id'], $s === 'active' ? 'activate' : 'suspend', label($u), str_in($in, 'reason', 500, true)); return [];
  }],
  'admin.kick' => ['admin', function ($in, $c) { $u = student($in); end_all((int)$u['id'], (int)$u['id'] === (int)$c[0]['id'] ? $c[1] : null); admin_act((int)$c[0]['id'], 'kick', label($u)); return []; }],
  'admin.edit' => ['admin', function ($in, $c) {
    $u = student($in); $n = str_in($in, 'name', 80); $un = str_in($in, 'username', 60); $e = str_in($in, 'email', 190); $ph = check_phone(str_in($in, 'phone', 40)); if ($n === '') fail('name', 'اكتب الاسم الظاهر.'); check_username($un); check_email($e); check_unique($un, $e, $ph, (int)$u['id']);
    q('UPDATE users SET display_name=?,username=?,username_key=?,email=?,email_key=?,phone=? WHERE id=?', [$n, $un, name_key($un), $e, mb_strtolower($e), $ph, $u['id']]); admin_act((int)$c[0]['id'], 'edit', label($u), str_in($in, 'reason', 500, true)); return [];
  }],
  'admin.delete' => ['admin', function ($in, $c) {
    $u = student($in); if ($u['role'] === 'admin') fail('forbidden', 'لا يمكن حذف حساب المدير.'); if (($in['confirm'] ?? '') !== $u['username']) fail('confirm', 'اكتب اسم المستخدم كما هو لتأكيد الحذف.');
    tx(function () use ($u, $c, $in) { q("DELETE FROM books WHERE user_id=? AND status NOT IN ('approved','disabled')", [$u['id']]); q('DELETE FROM users WHERE id=?', [$u['id']]); admin_act((int)$c[0]['id'], 'delete', label($u), str_in($in, 'reason', 500, true)); }); return [];
  }],
  'admin.note' => ['admin', function ($in, $c) {   // قراءة تعليق للمراجعة، وتُسجل في سجل الإجراءات
    $u = student(['id' => $in['uid'] ?? 0]); $n = row('SELECT title,body,changed_at FROM notes WHERE user_id=? AND id=? AND deleted=0', [$u['id'], id_in($in)]) ?? fail('gone', 'التعليق غير موجود.', 404);
    admin_act((int)$c[0]['id'], 'note_view', label($u) . ': ' . $n['title']); return ['note' => $n];
  }],
  'admin.book' => ['admin', function ($in, $c) {
    $b = row('SELECT id,title,status,version FROM books WHERE id=?', [id_in($in)]) ?? fail('gone', 'الكتاب غير موجود.', 404); $s = $in['status'] ?? ''; $r = str_in($in, 'reason', 2000, true);
    if (!in_array($s, ['approved', 'rejected', 'disabled'], true)) fail('bad', 'قرار غير معروف.'); if ($s === 'rejected' && mb_strlen($r) < 3) fail('reason', 'اكتب سبب الرفض ليصل إلى الطالب.');
    // القرار يخص النسخة التي قرأها المدير. إن عدّلها الطالب أثناء المراجعة يُطلب من المدير قراءتها من جديد
    if (!q('UPDATE books SET status=?, reason=?, decided_at=? WHERE id=? AND version=?', [$s, $r ?: null, now(), $b['id'], (int)($in['version'] ?? 0)])->rowCount()) fail('stale', 'عدّل الطالب الكتاب أثناء المراجعة. حدّث الصفحة وراجع النسخة الجديدة.', 409);
    admin_act((int)$c[0]['id'], 'book_' . $s, $b['title'], $r); return [];
  }],
  'admin.reply' => ['admin', function ($in, $c) {
    $id = id_in($in); $r = str_in($in, 'reply', 3000, true); $m = row('SELECT m.*,u.display_name,u.username FROM messages m JOIN users u ON u.id=m.user_id WHERE m.id=?', [$id]) ?? fail('gone', 'الملاحظة غير موجودة.', 404);
    if ($r !== '') q("UPDATE messages SET reply=?, replied_at=?, seen=0, status='done' WHERE id=?", [$r, now(), $id]); else q('UPDATE messages SET status=? WHERE id=?', [($in['open'] ?? false) ? 'open' : 'done', $id]);
    admin_act((int)$c[0]['id'], $r !== '' ? 'reply' : 'message_done', label($m)); return [];
  }],
  'admin.backup' => ['admin', function ($in, $c) {
    throttle_hit('bk:' . $c[0]['id'], 6); if (!verify_pass(is_string($in['password'] ?? null) ? $in['password'] : '', $c[0]['pass_hash'])) fail('password', 'كلمة السر غير صحيحة.'); throttle_clear('bk:' . $c[0]['id']);
    @set_time_limit(300); admin_act((int)$c[0]['id'], 'backup', 'نسخة احتياطية كاملة');
    $f = tempnam(sys_get_temp_dir(), 'mutun'); $h = fopen($f, 'wb'); register_shutdown_function(fn() => @unlink($f));
    dump_sql(function (string $s) use ($h) { if ($s !== '' && fwrite($h, $s) !== strlen($s)) throw new RuntimeException('disk full'); }); fclose($h);
    setting('last_backup', now()); header('Content-Type: application/gzip'); header('Cache-Control: no-store'); header('Content-Length: ' . filesize($f)); header('Content-Disposition: attachment; filename="mutun-' . date('Y-m-d-Hi') . '.sql.gz"'); readfile($f); exit;
  }],
];
function dummy_hash(): string { $h = setting('dummy'); if (!$h) { $h = hash_pass(bin2hex(random_bytes(16))); setting('dummy', $h); } return $h; }

try {
  if (cfg('__missing')) fail('setup', 'النظام لم يُثبَّت بعد.', 503);
  if (cfg('https_only') && !is_https()) fail('https', 'افتح النظام عبر رابط آمن (https).', 403);
  $a = (string)($_GET['a'] ?? ''); $post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST'; $r = ($post ? $POST : $GET)[$a] ?? fail('unknown', 'إجراء غير معروف.', 404);
  $in = $_GET;
  if ($post) {
    // الطلب من صفحاتنا وحدها: ترويسة مخصصة وصيغة JSON لا يستطيع موقع آخر إرسالهما، ثم رمز CSRF للجلسة
    if (!str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') || ($_SERVER['HTTP_X_MUTUN'] ?? '') !== '1') fail('origin', 'طلب مرفوض.', 403);
    if (in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin', ['cross-site', 'same-site'], true)) fail('origin', 'طلب مرفوض.', 403);
    $raw = file_get_contents('php://input', false, null, 0, 12000000); $in = json_decode((string)$raw, true, 64); if (!is_array($in)) fail('bad', 'طلب غير صحيح.');
  }
  $c = current_user();
  if ($r[0] !== 'any') {
    if (!$c) fail('auth', 'انتهت الجلسة. سجّل الدخول من جديد.', 401);
    if ($c[0]['must_change'] && $r[0] !== 'locked') fail('must_change', 'غيّر كلمة السر المؤقتة أولًا.', 403);
    if ($post && !hash_equals($c[1]['csrf'], (string)($_SERVER['HTTP_X_CSRF'] ?? ''))) fail('csrf', 'انتهت صلاحية الصفحة. حدّثها وحاول مرة أخرى.', 403);
    if ($r[0] === 'admin') need_admin($c[0]);
  }
  $d = ($r[1])($in, $c);
  if (random_int(1, 200) === 1 && (setting('last_purge') ?? '') < now(-43200)) purge();
  if ($a === 'admin.overview' && (setting('last_purge') ?? '') < now(-43200)) purge();
  out(['ok' => true] + $d);
} catch (ApiError $e) { out(['ok' => false, 'error' => $e->slug, 'message' => $e->getMessage()] + $e->extra, $e->http); }
catch (Throwable $e) { log_error(get_class($e) . ' ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine()); out(['ok' => false, 'error' => 'server', 'message' => 'حدث خطأ في الخادم. حاول بعد قليل.'], 500); }
