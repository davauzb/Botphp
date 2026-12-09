<?php
declare(strict_types=1);

/** Oddiy testlar (tarmoqsiz): php tests/run.php */
putenv('TG_DRY_RUN=1');
$tmp = sys_get_temp_dir() . '/botphp_test_' . getmypid();
@mkdir($tmp);
$cfgPath = "$tmp/config.php";
file_put_contents($cfgPath, '<?php return ' . var_export([
    'bot_token' => '123456:TEST', 'bot_username' => 'test_bot', 'webhook_secret' => 'sec',
    'webapp_url' => 'https://example.com/webapp/', 'admins' => [1], 'db_path' => "$tmp/bot.sqlite",
    'premium_price_stars' => 100, 'premium_days' => 30, 'support_contact' => '@support',
    'instagram_url' => 'https://instagram.com/x', 'video_dir' => "$tmp/videos", 'stream_secret' => 'ss',
], true) . ';');
putenv("BOT_CONFIG=$cfgPath");

require dirname(__DIR__) . '/src/bootstrap.php';
require dirname(__DIR__) . '/src/Bot.php';

$fails = 0;
function check(string $name, bool $ok): void
{
    global $fails;
    echo ($ok ? "  ✓ " : "  ✗ ") . $name . "\n";
    if (!$ok) $fails++;
}

$cfg = app_config();
$tg = app_tg();
$store = app_store();
$bot = new Bot($cfg, $tg, $store);
$msg = fn(int $uid, string $text, array $extra = []) => ['message' => [
    'message_id' => 1, 'from' => ['id' => $uid, 'first_name' => "U$uid"], 'chat' => ['id' => $uid, 'type' => 'private'], 'text' => $text,
] + $extra];

echo "WebApp initData tekshiruvi\n";
$user = json_encode(['id' => 42, 'first_name' => 'Ali']);
$fields = ['auth_date' => (string)time(), 'query_id' => 'Q1', 'user' => $user];
ksort($fields);
$dcs = implode("\n", array_map(fn($k, $v) => "$k=$v", array_keys($fields), $fields));
$hash = hash_hmac('sha256', $dcs, hash_hmac('sha256', '123456:TEST', 'WebAppData', true));
$init = http_build_query($fields + ['hash' => $hash]);
check("to'g'ri imzo qabul qilinadi", (WebAppAuth::validate($init, '123456:TEST')['id'] ?? 0) === 42);
check("boshqa token bilan rad etiladi", WebAppAuth::validate($init, '999:OTHER') === null);
check("o'zgartirilgan ma'lumot rad etiladi", WebAppAuth::validate(str_replace('Ali', 'Vali', $init), '123456:TEST') === null);
$old = $fields; $old['auth_date'] = (string)(time() - 200000); ksort($old);
$dcs2 = implode("\n", array_map(fn($k, $v) => "$k=$v", array_keys($old), $old));
$h2 = hash_hmac('sha256', $dcs2, hash_hmac('sha256', '123456:TEST', 'WebAppData', true));
check("eskirgan initData rad etiladi", WebAppAuth::validate(http_build_query($old + ['hash' => $h2]), '123456:TEST') === null);

echo "Bot oqimi\n";
$bot->handle($msg(42, '/start ig'));
check("/start foydalanuvchini manba bilan saqlaydi", ($store->user(42)['source'] ?? '') === 'ig');
check("/start xush kelibsiz xabari yuboradi", end($tg->sent)[0] === 'sendMessage');

$bot->handle($msg(1, '/add_series Oxiridan keyingi boshlanish | Qirol qayta tug\'iladi | https://x/c.jpg'));
check("admin seriya qo'shadi", count($store->seriesList()) === 1);
$bot->handle($msg(42, '/add_series Hack'));
check("oddiy foydalanuvchi seriya qo'sha olmaydi", count($store->seriesList()) === 1);

$vid = fn(string $cap, int $size = 5000000) => $msg(1, '', ['video' => ['file_id' => 'FILE_' . md5($cap), 'file_size' => $size], 'caption' => $cap]);
$bot->handle($vid('#qism 1 1 bepul Qirolning o\'limi'));
$bot->handle($vid('#qism 1 2 Chaqaloq'));
$eps = $store->episodes(1);
check("admin video orqali 2 ta qism qo'shadi", count($eps) === 2);
check("1-qism bepul, 2-qism premium", (int)$eps[0]['is_premium'] === 0 && (int)$eps[1]['is_premium'] === 1);
check("kichik video serverga yuklab olindi", is_file("$tmp/videos/ep1.mp4") && $store->episode(1)['video_path'] === 'ep1.mp4');
$bot->handle($vid('#qism 1 3 Katta', 50 * 1024 * 1024));
$big = $store->episodes(1)[2];
check("20 MB dan katta video yuklanmaydi, qism 'tayyor emas'", !(bool)$big['ready']);
file_put_contents("$tmp/videos/ftp3.mp4", 'x');
$bot->handle($msg(1, "/set_file {$big['id']} ftp3.mp4"));
check("/set_file FTP faylni bog'laydi", $store->episode((int)$big['id'])['video_path'] === 'ftp3.mp4');
$bot->handle($msg(1, "/set_file {$big['id']} ../config.php"));
check("/set_file xavfli yo'lni rad etadi", $store->episode((int)$big['id'])['video_path'] === 'ftp3.mp4');
$bot->handle($vid('#qism 9 1 Xato'));
check("mavjud bo'lmagan seriyaga qism qo'shilmaydi", count($store->episodes(9)) === 0);

