<?php
// php tests/run_test.php  — soxta server bilan to'liq jarayonni sinaydi
declare(strict_types=1);
$tmp = sys_get_temp_dir() . '/aivideo_test_' . getmypid();
mkdir($tmp);
$log = "$tmp/calls.log";
putenv("MOCK_LOG=$log");
@unlink(sys_get_temp_dir() . '/mock_fail');
$srv = proc_open(['php', '-S', '127.0.0.1:8099', __DIR__ . '/mock_server.php'], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $p, null, ['MOCK_LOG' => $log]);
usleep(400000);

require __DIR__ . '/../src/App.php';
$cfg = require __DIR__ . '/../config.example.php';
$cfg = array_merge($cfg, ['bot_token' => 'TEST', 'fal_key' => 'FALKEY', 'admin_ids' => [1], 'db_path' => "$tmp/bot.db",
    'telegram_api' => 'http://127.0.0.1:8099', 'fal_queue' => 'http://127.0.0.1:8099']);
$app = new App($cfg);

$calls = function () use ($log) { $l = array_map(fn($x) => json_decode($x, true), array_filter(explode("\n", (string)@file_get_contents($log)))); file_put_contents($log, ''); return $l; };
$msg = fn(int $uid, array $extra) => ['update_id' => 1, 'message' => ['message_id' => 5, 'from' => ['id' => $uid, 'first_name' => 'Ali'], 'chat' => ['id' => $uid]] + $extra];
$cb = fn(int $uid, string $data) => ['update_id' => 2, 'callback_query' => ['id' => 'q', 'data' => $data, 'from' => ['id' => $uid], 'message' => ['message_id' => 7, 'chat' => ['id' => $uid]]]];
$fails = 0;
$check = function (bool $ok, string $name) use (&$fails) { echo ($ok ? '✓ ' : '✗ ') . $name . "\n"; if (!$ok) $fails++; };
$texts = fn(array $c) => implode("\n---\n", array_map(fn($x) => $x['body']['text'] ?? $x['body']['caption'] ?? '', $c));

// 1. /start
$app->handleUpdate($msg(10, ['text' => '/start']));
$c = $calls();
$check(str_contains($texts($c), 'Balansingiz: <b>3</b>'), '/start: 3 bepul kredit');

// 2. Rasm + caption → kamera menyusi
$app->handleUpdate($msg(10, ['photo' => [['file_id' => 'small'], ['file_id' => 'big']], 'caption' => 'girl smiles']));
$c = $calls();
$check(str_contains($texts($c), 'Kamera harakatini'), 'rasm+caption → kamera menyusi');

// 3. Kamera → model → tasdiq → yaratish
$app->handleUpdate($cb(10, 'm:orbit')); $c = $calls();
$check(str_contains($texts($c), 'AI modelni tanlang'), 'kamera tanlandi → modellar');
$app->handleUpdate($cb(10, 'mod:kling')); $c = $calls();
$check(str_contains($texts($c), 'Narxi: <b>2</b>'), 'model → tasdiqlash oynasi');
$app->handleUpdate($cb(10, 'go')); $c = $calls();
$sub = array_values(array_filter($c, fn($x) => str_starts_with($x['uri'], '/fal-ai/')))[0] ?? null;
$check($sub && $sub['uri'] === '/fal-ai/kling-video/v2.1/standard/image-to-video', 'fal.ai ga to\'g\'ri modelga yuborildi');
$check($sub && $sub['auth'] === 'Key FALKEY', 'Authorization: Key ...');
$check($sub && str_starts_with($sub['body']['image_url'], 'data:image/jpeg;base64,') && !str_contains(json_encode($sub['body']), 'TEST'), 'rasm data-URI, bot tokeni oshkor emas');
$check($sub && str_contains($sub['body']['prompt'], 'girl smiles') && str_contains($sub['body']['prompt'], 'orbits 360') && $sub['body']['duration'] === '5', 'prompt + kamera + duration');
$getFile = array_values(array_filter($c, fn($x) => str_ends_with($x['uri'], '/getFile')))[0] ?? null;
$check($getFile && $getFile['body']['file_id'] === 'big', 'eng katta rasm olindi');
$check(str_contains($texts($c), 'Video tayyorlanmoqda'), 'foydalanuvchiga "tayyorlanmoqda"');

