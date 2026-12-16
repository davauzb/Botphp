<?php
// Webhook manzili: https://sizning-sayt.uz/aivideo/bot.php
// Webhooksiz ishga tushirish (kompyuter/VPS): php bot.php --poll
declare(strict_types=1);
$app = require __DIR__ . '/bootstrap.php';

if (PHP_SAPI === 'cli') {
    if (in_array('--poll', $argv, true)) {
        $app->poll();
    } else {
        echo "Ishlatish: php bot.php --poll\n";
    }
    exit;
}

$cfg = require (getenv('BOT_CONFIG') ?: __DIR__ . '/config.php');
if ($cfg['webhook_secret'] !== '' && !hash_equals($cfg['webhook_secret'], $_SERVER['HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'] ?? '')) {
    http_response_code(403);
    exit;
}
$update = json_decode(file_get_contents('php://input') ?: '', true);
if (is_array($update)) {
    try {
        $app->handleUpdate($update);
    } catch (Throwable $e) {
        error_log('aivideo bot: ' . $e->getMessage());
    }
}
echo 'ok';
