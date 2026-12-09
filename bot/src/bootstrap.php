<?php
declare(strict_types=1);

require_once __DIR__ . '/Db.php';
require_once __DIR__ . '/Telegram.php';
require_once __DIR__ . '/WebAppAuth.php';
require_once __DIR__ . '/Store.php';
require_once __DIR__ . '/VideoLink.php';

function app_config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $path = getenv('BOT_CONFIG') ?: dirname(__DIR__) . '/config.php';
        if (!is_file($path)) {
            http_response_code(500);
            exit("config.php topilmadi: config.example.php dan nusxa oling\n");
        }
        $cfg = require $path;
    }
    return $cfg;
}

function app_db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $pdo = Db::connect(app_config()['db_path']);
    }
    return $pdo;
}

function app_tg(): Telegram
{
    static $tg = null;
    if ($tg === null) {
        $tg = new Telegram(app_config()['bot_token']);
    }
    return $tg;
}

function app_store(): Store
{
    static $s = null;
    if ($s === null) {
        $s = new Store(app_db());
    }
    return $s;
}
