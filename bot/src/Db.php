<?php
declare(strict_types=1);

final class Db
{
    public static function connect(string $path): PDO
    {
        $dir = dirname($path);
        if (!is_dir($dir)) {
            mkdir($dir, 0700, true);
        }
        $pdo = new PDO('sqlite:' . $path, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $pdo->exec('PRAGMA journal_mode = WAL');
        $pdo->exec('PRAGMA foreign_keys = ON');
        $pdo->exec('PRAGMA busy_timeout = 5000');
        self::migrate($pdo);
        return $pdo;
    }

    private static function migrate(PDO $pdo): void
    {
        $pdo->exec(<<<SQL
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY,          -- Telegram user id
    first_name    TEXT,
    username      TEXT,
    source        TEXT,                         -- /start parametri: ig, tg, ...
    premium_until INTEGER NOT NULL DEFAULT 0,   -- unix vaqt
    created_at    INTEGER NOT NULL,
    last_seen     INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS series (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    cover_url   TEXT NOT NULL DEFAULT '',
    created_at  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS episodes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    series_id  INTEGER NOT NULL REFERENCES series(id) ON DELETE CASCADE,
    number     INTEGER NOT NULL,
    title      TEXT NOT NULL DEFAULT '',
    file_id    TEXT NOT NULL DEFAULT '',        -- Telegram video file_id (ixtiyoriy)
    video_path TEXT NOT NULL DEFAULT '',        -- serverdagi fayl nomi (video_dir ichida)
    is_premium INTEGER NOT NULL DEFAULT 1,
    views      INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    UNIQUE (series_id, number)
);
CREATE TABLE IF NOT EXISTS progress (
    user_id    INTEGER NOT NULL,
    episode_id INTEGER NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
    position   REAL NOT NULL DEFAULT 0,   -- soniya
    duration   REAL NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, episode_id)
);
CREATE INDEX IF NOT EXISTS idx_progress_user ON progress(user_id, updated_at);
CREATE TABLE IF NOT EXISTS follows (
    user_id    INTEGER NOT NULL,
    series_id  INTEGER NOT NULL REFERENCES series(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, series_id)
);
CREATE TABLE IF NOT EXISTS rate_limits (
    bucket TEXT NOT NULL,
    window INTEGER NOT NULL,
    hits   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (bucket, window)
);
CREATE TABLE IF NOT EXISTS audit_log (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id   INTEGER NOT NULL,
    action     TEXT NOT NULL,
    details    TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id            INTEGER NOT NULL,
    stars              INTEGER NOT NULL,
    telegram_charge_id TEXT NOT NULL UNIQUE,
    payload            TEXT NOT NULL,
    refunded           INTEGER NOT NULL DEFAULT 0,
    created_at         INTEGER NOT NULL
);
SQL);
        // Eski bazalar uchun: video_path ustunini qo'shish
        $cols = array_column($pdo->query('PRAGMA table_info(episodes)')->fetchAll(), 'name');
        if (!in_array('video_path', $cols, true)) {
            $pdo->exec("ALTER TABLE episodes ADD COLUMN video_path TEXT NOT NULL DEFAULT ''");
        }
        $ucols = array_column($pdo->query('PRAGMA table_info(users)')->fetchAll(), 'name');
        if (!in_array('banned', $ucols, true)) {
            $pdo->exec('ALTER TABLE users ADD COLUMN banned INTEGER NOT NULL DEFAULT 0');
        }
    }
}
