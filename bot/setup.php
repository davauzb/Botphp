<?php
declare(strict_types=1);

/**
 * Bir martalik sozlash: webhook, menyu tugmasi va buyruqlar ro'yxati.
 * Ishlatish: php setup.php https://sizning-domen.uz/webhook.php
 */
require_once __DIR__ . '/src/bootstrap.php';

$url = $argv[1] ?? '';
if (!str_starts_with($url, 'https://')) {
    fwrite(STDERR, "Ishlatish: php setup.php https://sizning-domen.uz/webhook.php\n");
    exit(1);
}
$cfg = app_config();
$tg = app_tg();
app_db(); // bazani yaratadi

$steps = [
    'setWebhook' => [
        'url' => $url,
        'secret_token' => $cfg['webhook_secret'],
        'allowed_updates' => ['message', 'pre_checkout_query'],
        'drop_pending_updates' => true,
    ],
    'setChatMenuButton' => [
        'menu_button' => ['type' => 'web_app', 'text' => 'Ilova', 'web_app' => ['url' => $cfg['webapp_url']]],
    ],
    'setMyCommands' => [
        'commands' => [
            ['command' => 'start', 'description' => 'Bosh menyu'],
            ['command' => 'premium', 'description' => 'Premium sotib olish'],
            ['command' => 'paysupport', 'description' => "To'lov bo'yicha yordam"],
            ['command' => 'terms', 'description' => 'Shartlar'],
            ['command' => 'help', 'description' => 'Yordam'],
        ],
    ],
];
foreach ($steps as $method => $params) {
    $res = $tg->call($method, $params);
    echo str_pad($method, 20) . (empty($res['ok']) ? 'XATO: ' . ($res['description'] ?? '') : 'OK') . "\n";
}
