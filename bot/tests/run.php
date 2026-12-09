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
    'instagram_url' => 'https://instagram.com/x',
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

$vid = fn(string $cap) => $msg(1, '', ['video' => ['file_id' => 'FILE_' . md5($cap)], 'caption' => $cap]);
$bot->handle($vid('#qism 1 1 bepul Qirolning o\'limi'));
$bot->handle($vid('#qism 1 2 Chaqaloq'));
$eps = $store->episodes(1);
check("admin video orqali 2 ta qism qo'shadi", count($eps) === 2);
check("1-qism bepul, 2-qism premium", (int)$eps[0]['is_premium'] === 0 && (int)$eps[1]['is_premium'] === 1);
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

$s = $store->stats();
check("statistika: 1 foydalanuvchi, manba ig", $s['users'] >= 1 && $s['sources'][0]['source'] === 'ig');

echo $fails ? "\n$fails ta test o'tmadi\n" : "\nHamma testlar o'tdi ✅\n";
array_map('unlink', glob("$tmp/*"));
@rmdir($tmp);
exit($fails ? 1 : 0);
