<?php
/** SQLite ombori: kesh, signallar jurnali, backtest natijalari. */
final class Storage
{
    private PDO $db;

    public function __construct(string $file)
    {
        if (!is_dir(dirname($file))) mkdir(dirname($file), 0775, true);
        $this->db = new PDO('sqlite:' . $file, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
        $this->db->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
        $this->db->exec('CREATE TABLE IF NOT EXISTS cache (k TEXT PRIMARY KEY, valid_until INTEGER, data TEXT)');
        $this->db->exec('CREATE TABLE IF NOT EXISTS backtests (symbol TEXT PRIMARY KEY, generated INTEGER, data TEXT)');
        $this->db->exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)');
        $this->db->exec('CREATE TABLE IF NOT EXISTS signals (
            id INTEGER PRIMARY KEY AUTOINCREMENT, symbol TEXT, dir TEXT, score INTEGER, tf TEXT,
            entry REAL, sl REAL, tp1 REAL, tp2 REAL, tp3 REAL, risk REAL,
            bar_t INTEGER, created INTEGER, status TEXT DEFAULT "open", hit INTEGER DEFAULT 0,
            r REAL, exit_t INTEGER, exit REAL, mfe REAL, mae REAL, prob TEXT, analysis TEXT, note TEXT)');
        $this->db->exec('CREATE INDEX IF NOT EXISTS sig_sym ON signals(symbol, status)');
    }

    public function pdo(): PDO { return $this->db; }

    public function cacheGet(string $k): ?array
    {
        $st = $this->db->prepare('SELECT data, valid_until FROM cache WHERE k=?'); $st->execute([$k]);
        $r = $st->fetch();
        return $r && $r['valid_until'] > time() ? json_decode($r['data'], true) : null;
    }

    public function cacheStale(string $k): ?array
    {
        $st = $this->db->prepare('SELECT data FROM cache WHERE k=?'); $st->execute([$k]);
        $r = $st->fetch();
        return $r ? json_decode($r['data'], true) : null;
    }

    public function cacheSet(string $k, array $v, int $validUntil): void
    {
        $this->db->prepare('REPLACE INTO cache (k, valid_until, data) VALUES (?,?,?)')->execute([$k, $validUntil, json_encode($v)]);
    }

    public function get(string $k, $def = null)
    {
        $st = $this->db->prepare('SELECT v FROM kv WHERE k=?'); $st->execute([$k]);
        $r = $st->fetchColumn();
        return $r === false ? $def : json_decode($r, true);
    }

    public function set(string $k, $v): void { $this->db->prepare('REPLACE INTO kv (k,v) VALUES (?,?)')->execute([$k, json_encode($v)]); }

    public function saveBacktest(string $sym, array $d): void
    {
        $this->db->prepare('REPLACE INTO backtests (symbol, generated, data) VALUES (?,?,?)')->execute([$sym, time(), json_encode($d)]);
    }

    public function backtest(string $sym): ?array
    {
        $st = $this->db->prepare('SELECT data FROM backtests WHERE symbol=?'); $st->execute([$sym]);
        $r = $st->fetchColumn();
        return $r ? json_decode($r, true) : null;
    }

    public function addSignal(array $s): int
    {
        $cols = ['symbol', 'dir', 'score', 'tf', 'entry', 'sl', 'tp1', 'tp2', 'tp3', 'risk', 'bar_t', 'created', 'prob', 'analysis'];
        $vals = array_map(fn($c) => is_array($s[$c] ?? null) ? json_encode($s[$c]) : ($s[$c] ?? null), $cols);
        $this->db->prepare('INSERT INTO signals (' . implode(',', $cols) . ') VALUES (' . rtrim(str_repeat('?,', count($cols)), ',') . ')')->execute($vals);
        return (int)$this->db->lastInsertId();
    }

    public function updateSignal(int $id, array $f): void
    {
        $set = implode(',', array_map(fn($k) => "$k=?", array_keys($f)));
        $this->db->prepare("UPDATE signals SET $set WHERE id=?")->execute([...array_values($f), $id]);
    }

    public function signals(?string $status = null, int $limit = 200, ?string $symbol = null): array
    {
        $w = []; $p = [];
        if ($status === 'open') $w[] = "status='open'";
        elseif ($status === 'closed') $w[] = "status!='open'";
        if ($symbol) { $w[] = 'symbol=?'; $p[] = $symbol; }
        $sql = 'SELECT * FROM signals' . ($w ? ' WHERE ' . implode(' AND ', $w) : '') . ' ORDER BY id DESC LIMIT ' . (int)$limit;
        $st = $this->db->prepare($sql); $st->execute($p);
        return array_map(function ($r) { $r['prob'] = json_decode($r['prob'] ?? 'null', true); $r['analysis'] = json_decode($r['analysis'] ?? 'null', true); return $r; }, $st->fetchAll());
    }

    public function signal(int $id): ?array
    {
        $st = $this->db->prepare('SELECT * FROM signals WHERE id=?'); $st->execute([$id]);
        $r = $st->fetch();
        if (!$r) return null;
        $r['prob'] = json_decode($r['prob'] ?? 'null', true); $r['analysis'] = json_decode($r['analysis'] ?? 'null', true);
        return $r;
    }
}