echo "To'lov oqimi\n";
check("boshida premium yo'q", !$store->isPremium(42));
$bot->handle(['pre_checkout_query' => ['id' => 'pc1', 'from' => ['id' => 42], 'currency' => 'XTR', 'total_amount' => 100,
    'invoice_payload' => $bot->premiumPayload(42)]]);
check("to'g'ri pre_checkout tasdiqlanadi", end($tg->sent)[1]['ok'] === true);
$bot->handle(['pre_checkout_query' => ['id' => 'pc2', 'from' => ['id' => 42], 'currency' => 'XTR', 'total_amount' => 1,
    'invoice_payload' => $bot->premiumPayload(42)]]);
check("noto'g'ri summa rad etiladi", end($tg->sent)[1]['ok'] === false);
$paid = $msg(42, '', ['successful_payment' => ['currency' => 'XTR', 'total_amount' => 100,
    'invoice_payload' => $bot->premiumPayload(42), 'telegram_payment_charge_id' => 'CH1']]);
$bot->handle($paid);
check("to'lovdan keyin premium faollashadi", $store->isPremium(42));
$until1 = (int)$store->user(42)['premium_until'];
$bot->handle($paid);
check("takroriy to'lov xabari muddatni ikki marta uzaytirmaydi", (int)$store->user(42)['premium_until'] === $until1);
$bot->handle($msg(1, '/refund CH1'));
check("admin to'lovni qaytaradi va premium bekor bo'ladi", !$store->isPremium(42) && (int)$store->payment('CH1')['refunded'] === 1);
check("refundStarPayment chaqirildi", in_array('refundStarPayment', array_column($tg->sent, 0), true));

echo "Xavfsizlik va qulaylik\n";
$bot->handle($msg(1, '/ban 42'));
check("admin foydalanuvchini bloklaydi", $store->isBanned(42));
$before = count($tg->sent);
$bot->handle($msg(42, '/help'));
check("bloklangan foydalanuvchiga bot javob bermaydi", count($tg->sent) === $before);
$bot->handle($msg(1, '/unban 42'));
check("/unban blokdan chiqaradi", !$store->isBanned(42));
$bot->handle($msg(1, '/ban 1'));
check("admin o'zini bloklay olmaydi", !$store->isBanned(1));
$ok = true;
for ($i = 0; $i < 5; $i++) { $ok = $store->rateHit('t:x', 3, 60); }
check("rate limit 3 tadan keyin to'xtatadi", $ok === false);
check("boshqa bucket ta'sirlanmaydi", $store->rateHit('t:y', 3, 60));

$store->touchUser(['id' => 77, 'first_name' => 'F']);
$store->setFollow(77, 1, true);
$store->setFollow(42, 1, true);
check("kuzatuvchilar ro'yxati", count($store->followers(1)) === 2);
$sentBefore = count($tg->sent);
$bot->handle($vid('#qism 1 4 Yangi qism'));
$notes = array_filter(array_slice($tg->sent, $sentBefore), fn($c) => $c[0] === 'sendMessage' && str_contains($c[1]['text'], '4-qism chiqdi'));
check("yangi qismda kuzatuvchilarga xabar ketadi (2 ta)", count($notes) === 2);
$sentBefore = count($tg->sent);
$bot->handle($vid('#qism 1 4 Yangi qism (tahrir)'));
$notes = array_filter(array_slice($tg->sent, $sentBefore), fn($c) => str_contains($c[1]['text'] ?? '', 'chiqdi'));
check("mavjud qism yangilanganda qayta xabar ketmaydi", count($notes) === 0);
$store->setFollow(77, 1, false);
check("kuzatishni bekor qilish", count($store->followers(1)) === 1);

$e1 = (int)$store->episodes(1)[0]['id'];
$store->saveProgress(42, $e1, 120.5, 300);
check("ko'rish joyi saqlanadi va davom ettiriladi", abs($store->progressOf(42, $e1) - 120.5) < 0.01);
check("'Davom ettirish' ro'yxatida chiqadi", count($store->continueWatching(42)) === 1);
$store->saveProgress(42, $e1, 298, 300);
check("oxirigacha ko'rilgani boshidan boshlanadi", $store->progressOf(42, $e1) === 0.0);
check("audit jurnaliga yoziladi", (int)app_db()->query("SELECT COUNT(*) FROM audit_log WHERE action IN ('ban','unban','refund')")->fetchColumn() >= 3);

echo "Video havolalari\n";
$link = VideoLink::make(5, 42, 'ss', 60);
parse_str(parse_url($link, PHP_URL_QUERY), $q);
check("imzolangan havola tekshiruvdan o'tadi", VideoLink::verify(5, 42, (int)$q['x'], $q['s'], 'ss'));
check("boshqa foydalanuvchi uchun ishlamaydi", !VideoLink::verify(5, 43, (int)$q['x'], $q['s'], 'ss'));
check("boshqa qism uchun ishlamaydi", !VideoLink::verify(6, 42, (int)$q['x'], $q['s'], 'ss'));
check("muddati o'tgani ishlamaydi", !VideoLink::verify(5, 42, time() - 1, VideoLink::sign(5, 42, time() - 1, 'ss'), 'ss'));

$s = $store->stats();
check("statistika: foydalanuvchilar va 'ig' manbasi hisoblanadi", $s['users'] >= 2 && in_array('ig', array_column($s['sources'], 'source'), true));

echo $fails ? "\n$fails ta test o'tmadi\n" : "\nHamma testlar o'tdi ✅\n";
array_map('unlink', glob("$tmp/videos/*") ?: []); @rmdir("$tmp/videos");
array_map('unlink', glob("$tmp/*"));
@rmdir($tmp);
exit($fails ? 1 : 0);
