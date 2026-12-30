<?php
// لوحة الإدارة: لا تُرسل الصفحة أصلًا إلا لحساب مدير. والبيانات نفسها محمية في الخادم مرة أخرى.
declare(strict_types=1);
require __DIR__ . '/../private/lib.php';
try { $c = cfg('__missing') || (cfg('https_only') && !is_https()) ? null : current_user(); } catch (Throwable $e) { log_error('admin: ' . $e->getMessage()); http_response_code(500); exit('خطأ في الخادم'); }
if (!$c || $c[0]['role'] !== 'admin' || $c[0]['must_change']) { header('Location: ../system/' . ($c ? '' : 'login.html'), true, 302); exit; }
header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-store');
?>
<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>لوحة الإدارة</title><link rel="icon" href="../system/icons/icon-192.png"><link rel="stylesheet" href="../system/ui.css"><link rel="stylesheet" href="admin.css"></head>
<body><header><div class="top"><h1>لوحة الإدارة</h1><a class="btn sec sm" href="../system/">العودة إلى النظام</a></div>
<nav aria-label="أقسام اللوحة"><a href="#overview">نظرة عامة</a><a href="#students">الطلاب</a><a href="#books">مراجعة الكتب <b id="nb"></b></a><a href="#messages">الملاحظات <b id="nm"></b></a><a href="#events">سجل التتبع</a><a href="#log">سجل الإجراءات</a><a href="#backup">النسخ الاحتياطي</a></nav></header>
<main id="m" aria-live="polite"></main><dialog id="d"></dialog><div id="t" role="status" hidden></div>
<script src="../system/net.js"></script><script src="admin.js"></script></body></html>
