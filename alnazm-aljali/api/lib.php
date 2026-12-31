<?php
declare(strict_types=1);
// نظام حسابات ومزامنة «رحلتي مع النظم الجلي» — PHP + MariaDB (PDO).
// الأسرار في private/config.php على الخادم فقط (انظر config.example.php)، لا في المستودع.

const POEM_VERSION = 'nazm-jali-ihmirar-2c519a9fb31f1de4';
const SESSION_COOKIE = 'jly_session';
const SESSION_DAYS = 90;
const MAX_STATE_BYTES = 2000000;

function load_config(): array {
    $p = __DIR__ . '/private/config.php';
    if (!is_file($p)) throw new RuntimeException('config-missing');
    $c = require $p;
    if (!is_array($c)) throw new RuntimeException('config-invalid');
    return $c;
}

interface Store {
    public function findUserBy(string $field, string $value): ?array; // username|phone|email|id
    public function createUser(array $u): int;
    public function updateUser(int $id, array $fields): void;
    public function listUsers(): array;
    public function createSession(string $tokenHash, int $userId, string $csrf, string $expires): void;
    public function findSession(string $tokenHash): ?array;
    public function deleteSession(string $tokenHash): void;
    public function deleteUserSessions(int $userId): void;
    public function getState(int $userId): ?array; // {state:array, rev:int, updated_at:string}
    public function putState(int $userId, array $state): int; // يعيد rev الجديد
    public function countAttempts(string $key, string $since): int;
    public function addAttempt(string $key): void;
    public function clearAttempts(string $key): void;
}

final class PdoStore implements Store {
    private PDO $pdo;
    public function __construct(array $cfg) {
        $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $cfg['db_host'], $cfg['db_name']);
        $this->pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
    private function one(string $sql, array $a): ?array {
        $s = $this->pdo->prepare($sql); $s->execute($a);
        $r = $s->fetch(); return $r === false ? null : $r;
    }
    public function findUserBy(string $field, string $value): ?array {
        if (!in_array($field, ['username','phone','email','id'], true)) return null;
        return $this->one("SELECT * FROM users WHERE $field = ?", [$value]);
    }
    public function createUser(array $u): int {
        $s = $this->pdo->prepare('INSERT INTO users (username,phone,email,full_name,pass_hash,must_change,created_at) VALUES (?,?,?,?,?,0,UTC_TIMESTAMP())');
        $s->execute([$u['username'],$u['phone'],$u['email'],$u['full_name'],$u['pass_hash']]);
        return (int)$this->pdo->lastInsertId();
    }
    public function updateUser(int $id, array $fields): void {
        $allowed = ['pass_hash','must_change','full_name','email','last_login_at'];
        $sets = []; $vals = [];
        foreach ($fields as $k => $v) if (in_array($k, $allowed, true)) { $sets[] = "$k = ?"; $vals[] = $v; }
        if (!$sets) return;
        $vals[] = $id;
        $this->pdo->prepare('UPDATE users SET ' . implode(',', $sets) . ' WHERE id = ?')->execute($vals);
    }
    public function listUsers(): array {
        return $this->pdo->query('SELECT id,username,phone,email,full_name,must_change,created_at,last_login_at FROM users ORDER BY id')->fetchAll();
    }
    public function createSession(string $h, int $uid, string $csrf, string $exp): void {
        $this->pdo->prepare('INSERT INTO sessions (token_hash,user_id,csrf,expires_at,created_at) VALUES (?,?,?,?,UTC_TIMESTAMP())')
            ->execute([$h,$uid,$csrf,$exp]);
    }
    public function findSession(string $h): ?array {
        return $this->one('SELECT * FROM sessions WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP()', [$h]);
    }
    public function deleteSession(string $h): void { $this->pdo->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([$h]); }
    public function deleteUserSessions(int $uid): void { $this->pdo->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$uid]); }
    public function getState(int $uid): ?array {
        $r = $this->one('SELECT state_json, rev, updated_at FROM user_state WHERE user_id = ?', [$uid]);
        if (!$r) return null;
        return ['state' => json_decode($r['state_json'], true), 'rev' => (int)$r['rev'], 'updated_at' => $r['updated_at']];
    }
    public function putState(int $uid, array $state): int {
        $json = json_encode($state, JSON_UNESCAPED_UNICODE);
        $this->pdo->beginTransaction();
        try {
            $cur = $this->one('SELECT rev FROM user_state WHERE user_id = ? FOR UPDATE', [$uid]);
            $rev = $cur ? (int)$cur['rev'] + 1 : 1;
            if ($cur) $this->pdo->prepare('UPDATE user_state SET state_json=?, rev=?, updated_at=UTC_TIMESTAMP() WHERE user_id=?')->execute([$json,$rev,$uid]);
            else $this->pdo->prepare('INSERT INTO user_state (user_id,state_json,rev,updated_at) VALUES (?,?,?,UTC_TIMESTAMP())')->execute([$uid,$json,$rev]);
            $this->pdo->commit();
            return $rev;
        } catch (Throwable $e) { $this->pdo->rollBack(); throw $e; }
    }
    public function countAttempts(string $key, string $since): int {
        $r = $this->one('SELECT COUNT(*) c FROM login_attempts WHERE attempt_key = ? AND created_at >= ?', [$key,$since]);
        return (int)($r['c'] ?? 0);
    }
    public function addAttempt(string $key): void {
        $this->pdo->prepare('INSERT INTO login_attempts (attempt_key,created_at) VALUES (?,UTC_TIMESTAMP())')->execute([$key]);
    }
    public function clearAttempts(string $key): void { $this->pdo->prepare('DELETE FROM login_attempts WHERE attempt_key = ?')->execute([$key]); }
}

