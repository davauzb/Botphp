<?php
/**
 * Telegram bot (PHP, webhook).
 *
 * Imkoniyatlar:
 *  - /start, asosiy menyu (reply klaviatura)
 *  - Majburiy kanal obunasi tekshiruvi
 *  - Foydalanuvchilarni JSON faylda saqlash
 *  - Admin panel: statistika, hammaga xabar yuborish (rassilka)
 *  - Adminga murojaat (fikr-mulohaza) yuborish
 */

declare(strict_types=1);

$config = require __DIR__ . '/config.php';
define('API_URL', 'https://api.telegram.org/bot' . $config['token'] . '/');

if (!is_dir($config['data_dir'])) {
    mkdir($config['data_dir'], 0755, true);
}

// ───────────── Yordamchi funksiyalar ─────────────

function bot(string $method, array $params = []): ?array
{
    foreach ($params as $k => $v) {
        if (is_array($v)) {
            $params[$k] = json_encode($v, JSON_UNESCAPED_UNICODE);
        }
    }
    $ch = curl_init(API_URL . $method);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $params,
        CURLOPT_TIMEOUT        => 20,
    ]);
    $res = curl_exec($ch);
    curl_close($ch);
    return $res === false ? null : json_decode($res, true);
}

function send($chatId, string $text, array $extra = []): ?array
{
    return bot('sendMessage', array_merge([
        'chat_id'    => $chatId,
        'text'       => $text,
        'parse_mode' => 'HTML',
    ], $extra));
}

function db_path(string $name): string
{
    global $config;
    return $config['data_dir'] . '/' . $name . '.json';
}

function db_get(string $name): array
{
    $f = db_path($name);
    return is_file($f) ? (json_decode((string)file_get_contents($f), true) ?: []) : [];
}

