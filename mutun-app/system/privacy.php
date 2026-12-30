<?php require __DIR__ . '/../private/lib.php'; header('Content-Type: text/html; charset=utf-8'); ?>
<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>الشروط والإفصاح</title><link rel="icon" href="icons/icon-192.png"><link rel="stylesheet" href="ui.css"></head>
<body class="plain"><main class="card wide"><h1>الشروط والإفصاح</h1><p class="mut">ما الذي نجمعه عنك، ولماذا، ومن يراه.</p>
<?= privacy_html() ?>
<p class="mut">رقم النسخة: <code><?= privacy_version() ?></code></p><p><a href="./">العودة</a></p></main></body></html>