/** مخزن JSON للاختبارات المحلية فقط؛ الإنتاج MariaDB حصرًا. */
final class JsonStore implements Store {
    private array $d; private string $file;
    public function __construct(string $file) {
        $this->file = $file;
        $this->d = is_file($file) ? (json_decode((string)file_get_contents($file), true) ?: []) : [];
        $this->d += ['users'=>[], 'sessions'=>[], 'states'=>[], 'attempts'=>[], 'seq'=>0];
    }
    private function save(): void { file_put_contents($this->file, json_encode($this->d, JSON_UNESCAPED_UNICODE), LOCK_EX); }
    public function findUserBy(string $f, string $v): ?array {
        foreach ($this->d['users'] as $u) if ((string)($u[$f] ?? '') === $v && $v !== '') return $u;
        return null;
    }
    public function createUser(array $u): int {
        $id = ++$this->d['seq'];
        $this->d['users'][] = $u + ['id'=>$id,'must_change'=>0,'created_at'=>gmdate('Y-m-d H:i:s'),'last_login_at'=>null];
        $this->save(); return $id;
    }
    public function updateUser(int $id, array $fields): void {
        foreach ($this->d['users'] as &$u) if ((int)$u['id'] === $id) $u = array_merge($u, $fields);
        $this->save();
    }
    public function listUsers(): array { return $this->d['users']; }
    public function createSession(string $h,int $uid,string $csrf,string $exp): void {
        $this->d['sessions'][$h] = ['token_hash'=>$h,'user_id'=>$uid,'csrf'=>$csrf,'expires_at'=>$exp]; $this->save();
    }
    public function findSession(string $h): ?array {
        $s = $this->d['sessions'][$h] ?? null;
        return ($s && $s['expires_at'] > gmdate('Y-m-d H:i:s')) ? $s : null;
    }
    public function deleteSession(string $h): void { unset($this->d['sessions'][$h]); $this->save(); }
    public function deleteUserSessions(int $uid): void {
        foreach ($this->d['sessions'] as $h=>$s) if ((int)$s['user_id']===$uid) unset($this->d['sessions'][$h]);
        $this->save();
    }
    public function getState(int $uid): ?array { return $this->d['states'][$uid] ?? null; }
    public function putState(int $uid, array $state): int {
        $rev = (int)($this->d['states'][$uid]['rev'] ?? 0) + 1;
        $this->d['states'][$uid] = ['state'=>$state,'rev'=>$rev,'updated_at'=>gmdate('Y-m-d H:i:s')];
        $this->save(); return $rev;
    }
    public function countAttempts(string $key, string $since): int {
        $n=0; foreach ($this->d['attempts'] as $a) if ($a['k']===$key && $a['t']>=$since) $n++;
        return $n;
    }
    public function addAttempt(string $key): void { $this->d['attempts'][]=['k'=>$key,'t'=>gmdate('Y-m-d H:i:s')]; $this->save(); }
    public function clearAttempts(string $key): void {
        $this->d['attempts']=array_values(array_filter($this->d['attempts'], fn($a)=>$a['k']!==$key)); $this->save();
    }
}