function db_set(string $name, array $data): void
{
    file_put_contents(db_path($name), json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
}

function get_step(int $uid): string
{
    return db_get('steps')[$uid] ?? '';
}

function set_step(int $uid, string $step): void
{
    $steps = db_get('steps');
    if ($step === '') {
        unset($steps[$uid]);
    } else {
        $steps[$uid] = $step;
    }
    db_set('steps', $steps);
}

function is_admin(int $uid): bool
{
    global $config;
    return in_array($uid, $config['admins'], true);
}

function esc(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

/** Obuna bo'lmagan kanallar ro'yxatini qaytaradi */
function unsubscribed_channels(int $uid): array
{
    global $config;
    $left = [];
    foreach ($config['channels'] as $ch) {
        $r = bot('getChatMember', ['chat_id' => $ch, 'user_id' => $uid]);
        $status = $r['result']['status'] ?? 'left';
        if (in_array($status, ['left', 'kicked'], true)) {
            $left[] = $ch;
        }
    }
    return $left;
}

// ───────────── Klaviaturalar ─────────────

function main_menu(int $uid): array
{
    $rows = [
        [['text' => "ℹ️ Bot haqida"], ['text' => "👤 Profilim"]],
        [['text' => "✉️ Adminga yozish"]],
    ];
    if (is_admin($uid)) {
        $rows[] = [['text' => "🛠 Admin panel"]];
    }
    return ['keyboard' => $rows, 'resize_keyboard' => true];
}

function admin_menu(): array
{
    return ['keyboard' => [
        [['text' => "📊 Statistika"], ['text' => "📨 Xabar yuborish"]],
        [['text' => "⬅️ Orqaga"]],
    ], 'resize_keyboard' => true];
}

function cancel_kb(): array
{
    return ['keyboard' => [[['text' => "❌ Bekor qilish"]]], 'resize_keyboard' => true];
}

function subscribe_kb(array $channels): array
{
    $rows = [];
    foreach ($channels as $ch) {
        $name = ltrim((string)$ch, '@');
        $rows[] = [['text' => "➕ $ch", 'url' => "https://t.me/$name"]];
    }
    $rows[] = [['text' => "✅ Tekshirish", 'callback_data' => 'check_sub']];
    return ['inline_keyboard' => $rows];
}

// ───────────── Update'ni o'qish ─────────────

$update = json_decode((string)file_get_contents('php://input'), true);
if (!$update) {
    echo 'Bot ishlayapti ✅';
    exit;
}

$message  = $update['message'] ?? null;
$callback = $update['callback_query'] ?? null;

// ───────────── Callback (inline tugmalar) ─────────────

if ($callback) {
    $uid  = (int)$callback['from']['id'];
    $cid  = $callback['message']['chat']['id'];
    $mid  = $callback['message']['message_id'];
    $data = $callback['data'] ?? '';

    if ($data === 'check_sub') {
        $left = unsubscribed_channels($uid);
        if ($left) {
            bot('answerCallbackQuery', [
                'callback_query_id' => $callback['id'],
                'text'              => "❗ Hali barcha kanallarga obuna bo'lmadingiz",
                'show_alert'        => true,
            ]);
        } else {
            bot('answerCallbackQuery', ['callback_query_id' => $callback['id']]);
            bot('deleteMessage', ['chat_id' => $cid, 'message_id' => $mid]);
            send($cid, "✅ Rahmat! Endi botdan foydalanishingiz mumkin.", ['reply_markup' => main_menu($uid)]);
        }
        exit;
    }

    bot('answerCallbackQuery', ['callback_query_id' => $callback['id']]);
    exit;
}

if (!$message || ($message['chat']['type'] ?? '') !== 'private') {
    exit; // faqat shaxsiy chatlarda ishlaydi
}

$uid  = (int)$message['from']['id'];
$cid  = $message['chat']['id'];
$text = $message['text'] ?? '';
$name = esc($message['from']['first_name'] ?? 'Foydalanuvchi');

// Foydalanuvchini saqlash
$users = db_get('users');
if (!isset($users[$uid])) {
    $users[$uid] = [
        'name'     => $message['from']['first_name'] ?? '',
        'username' => $message['from']['username'] ?? '',
        'joined'   => date('Y-m-d H:i:s'),
    ];
    db_set('users', $users);
}

// Majburiy obuna (adminlar uchun tekshirilmaydi)
if (!is_admin($uid) && $config['channels']) {
    $left = unsubscribed_channels($uid);
    if ($left) {
        send($cid, "📢 Botdan foydalanish uchun quyidagi kanallarga obuna bo'ling:", [
            'reply_markup' => subscribe_kb($left),
        ]);
        exit;
    }
}

$step = get_step($uid);

// ───────────── Bekor qilish / orqaga ─────────────

if ($text === "❌ Bekor qilish" || $text === "⬅️ Orqaga" || $text === '/start') {
    set_step($uid, '');
    if ($text === '/start') {
        send($cid, "👋 Assalomu alaykum, <b>$name</b>!\n\nBotimizga xush kelibsiz. Quyidagi menyudan tanlang 👇", [
            'reply_markup' => main_menu($uid),
        ]);
    } else {
        send($cid, "🏠 Asosiy menyu", ['reply_markup' => main_menu($uid)]);
    }
    exit;
}

// ───────────── Step (bosqichli) holatlar ─────────────

if ($step === 'feedback') {
    set_step($uid, '');
    $uname = $message['from']['username'] ?? '';
    $from  = $uname !== '' ? '@' . $uname : "ID: $uid";
    $map   = db_get('replies'); // admin chatidagi xabar ID → foydalanuvchi ID
    foreach ($config['admins'] as $admin) {
        $h = send($admin, "📩 <b>Yangi murojaat</b>\n👤 $name ($from)\n🆔 <code>$uid</code>\n\n<i>Javob berish uchun shu xabarga reply qiling.</i>");
        $c = bot('copyMessage', ['chat_id' => $admin, 'from_chat_id' => $cid, 'message_id' => $message['message_id']]);
        if (isset($h['result']['message_id'])) $map[$admin . ':' . $h['result']['message_id']] = $uid;
        if (isset($c['result']['message_id'])) $map[$admin . ':' . $c['result']['message_id']] = $uid;
    }
    db_set('replies', $map);
    send($cid, "✅ Xabaringiz adminga yuborildi. Tez orada javob beriladi.", ['reply_markup' => main_menu($uid)]);
    exit;
}

if ($step === 'broadcast' && is_admin($uid)) {
    set_step($uid, '');
    send($cid, "⏳ Yuborilmoqda...");
    $ok = $fail = 0;
    foreach (array_keys(db_get('users')) as $userId) {
        $r = bot('copyMessage', [
            'chat_id'      => $userId,
            'from_chat_id' => $cid,
            'message_id'   => $message['message_id'],
        ]);
        ($r['ok'] ?? false) ? $ok++ : $fail++;
        usleep(40000); // Telegram limiti: ~30 xabar/soniya
    }
    send($cid, "✅ Yuborildi: <b>$ok</b>\n❌ Yuborilmadi: <b>$fail</b>", ['reply_markup' => admin_menu()]);
    exit;
}

// ───────────── Asosiy menyu ─────────────

switch ($text) {
    case "ℹ️ Bot haqida":
        send($cid, "🤖 Bu bot PHP'da yozilgan.\n\nSavollar bo'lsa — «✉️ Adminga yozish» tugmasini bosing.");
        break;

    case "👤 Profilim":
        $u = $users[$uid];
        $uname = $u['username'] ? '@' . esc($u['username']) : "—";
        send($cid, "👤 <b>Profil</b>\n\n🆔 ID: <code>$uid</code>\n📛 Ism: $name\n🔗 Username: $uname\n📅 Qo'shilgan: {$u['joined']}");
        break;

    case "✉️ Adminga yozish":
        set_step($uid, 'feedback');
        send($cid, "✍️ Xabaringizni yozing (matn, rasm, video — farqi yo'q):", ['reply_markup' => cancel_kb()]);
        break;

    case "🛠 Admin panel":
        if (is_admin($uid)) {
            send($cid, "🛠 Admin panel", ['reply_markup' => admin_menu()]);
        }
        break;

    case "📊 Statistika":
        if (is_admin($uid)) {
            $all   = db_get('users');
            $today = count(array_filter($all, fn($u) => str_starts_with($u['joined'] ?? '', date('Y-m-d'))));
            send($cid, "📊 <b>Statistika</b>\n\n👥 Jami: <b>" . count($all) . "</b>\n🆕 Bugun: <b>$today</b>");
        }
        break;

    case "📨 Xabar yuborish":
        if (is_admin($uid)) {
            set_step($uid, 'broadcast');
            send($cid, "📨 Hammaga yuboriladigan xabarni yuboring (matn, rasm, video...):", ['reply_markup' => cancel_kb()]);
        }
        break;

    default:
        // Admin murojaatga "reply" qilsa — javobni foydalanuvchiga yuborish
        $replyKey = $uid . ':' . ($message['reply_to_message']['message_id'] ?? 0);
        $target   = db_get('replies')[$replyKey] ?? null;
        if (is_admin($uid) && $target) {
            send($target, "📬 <b>Admin javobi:</b>");
            bot('copyMessage', ['chat_id' => $target, 'from_chat_id' => $cid, 'message_id' => $message['message_id']]);
            send($cid, "✅ Javob yuborildi.");
            break;
        }
        send($cid, "🤷 Tushunmadim. Menyudan foydalaning 👇", ['reply_markup' => main_menu($uid)]);
}
