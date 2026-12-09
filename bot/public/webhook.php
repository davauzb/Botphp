<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/src/bootstrap.php';
require_once dirname(__DIR__) . '/src/Bot.php';

$cfg = app_config();
// Faqat Telegram'dan kelgan so'rovlarni qabul qilish (setWebhook secret_token)
$secret = $_SERVER['HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'] ?? '';
if (!hash_equals((string)$cfg['webhook_secret'], (string)$secret)) {
    http_response_code(403);
    exit;
}
$update = json_decode((string)file_get_contents('php://input'), true);
if (is_array($update)) {
    try {
        (new Bot($cfg, app_tg(), app_store()))->handle($update);
    } catch (Throwable $e) {
        error_log('webhook xatosi: ' . $e->getMessage());
    }
}
http_response_code(200);
echo 'ok';
