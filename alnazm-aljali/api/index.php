<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
try {
    $cfg = load_config();
    $store = make_store($cfg);
    $action = (string)($_GET['action'] ?? '');
    $input = [];
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
        $raw = file_get_contents('php://input');
        $input = json_decode($raw ?: '[]', true) ?: [];
    }
    [$status, $body, $cookie] = handle($store, $cfg, $action, $_SERVER['REQUEST_METHOD'] ?? 'GET',
        is_array($input) ? $input : [], $_COOKIE[SESSION_COOKIE] ?? null,
        $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null, $_SERVER['REMOTE_ADDR'] ?? '');
    if ($cookie !== null) {
        setcookie(SESSION_COOKIE, $cookie, [
            'expires' => $cookie === '' ? time()-3600 : time()+SESSION_DAYS*86400,
            'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax',
        ]);
    }
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(503);
    echo json_encode(['ok'=>false,'error'=>'الخدمة غير مهيأة بعد.'], JSON_UNESCAPED_UNICODE);
}
