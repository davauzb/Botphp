<?php
// Umumiy yuklovchi: konfiguratsiya, baza, Telegram, o'yin modullari.
define('ROOT', dirname(__DIR__));
date_default_timezone_set('Asia/Tashkent');
mb_internal_encoding('UTF-8');

if (!is_file(ROOT . '/config.php')) {
    http_response_code(500);
    exit('config.php topilmadi: config.example.php faylini config.php nomi bilan nusxalang.');
}
$GLOBALS['CFG'] = require ROOT . '/config.php';

class GameError extends Exception {}

function cfg(string $path, $default = null)
{
    $v = $GLOBALS['CFG'];
    foreach (explode('.', $path) as $k) {
        if (!is_array($v) || !array_key_exists($k, $v)) return $default;
        $v = $v[$k];
    }
    return $v;
}

function app_version(): string
{
    $v = @file_get_contents(ROOT . '/version.txt');
    return $v ? trim($v) : '1.0.0';
}

function is_admin($id): bool
{
    return in_array((int)$id, array_map('intval', (array)cfg('admins', [])), true);
}

function webapp_url(): string
{
    return rtrim((string)cfg('base_url'), '/') . '/app/?v=' . rawurlencode(app_version());
}

function webhook_secret(): string
{
    return substr(hash('sha256', cfg('bot_token') . '|webhook'), 0, 40);
}

/** Telegram'ga 200 javobini darhol qaytarib, skriptni fon rejimida davom ettirish */
function respond_early(string $body = 'ok'): void
{
    ignore_user_abort(true);
    @set_time_limit(0);
    if (function_exists('fastcgi_finish_request')) {
        echo $body;
        fastcgi_finish_request();
        return;
    }
    while (ob_get_level()) ob_end_clean();
    header('Connection: close');
    header('Content-Length: ' . strlen($body));
    echo $body;
    flush();
}

function rnd(): float
{
    return mt_rand() / mt_getrandmax();
}

function chance(float $percent): bool
{
    return $percent > 0 && rnd() * 100 < $percent;
}

function weighted_pick(array $weights)
{
    $sum = array_sum($weights);
    if ($sum <= 0) return array_key_first($weights);
    $r = rnd() * $sum;
    foreach ($weights as $k => $w) {
        $r -= $w;
        if ($r <= 0) return $k;
    }
    return array_key_last($weights);
}

function is_night(): bool
{
    $h = (int)date('G');
    return $h >= 22 || $h < 5;
}

require_once ROOT . '/src/DB.php';
require_once ROOT . '/src/Tg.php';
require_once ROOT . '/src/data.php';
require_once ROOT . '/src/Player.php';
require_once ROOT . '/src/Nft.php';
require_once ROOT . '/src/Battle.php';
require_once ROOT . '/src/Shop.php';
require_once ROOT . '/src/Payment.php';
require_once ROOT . '/src/Updater.php';