function make_store(array $cfg): Store {
    if (($cfg['driver'] ?? 'mysql') === 'json') return new JsonStore($cfg['json_file']);
    return new PdoStore($cfg);
}

// ---------- تحقق المدخلات ----------
function norm_phone(string $p): ?string {
    $p = preg_replace('/[^\d+]/', '', strtr($p, ['٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9']));
    if (str_starts_with($p, '00966')) $p = '+966' . substr($p, 5);
    elseif (str_starts_with($p, '966') && strlen($p) === 12) $p = '+' . $p;
    elseif (preg_match('/^05\d{8}$/', $p)) $p = '+966' . substr($p, 1);
    elseif (preg_match('/^5\d{8}$/', $p)) $p = '+966' . $p;
    return preg_match('/^\+\d{9,15}$/', $p) ? $p : null;
}
function valid_username(string $u): bool { return (bool)preg_match('/^[A-Za-z0-9_.\-]{3,32}$/', $u); }

function public_user(array $u): array {
    return ['id'=>(int)$u['id'],'username'=>$u['username'],'phone'=>$u['phone'],'email'=>$u['email'],
            'fullName'=>$u['full_name'],'mustChange'=>(bool)($u['must_change'] ?? 0)];
}

// ---------- دمج آمن لا يمحو تقدمًا (نفس قواعد الواجهة في src/lib/merge.ts) ----------
// الأبيات: الحالة الأعلى تفوز، المراجعات الأكبر، «يحتاج تثبيتًا» إن وُجد في أيٍّ منهما،
// تواريخ الحفظ الأقدم. الملاحظات والأحداث اتحاد بالمعرّف (الأحدث للملاحظة المعدّلة).
// الخطة الأحدث إنشاءً، الاستثناءات اتحاد، الإعدادات من الوارد (أحدث مزامنة).
function merge_states(?array $stored, array $incoming): array {
    if (!$stored) return $incoming;
    $out = $incoming;
    $verses = $stored['verses'] ?? [];
    foreach (($incoming['verses'] ?? []) as $id => $v) {
        if (!isset($verses[$id])) { $verses[$id] = $v; continue; }
        $a = $verses[$id];
        $m = ['st' => max((int)($a['st'] ?? 0), (int)($v['st'] ?? 0))];
        if (!empty($a['weak']) || !empty($v['weak'])) $m['weak'] = true;
        $at = array_filter([$a['at'] ?? null, $v['at'] ?? null]); if ($at) $m['at'] = min($at);
        $mAt = array_filter([$a['mAt'] ?? null, $v['mAt'] ?? null]); if ($mAt && $m['st'] === 3) $m['mAt'] = min($mAt);
        if (!empty($a['pre']) || !empty($v['pre'])) { if (empty($m['at'])) $m['pre'] = true; }
        $rv = max((int)($a['rv'] ?? 0), (int)($v['rv'] ?? 0)); if ($rv) $m['rv'] = $rv;
        $lr = array_filter([$a['lastRv'] ?? null, $v['lastRv'] ?? null]); if ($lr) $m['lastRv'] = max($lr);
        $verses[$id] = $m;
    }
    $out['verses'] = $verses;
    $notes = [];
    foreach (array_merge($stored['notes'] ?? [], $incoming['notes'] ?? []) as $n) {
        if (!isset($n['id'])) continue;
        if (!isset($notes[$n['id']]) || ($n['updatedAt'] ?? '') >= ($notes[$n['id']]['updatedAt'] ?? '')) $notes[$n['id']] = $n;
    }
    $out['notes'] = array_values($notes);
    $events = [];
    foreach (array_merge($stored['events'] ?? [], $incoming['events'] ?? []) as $e) if (isset($e['id'])) $events[$e['id']] = $e;
    $events = array_values($events);
    usort($events, fn($x,$y) => strcmp((string)($x['ts'] ?? ''), (string)($y['ts'] ?? '')));
    $out['events'] = $events;
    $sp = $stored['plan'] ?? null; $ip = $incoming['plan'] ?? null;
    $out['plan'] = (!$sp) ? $ip : ((!$ip || ($sp['createdAt'] ?? '') > ($ip['createdAt'] ?? '')) ? $sp : $ip);
    $se = $stored['exclusions'] ?? ['weekdays'=>[],'dates'=>[],'ranges'=>[]];
    $ie = $incoming['exclusions'] ?? ['weekdays'=>[],'dates'=>[],'ranges'=>[]];
    $ranges = [];
    foreach (array_merge($se['ranges'] ?? [], $ie['ranges'] ?? []) as $r) $ranges[($r['from'] ?? '').'|'.($r['to'] ?? '').'|'.($r['label'] ?? '')] = $r;
    $out['exclusions'] = [
        'weekdays' => array_values(array_unique(array_merge($se['weekdays'] ?? [], $ie['weekdays'] ?? []))),
        'dates' => array_values(array_unique(array_merge($se['dates'] ?? [], $ie['dates'] ?? []))),
        'ranges' => array_values($ranges),
    ];
    if (empty($out['profile']) && !empty($stored['profile'])) $out['profile'] = $stored['profile'];
    elseif (!empty($out['profile']) && !empty($stored['profile'])) {
        $out['profile']['createdAt'] = min($out['profile']['createdAt'] ?? '9999', $stored['profile']['createdAt'] ?? '9999');
    }
    return $out;
}

