<?php
// Tayyor videolarni tekshirib yuboradi. Webhook rejimida cron orqali ishga tushiring:
//   * * * * * php /yo'l/aivideo/worker.php
// Yoki doimiy: php worker.php --loop
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
$app = require __DIR__ . '/bootstrap.php';
$loop = in_array('--loop', $argv, true);
$lock = fopen(__DIR__ . '/data/worker.lock', 'c');
if (!flock($lock, LOCK_EX | LOCK_NB)) exit; // boshqa nusxa ishlayapti
do {
    $n = $app->processJobs();
    if ($n) echo date('H:i:s') . " yuborildi: {$n}\n";
    if ($loop) sleep(10);
} while ($loop);
