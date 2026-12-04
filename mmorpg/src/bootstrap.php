<?php
// Umumiy yuklovchi: konfiguratsiya, baza, Telegram, o'yin modullari.
define('ROOT', dirname(__DIR__));
date_default_timezone_set('Asia/Tashkent');
mb_internal_encoding('UTF-8');

if (!is_file(ROOT . '/config.php')) {
    http_response_code(500);
    exit('config.php topilmadi.');
}
$GLOBALS['CFG'] = require ROOT . '/config.php';

class GameError extends Exception {}

/**
 * Sozlama olish. Tartib: config.php -> bot ichida admin o'zgartirgan qiymat (baza) -> avtomatik qiymat.
 * config.php da faqat bot_token va admins bo'lishi kifoya.
 */
function cfg(string $path, $default = null)
{
    $v = $GLOBALS['CFG'];
    foreach (explode('.', $path) as $k) {
        if (!is_array($v) || !array_key_exists($k, $v)) return cfg_auto($path, $default);
        $v = $v[$k];
    }
    return $v;
}

function cfg_auto(string $path, $default)
{
    if ($path === 'db_path') return ROOT . '/data/game.db';
    switch ($path) {
        case 'base_url':
            return meta_get('base_url') ?: detect_base_url();
        case 'admin_key':
            return secret_get('admin_key');
        case 'payment.secret':
            return secret_get('pay_secret');
        case 'bot_username':
            $u = meta_get('bot_username');
            if (!$u) {
                $r = tg('getMe');
                $u = $r['result']['username'] ?? '';
                if ($u) meta_set('bot_username', $u);
            }
            return $u;
        case 'payment.card_number':   return meta_get('card_number', '');
        case 'payment.card_holder':   return meta_get('card_holder', '');
        case 'payment.listen_chat_id': return (int)meta_get('listen_chat_id', 0);
        case 'payment.log_chat_id':   return (int)meta_get('log_chat_id', 0);
        case 'payment.stars_enabled': return meta_get('stars', '1') === '1';
        case 'payment.invoice_ttl':   return 900;
        case 'images.model':          return 'flux';
        case 'images.cache':          return true;
        case 'update.repo':           return meta_get('update_repo', 'davauzb/Botphp');
        case 'update.branch':         return meta_get('update_branch', '');
        case 'update.subdir':         return 'mmorpg';
        case 'update.github_token':   return meta_get('github_token', '');
    }
    return $default;
}

/** Bir marta yaratilib bazada saqlanadigan maxfiy kalit */
function secret_get(string $name): string
{
    $v = meta_get('secret_' . $name);
    if (!$v) {
        $v = bin2hex(random_bytes(16));
        meta_set('secret_' . $name, $v);
    }
    return $v;
}

function detect_base_url(): string
{
    $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? $_SERVER['HTTP_HOST'] ?? 'localhost';
    $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    $dir = preg_replace('#/(app)$#', '', $dir);
    return 'https://' . $host . $dir;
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
require_once ROOT . '/src/Images.php';
require_once ROOT . '/src/World.php';
require_once ROOT . '/src/Admin.php';
require_once ROOT . '/src/Quests.php';
require_once ROOT . '/src/Moba.php';
require_once ROOT . '/src/Craft.php';
