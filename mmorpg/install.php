<?php
// 🚀 O'rnatish: brauzerda bir marta oching:
//    https://sayt.uz/mmorpg/install.php?key=ADMIN_KEY
// Webhook, baza, komandalar va WebApp menyu tugmasi o'rnatiladi.
require __DIR__ . '/src/bootstrap.php';

if (!hash_equals((string)cfg('admin_key'), (string)($_GET['key'] ?? ''))) {
    http_response_code(403);
    exit('Kalit noto\'g\'ri');
}

if (($_GET['action'] ?? '') === 'post_update') {
    respond_early('started');
    post_update((int)($_GET['chat'] ?? 0));
    exit;
}

header('Content-Type: text/plain; charset=utf-8');
db();
echo "✅ Baza tayyor (sxema v" . meta_get('schema') . ")\n";

$wh = tg('setWebhook', [
    'url' => rtrim((string)cfg('base_url'), '/') . '/bot.php',
    'secret_token' => webhook_secret(),
    'allowed_updates' => ['message', 'edited_message', 'channel_post', 'edited_channel_post', 'callback_query', 'pre_checkout_query'],
    'drop_pending_updates' => true,
]);
echo 'Webhook: ' . json_encode($wh, JSON_UNESCAPED_UNICODE) . "\n";
echo 'Menyular: ' . json_encode(tg_sync_menus(), JSON_UNESCAPED_UNICODE) . "\n";
meta_set('version', app_version());
echo "\nVersiya: " . app_version() . "\nWebApp: " . webapp_url() . "\n\nTayyor! Botga /start yuboring.\n";
