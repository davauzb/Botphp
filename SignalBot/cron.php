<?php
//
// Har 5 daqiqada ishga tushiring (crontab):
//   */5 * * * * php /yo'l/SignalBot/cron.php >> /yo'l/SignalBot/data/cron.log 2>&1
// Yangi signallarni topadi, ochiq signallarni kuzatadi, kuniga bir marta backtestni yangilaydi.
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
require __DIR__ . '/bootstrap.php';
$cfg = app_config(); $e = new Engine($cfg); $tg = new Telegram($cfg['bot_token']);
$owner = (int)$cfg['owner_id']; $kb = Telegram::webAppButton('📈 Signal paneli', $cfg['webapp_url']);
$send = fn($t) => $owner ? $tg->send($owner, $t, $kb) : print(strip_tags($t) . "\n\n");

foreach ($e->track() as $s) $send(update_message($e, $s));
$r = $e->scan();
foreach ($r['new'] as $s) $send(signal_message($e, $s));
foreach ($r['errors'] as $k => $v) echo date('c') . " $k: $v\n";
echo date('c') . ' ok, yangi: ' . count($r['new']) . "\n";