function valid_state(mixed $s): bool {
    return is_array($s) && ($s['schemaVersion'] ?? null) === 1
        && ($s['poemVersion'] ?? null) === POEM_VERSION
        && isset($s['verses']) && is_array($s['verses'])
        && isset($s['notes']) && is_array($s['notes'])
        && isset($s['events']) && is_array($s['events']);
}

// ---------- معالج الطلبات (قابل للاختبار دون خادم ويب) ----------
// يعيد [status, bodyArray, setCookie|null]
function handle(Store $store, array $cfg, string $action, string $method, array $input, ?string $cookieToken, ?string $csrfHeader, string $ip): array {
    $err = fn(int $code, string $msg) => [$code, ['ok'=>false,'error'=>$msg], null];
    $session = null; $user = null;
    if ($cookieToken) {
        $session = $store->findSession(hash('sha256', $cookieToken));
        if ($session) $user = $store->findUserBy('id', (string)$session['user_id']);
    }
    $needAuth = function () use ($user, $session, $csrfHeader, $method) {
        if (!$user) return [401, ['ok'=>false,'error'=>'سجّل دخولك أولًا.'], null];
        if ($method === 'POST' && !hash_equals((string)$session['csrf'], (string)$csrfHeader))
            return [403, ['ok'=>false,'error'=>'انتهت الجلسة، حدّث الصفحة وحاول مجددًا.'], null];
        return null;
    };
    $newSession = function (array $u) use ($store) {
        $token = bin2hex(random_bytes(32)); $csrf = bin2hex(random_bytes(16));
        $store->createSession(hash('sha256', $token), (int)$u['id'], $csrf, gmdate('Y-m-d H:i:s', time() + SESSION_DAYS*86400));
        return [$token, $csrf];
    };

    switch ($action) {
    case 'health':
        return [200, ['ok'=>true,'service'=>'jly-api'], null];
    case 'forgot-info':
        $wa = preg_replace('/\D/', '', (string)($cfg['admin_whatsapp'] ?? ''));
        return [200, ['ok'=>true,'whatsapp'=>$wa ? "https://wa.me/$wa?text=" . rawurlencode('السلام عليكم، نسيت كلمة سر حسابي في رحلتي مع النظم الجلي، واسمي/اسم المستخدم: ') : null], null];
    case 'register': {
        if ($method !== 'POST') return $err(405, 'طريقة غير مسموحة.');
        $username = trim((string)($input['username'] ?? ''));
        $full = trim((string)($input['fullName'] ?? ''));
        $phone = norm_phone((string)($input['phone'] ?? ''));
        $email = trim((string)($input['email'] ?? '')) ?: null;
        $pass = (string)($input['password'] ?? '');
        if (!valid_username($username)) return $err(422, 'اسم المستخدم: 3–32 حرفًا إنجليزيًا أو رقمًا أو _ . -');
        if (strlen($full) < 2 || strlen($full) > 80) return $err(422, 'أدخل اسمك الكامل.');
        if (!$phone) return $err(422, 'أدخل رقم جوال صحيحًا.');
        if ($email && !filter_var($email, FILTER_VALIDATE_EMAIL)) return $err(422, 'البريد غير صحيح.');
        if (strlen($pass) < 8) return $err(422, 'كلمة السر 8 أحرف على الأقل.');
        if ($store->findUserBy('username', $username)) return $err(409, 'اسم المستخدم مستعمل، اختر غيره.');
        if ($store->findUserBy('phone', $phone)) return $err(409, 'رقم الجوال مسجل من قبل، سجّل دخولك.');
        if ($email && $store->findUserBy('email', $email)) return $err(409, 'البريد مسجل من قبل.');
        $id = $store->createUser(['username'=>$username,'phone'=>$phone,'email'=>$email,'full_name'=>$full,
            'pass_hash'=>password_hash($pass, PASSWORD_ARGON2ID)]);
        $u = $store->findUserBy('id', (string)$id);
        [$token,$csrf] = $newSession($u);
        return [201, ['ok'=>true,'user'=>public_user($u),'csrf'=>$csrf], $token];
    }
    case 'login': {
        if ($method !== 'POST') return $err(405, 'طريقة غير مسموحة.');
        $ident = trim((string)($input['identifier'] ?? ''));
        $pass = (string)($input['password'] ?? '');
        $key = hash('sha256', $ip . '|' . strtolower($ident));
        if ($store->countAttempts($key, gmdate('Y-m-d H:i:s', time()-900)) >= 10)
            return $err(429, 'محاولات كثيرة، انتظر ربع ساعة ثم حاول.');
        $u = $store->findUserBy('username', $ident);
        if (!$u && ($p = norm_phone($ident))) $u = $store->findUserBy('phone', $p);
        if (!$u && str_contains($ident, '@')) $u = $store->findUserBy('email', $ident);
        if (!$u || !password_verify($pass, (string)$u['pass_hash'])) {
            $store->addAttempt($key);
            return $err(401, 'بيانات الدخول غير صحيحة.');
        }
        $store->clearAttempts($key);
        $store->updateUser((int)$u['id'], ['last_login_at'=>gmdate('Y-m-d H:i:s')]);
        [$token,$csrf] = $newSession($u);
        return [200, ['ok'=>true,'user'=>public_user($u),'csrf'=>$csrf], $token];
    }
    case 'logout': {
        if ($cookieToken) $store->deleteSession(hash('sha256', $cookieToken));
        return [200, ['ok'=>true], ''];
    }
    case 'me': {
        if (!$user) return [200, ['ok'=>true,'user'=>null], null];
        return [200, ['ok'=>true,'user'=>public_user($user),'csrf'=>$session['csrf']], null];
    }
    case 'change-password': {
        if ($r = $needAuth()) return $r;
        $cur = (string)($input['current'] ?? ''); $new = (string)($input['new'] ?? '');
        if (!password_verify($cur, (string)$user['pass_hash'])) return $err(401, 'كلمة السر الحالية غير صحيحة.');
        if (strlen($new) < 8) return $err(422, 'كلمة السر الجديدة 8 أحرف على الأقل.');
        $store->updateUser((int)$user['id'], ['pass_hash'=>password_hash($new, PASSWORD_ARGON2ID),'must_change'=>0]);
        $store->deleteUserSessions((int)$user['id']);
        $u = $store->findUserBy('id', (string)$user['id']);
        [$token,$csrf] = $newSession($u);
        return [200, ['ok'=>true,'user'=>public_user($u),'csrf'=>$csrf], $token];
    }
    case 'sync': {
        if ($r = $needAuth()) return $r;
        if (!empty($user['must_change'])) return $err(403, 'غيّر كلمة السر المؤقتة أولًا.');
        if ($method === 'GET') {
            $cur = $store->getState((int)$user['id']);
            return [200, ['ok'=>true,'state'=>$cur['state'] ?? null,'rev'=>$cur['rev'] ?? 0], null];
        }
        if ($method !== 'POST') return $err(405, 'طريقة غير مسموحة.');
        $incoming = $input['state'] ?? null;
        if (!valid_state($incoming)) return $err(422, 'بيانات المزامنة غير صالحة أو من إصدار منظومة مختلف.');
        if (strlen((string)json_encode($incoming)) > MAX_STATE_BYTES) return $err(413, 'حجم البيانات كبير جدًا.');
        $cur = $store->getState((int)$user['id']);
        $merged = merge_states($cur['state'] ?? null, $incoming);
        $rev = $store->putState((int)$user['id'], $merged);
        return [200, ['ok'=>true,'state'=>$merged,'rev'=>$rev], null];
    }
    }
    return $err(404, 'طلب غير معروف.');
}
