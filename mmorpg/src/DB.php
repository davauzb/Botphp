<?php
// SQLite ulanishi va avtomatik migratsiyalar.
// Yangi jadval/ustun kerak bo'lsa: db_migrations() oxiriga yangi element qo'shing.
// /yangilash dan keyin migratsiyalar o'zi ishlaydi, eski ma'lumotlar saqlanib qoladi.

function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $path = cfg('db_path', ROOT . '/data/game.db');
    if (!is_dir(dirname($path))) @mkdir(dirname($path), 0775, true);
    $pdo = new PDO('sqlite:' . $path);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=8000; PRAGMA foreign_keys=ON;');
    db_migrate($pdo);
    return $pdo;
}

function q(string $sql, array $params = []): PDOStatement
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st;
}
function row(string $sql, array $p = []): ?array { $r = q($sql, $p)->fetch(); return $r ?: null; }
function rows(string $sql, array $p = []): array { return q($sql, $p)->fetchAll(); }
function val(string $sql, array $p = []) { $r = q($sql, $p)->fetchColumn(); return $r === false ? null : $r; }

function tx(callable $fn)
{
    $pdo = db();
    $pdo->exec('BEGIN IMMEDIATE');
    try {
        $r = $fn();
        $pdo->exec('COMMIT');
        return $r;
    } catch (Throwable $e) {
        $pdo->exec('ROLLBACK');
        throw $e;
    }
}

function meta_get(string $k, $default = null)
{
    $v = val('SELECT v FROM meta WHERE k=?', [$k]);
    return $v === null ? $default : $v;
}
function meta_set(string $k, $v): void
{
    q('INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', [$k, (string)$v]);
}

function meta_delete(string $k): void
{
    q('DELETE FROM meta WHERE k=?', [$k]);
}

function db_migrations(): array
{
    return [
        1 => "
        CREATE TABLE players(
            id INTEGER PRIMARY KEY,           -- Telegram ID
            username TEXT, first_name TEXT,
            name TEXT,                        -- o'yindagi ism
            element TEXT, trait TEXT, door TEXT,
            ability_id TEXT, ability_stage INTEGER DEFAULT 1,
            level INTEGER DEFAULT 1, xp INTEGER DEFAULT 0,
            hp INTEGER DEFAULT 120, hp_at INTEGER DEFAULT 0,
            energy INTEGER DEFAULT 30, energy_at INTEGER DEFAULT 0,
            gold INTEGER DEFAULT 0, gems INTEGER DEFAULT 0,
            potions INTEGER DEFAULT 0,
            rating INTEGER DEFAULT 1000,
            kills INTEGER DEFAULT 0, boss_kills INTEGER DEFAULT 0, night_kills INTEGER DEFAULT 0,
            chests INTEGER DEFAULT 0, pvp_wins INTEGER DEFAULT 0, pvp_losses INTEGER DEFAULT 0,
            streak INTEGER DEFAULT 0, last_daily TEXT,
            donated INTEGER DEFAULT 0,
            ref_by INTEGER,
            blocked INTEGER DEFAULT 0,
            created_at INTEGER, seen_at INTEGER
        );
        CREATE INDEX idx_players_rating ON players(rating);
        CREATE INDEX idx_players_level ON players(level, xp);

        CREATE TABLE nfts(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            token TEXT UNIQUE,
            tpl TEXT NOT NULL,
            rarity INTEGER NOT NULL,
            plus INTEGER DEFAULT 0,
            serial INTEGER NOT NULL,
            owner_id INTEGER NOT NULL,
            equipped INTEGER DEFAULT 0,
            locked INTEGER DEFAULT 0,
            hash TEXT,
            source TEXT,
            minted_at INTEGER
        );
        CREATE INDEX idx_nfts_owner ON nfts(owner_id);
        CREATE INDEX idx_nfts_tpl ON nfts(tpl, rarity);

        CREATE TABLE nft_log(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nft_id INTEGER, from_id INTEGER, to_id INTEGER,
            action TEXT, price INTEGER, currency TEXT, at INTEGER
        );
        CREATE INDEX idx_nft_log ON nft_log(nft_id);

        CREATE TABLE market(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nft_id INTEGER UNIQUE, seller_id INTEGER,
            price INTEGER, currency TEXT, created_at INTEGER
        );

        CREATE TABLE battles(
            player_id INTEGER PRIMARY KEY,
            state TEXT, updated_at INTEGER
        );

        CREATE TABLE invoices(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            player_id INTEGER, pkg TEXT, method TEXT,
            base INTEGER, amount INTEGER, gems INTEGER,
            status TEXT DEFAULT 'pending',
            ref TEXT, created_at INTEGER, paid_at INTEGER
        );
        CREATE INDEX idx_inv_status ON invoices(status, amount);

        CREATE TABLE payments_raw(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source TEXT, uniq TEXT UNIQUE, text TEXT, amount INTEGER,
            invoice_id INTEGER, at INTEGER
        );
        ",
        2 => "
        ALTER TABLE players ADD COLUMN banned INTEGER DEFAULT 0;
        CREATE TABLE world_sessions(
            player_id INTEGER PRIMARY KEY,
            loc TEXT, state TEXT, started REAL, updated_at INTEGER
        );
        CREATE TABLE world_pos(
            player_id INTEGER PRIMARY KEY,
            loc TEXT, x REAL, y REAL, dir INTEGER, hp INTEGER, hp_max INTEGER, emote TEXT, at INTEGER
        );
        CREATE INDEX idx_world_pos ON world_pos(loc, at);
        ",
        3 => "
        CREATE TABLE quests(
            player_id INTEGER, day TEXT, data TEXT,
            PRIMARY KEY(player_id, day)
        );
        ",
        4 => "
        ALTER TABLE players ADD COLUMN moba_played INTEGER DEFAULT 0;
        ALTER TABLE players ADD COLUMN moba_wins INTEGER DEFAULT 0;
        ALTER TABLE players ADD COLUMN moba_kills INTEGER DEFAULT 0;
        CREATE TABLE moba_matches(
            player_id INTEGER PRIMARY KEY, started REAL, seed INTEGER, roster TEXT
        );
        ",
        5 => "
        CREATE TABLE mats(player_id INTEGER, mid TEXT, qty INTEGER DEFAULT 0, PRIMARY KEY(player_id, mid));
        CREATE TABLE recipes_known(player_id INTEGER, tpl TEXT, PRIMARY KEY(player_id, tpl));
        ",
        // 6 => "ALTER TABLE ...",  <- keyingi yangilanishlar shu tarzda
    ];
}

function db_migrate(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)');
    $cur = (int)($pdo->query("SELECT v FROM meta WHERE k='schema'")->fetchColumn() ?: 0);
    $all = db_migrations();
    if ($cur >= max(array_keys($all))) return;
    foreach ($all as $ver => $sql) {
        if ($ver <= $cur) continue;
        $pdo->exec('BEGIN IMMEDIATE');
        try {
            // boshqa jarayon allaqachon bajargan bo'lishi mumkin
            $now = (int)($pdo->query("SELECT v FROM meta WHERE k='schema'")->fetchColumn() ?: 0);
            if ($now < $ver) {
                $pdo->exec($sql);
                $pdo->exec("INSERT INTO meta(k,v) VALUES('schema','$ver') ON CONFLICT(k) DO UPDATE SET v=excluded.v");
            }
            $pdo->exec('COMMIT');
        } catch (Throwable $e) {
            $pdo->exec('ROLLBACK');
            throw $e;
        }
    }
}
