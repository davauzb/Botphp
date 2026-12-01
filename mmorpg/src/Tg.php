<?php
// Telegram Bot API yordamchilari.

function tg(string $method, array $params = []): ?array
{
    $ch = curl_init('https://api.telegram.org/bot' . cfg('bot_token') . '/' . $method);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode($params, JSON_UNESCAPED_UNICODE),
        CURLOPT_TIMEOUT => 20,
    ]);
    $res = curl_exec($ch);
    curl_close($ch);
    return $res ? json_decode($res, true) : null;
}

function tg_photo_file($chatId, string $path, string $caption = ''): ?array
{
    $ch = curl_init('https://api.telegram.org/bot' . cfg('bot_token') . '/sendPhoto');
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_POST => true, CURLOPT_TIMEOUT => 60,
        CURLOPT_POSTFIELDS => ['chat_id' => $chatId, 'caption' => $caption, 'parse_mode' => 'HTML', 'photo' => new CURLFile($path, 'image/jpeg', 'art.jpg')]]);
    $res = curl_exec($ch);
    curl_close($ch);
    return $res ? json_decode($res, true) : null;
}

function tg_send($chatId, string $text, array $extra = []): ?array
{
    return tg('sendMessage', array_merge([
        'chat_id' => $chatId,
        'text' => $text,
        'parse_mode' => 'HTML',
        'disable_web_page_preview' => true,
    ], $extra));
}

function kb_webapp(string $text = "🎮 O'yinni ochish"): array
{
    return ['reply_markup' => ['inline_keyboard' => [[['text' => $text, 'web_app' => ['url' => webapp_url()]]]]]];
}

/** Bot komandalarini va menyu tugmasini (WebApp) hamma foydalanuvchilar uchun yangilash */
function tg_sync_menus(): array
{
    $r = [];
    $r['commands'] = tg('setMyCommands', ['commands' => [
        ['command' => 'start', 'description' => "🎮 O'yinni boshlash"],
        ['command' => 'oyin', 'description' => "🌑 Soyalar dunyosini ochish"],
        ['command' => 'yordam', 'description' => "📖 Qo'llanma"],
    ]]);
    $r['menu'] = tg('setChatMenuButton', ['menu_button' => [
        'type' => 'web_app',
        'text' => "🎮 O'yin",
        'web_app' => ['url' => webapp_url()],
    ]]);
    $r['desc'] = tg('setMyShortDescription', ['short_description' =>
        "🌑 Soyalar Dunyosi — sirli qobiliyatlar, NFT qurollar, jang va arena!"]);
    return $r;
}

/** WebApp initData imzosini tekshirish. To'g'ri bo'lsa foydalanuvchi massivini qaytaradi. */
function webapp_auth(string $initData): ?array
{
    if ($initData === '') return null;
    parse_str($initData, $data);
    if (empty($data['hash'])) return null;
    $hash = $data['hash'];
    unset($data['hash']);
    ksort($data);
    $check = [];
    foreach ($data as $k => $v) $check[] = $k . '=' . $v;
    $secret = hash_hmac('sha256', cfg('bot_token'), 'WebAppData', true);
    $calc = hash_hmac('sha256', implode("\n", $check), $secret);
    if (!hash_equals($calc, $hash)) return null;
    if (!empty($data['auth_date']) && time() - (int)$data['auth_date'] > 86400 * 2) return null;
    $user = json_decode($data['user'] ?? '', true);
    if (!$user || empty($user['id'])) return null;
    $user['start_param'] = $data['start_param'] ?? '';
    return $user;
}
