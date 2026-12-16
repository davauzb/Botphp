<?php
// Ishlatish: php setwebhook.php https://sizning-sayt.uz/aivideo/bot.php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
$cfg = require (getenv('BOT_CONFIG') ?: __DIR__ . '/config.php');
$url = $argv[1] ?? exit("Ishlatish: php setwebhook.php https://.../bot.php\n");
$params = ['url' => $url, 'allowed_updates' => json_encode(['message', 'callback_query'])];
if ($cfg['webhook_secret'] !== '') $params['secret_token'] = $cfg['webhook_secret'];
$ch = curl_init(rtrim($cfg['telegram_api'], '/') . '/bot' . $cfg['bot_token'] . '/setWebhook');
curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_POSTFIELDS => $params]);
echo curl_exec($ch), "\n";
