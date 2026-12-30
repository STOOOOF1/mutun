<?php
// مهمة دورية من سطر الأوامر فقط: php private/cron.php
// تحذف السجل المنتهية مدته، وتحفظ نسخة احتياطية، وتُبقي آخر 8 نسخ.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/lib.php';
purge();
umask(0077);
$f = STORE . '/backups/mutun-' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(6)) . '.sql.gz';
$h = fopen($f . '.part', 'xb'); if (!$h) { fwrite(STDERR, "تعذرت الكتابة في مجلد النسخ\n"); exit(1); }
dump_sql(function (string $s) use ($h) { if ($s !== '' && fwrite($h, $s) !== strlen($s)) throw new RuntimeException('disk'); });
fclose($h); rename($f . '.part', $f);
$all = glob(STORE . '/backups/mutun-*.sql.gz'); sort($all);
foreach (array_slice($all, 0, -8) as $old) unlink($old);
setting('last_backup', now());
echo basename($f), "\n";