// 4. Worker → video yuboriladi
$n = $app->processJobs(); $c = $calls();
$vid = array_values(array_filter($c, fn($x) => str_ends_with($x['uri'], '/sendVideo')))[0] ?? null;
$check($n === 1 && $vid && $vid['body']['video'] === 'https://cdn.example/out.mp4', 'worker video yubordi');
$check($app->processJobs() === 0, 'qayta yuborilmaydi');

// 5. Balans 3-2 = 1; matndan video veo (4) → kredit yetmaydi
$app->handleUpdate($msg(10, ['text' => '💰 Balans'])); $c = $calls();
$check(str_contains($texts($c), '<b>1</b> kredit'), 'balans 1 qoldi');
$app->handleUpdate($msg(10, ['text' => '✍️ Matndan video']));
$app->handleUpdate($msg(10, ['text' => 'car <drift> at night']));
$c = $calls();
$check(str_contains($texts($c), 'formatini'), 'matn → format so\'raldi');
$app->handleUpdate($cb(10, 'ar:9:16'));
$app->handleUpdate($cb(10, 'm:fpv'));
$app->handleUpdate($cb(10, 'mod:veo'));
$c = $calls();
$check(str_contains($texts($c), 'car &lt;drift&gt;'), 'HTML escape');
$app->handleUpdate($cb(10, 'go')); $c = $calls();
$check(str_contains($texts($c), 'Kredit yetarli emas') && !array_filter($c, fn($x) => str_starts_with($x['uri'], '/fal-ai/')), 'kredit yetmasa yuborilmaydi');

// 6. Admin kredit qo'shadi, keyin matndan video, xato → kredit qaytadi
$app->handleUpdate($msg(10, ['text' => '/add 10 5'])); $c = $calls();
$check(!str_contains($texts($c), "qo'shildi"), 'oddiy user /add ishlata olmaydi');
$app->handleUpdate($msg(1, ['text' => '/add 10 5'])); $c = $calls();
$check(str_contains($texts($c), 'Hozir: 6'), 'admin 5 kredit qo\'shdi');
$app->handleUpdate($msg(10, ['text' => '✍️ Matndan video']));
$app->handleUpdate($msg(10, ['text' => 'ocean waves']));
$app->handleUpdate($cb(10, 'ar:16:9'));
$app->handleUpdate($cb(10, 'm:none'));
$app->handleUpdate($cb(10, 'mod:veo'));
$app->handleUpdate($cb(10, 'go')); $c = $calls();
$sub = array_values(array_filter($c, fn($x) => str_starts_with($x['uri'], '/fal-ai/')))[0] ?? null;
$check($sub && $sub['uri'] === '/fal-ai/veo3/fast' && $sub['body']['aspect_ratio'] === '16:9' && !isset($sub['body']['image_url']) && $sub['body']['prompt'] === 'ocean waves', 't2v: veo, 16:9, toza prompt');
$app->handleUpdate($cb(10, 'go')); $c = $calls();
$check(!array_filter($c, fn($x) => str_starts_with($x['uri'], '/fal-ai/')), '"Yaratish" ikki marta bosilsa — qayta yuborilmaydi');
touch(sys_get_temp_dir() . '/mock_fail');
$app->processJobs(); $c = $calls();
$check(str_contains($texts($c), 'kredit balansingizga qaytarildi'), 'xato → xabar');
$app->handleUpdate($msg(10, ['text' => '/balance'])); $c = $calls();
$check(str_contains($texts($c), '<b>6</b> kredit'), 'kredit qaytarildi (6)');

// 7. Eski tugma
$app->handleUpdate($cb(10, 'mod:kling')); $c = $calls();
$check(str_contains($texts($c), 'eskirgan'), 'eski tugma → ogohlantirish');

@unlink(sys_get_temp_dir() . '/mock_fail');
proc_terminate($srv);
echo $fails ? "\n{$fails} ta test YIQILDI\n" : "\nHamma testlar o'tdi ✅\n";
exit($fails ? 1 : 0);
