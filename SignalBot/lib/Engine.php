<?php
require_once __DIR__ . '/Storage.php';
require_once __DIR__ . '/DataProvider.php';
require_once __DIR__ . '/Backtester.php';

/** Hammasini bog'lovchi qatlam: tahlil, ehtimollik, jurnal, lot hisoblash. */
final class Engine
{
    public Storage $db; public DataProvider $data;

    public function __construct(public array $cfg)
    {
        date_default_timezone_set($cfg['timezone'] ?? 'Asia/Tashkent');
        $this->db = new Storage($cfg['db_file'] ?? __DIR__ . '/../data/signal.sqlite');
        $this->data = new DataProvider($cfg, $this->db);
    }

    public function sym(string $s): array { return $this->cfg['symbols'][$s] ?? throw new RuntimeException("Noma'lum: $s"); }

    private function load(string $s): array
    {
        $n = (int)($this->cfg['history'] ?? 3000);
        $c = $this->data->candles($s, $this->cfg['entry_tf'], $n);
        // HTF tarixi entry tarixini to'liq qoplashi kerak (+ EMA200 isinishi uchun zaxira)
        $hn = (int)ceil($n * DataProvider::SEC[$this->cfg['entry_tf']] / DataProvider::SEC[$this->cfg['htf']]) + 260;
        $h = $this->data->candles($s, $this->cfg['htf'], $hn);
        if (count($c) < 260 || count($h) < 210) throw new RuntimeException("$s: tarix yetarli emas (" . count($c) . '/' . count($h) . ')');
        return [$c, $h];
    }

    public function backtest(string $s, bool $force = false): array
    {
        $bt = $this->db->backtest($s);
        if (!$force && $bt && time() - $bt['generated'] < 86400) return $bt;
        [$c, $h] = $this->load($s);
        $bt = (new Backtester($this->cfg['risk'], $this->sym($s)))->run($c, $h);
        $this->db->saveBacktest($s, $bt);
        return $bt;
    }

    public function threshold(array $bt): int
    {
        $min = (int)$this->cfg['min_score'];
        return !empty($this->cfg['auto_threshold']) ? max($min, (int)$bt['chosen_threshold']) : $min;
    }

    /** Ball uchun haqqoniy ehtimollik: strategiya ko'rmagan (out-of-sample) davrdagi natija. */
    public function probability(array $bt, int $score): array
    {
        $t = $bt['test'];
        $bucket = null;
        foreach ($bt['buckets'] as $b) { [$a, $z] = array_map('intval', explode('–', $b['range'])); if ($score >= $a && $score <= $z) $bucket = $b; }
        $edge = ($t['trades'] ?? 0) >= 10 && ($t['avg_r'] ?? 0) > 0;
        return [
            'win_rate' => $t['win_rate'] ?? null, 'win_rate_low' => $t['win_rate_low'] ?? null,
            'tp1_rate' => $t['tp1_rate'] ?? null, 'avg_r' => $t['avg_r'] ?? null, 'pf' => $t['profit_factor'] ?? null,
            'n' => $t['trades'] ?? 0, 'bucket' => $bucket, 'edge' => $edge,
            'note' => ($t['trades'] ?? 0) < 20 ? "Namuna kichik (20 tadan kam savdo) — foizga kam ishoning" : null,
        ];
    }

    public function analyze(string $s, bool $withChart = true): array
    {
        [$c, $h] = $this->load($s); $sym = $this->sym($s);
        $bt = $this->backtest($s);
        $th = $this->threshold($bt);
        $strat = new Strategy(['min_score' => $th] + $this->cfg['risk'], $sym);
        $ctx = $strat->prepare($c, $h); $i = count($c) - 1;
        $a = $strat->evaluate($ctx, $i);
        $a['symbol'] = $s; $a['name'] = $sym['name'] ?? $s; $a['tf'] = $this->cfg['entry_tf']; $a['htf'] = $this->cfg['htf'];
        $a['threshold'] = $th; $a['digits'] = $sym['digits'] ?? 5;
        $a['prob'] = $this->probability($bt, max($a['long']['score'], $a['short']['score']));
        $a['bt_summary'] = ['test' => $bt['test'], 'generated' => $bt['generated'], 'threshold' => $bt['chosen_threshold']];
        if ($a['signal']) {
            $a['signal']['pips_sl'] = round($a['signal']['risk'] / $sym['pip'], 1);
            if (!$a['prob']['edge'] && empty($this->cfg['allow_without_edge'])) {
                $a['signal_blocked'] = "Tarixiy test bu instrumentda ijobiy natija ko'rsatmadi — signal yuborilmaydi";
                $a['signal'] = null;
            }
        }
        if ($withChart) {
            $from = max(0, $i - 160);
            $pick = fn($arr) => array_slice($arr, $from);
            $a['chart'] = ['c' => array_slice($c, $from), 'ema20' => $pick($ctx['ema20']), 'ema50' => $pick($ctx['ema50']),
                           'ema200' => $pick($ctx['ema200']), 'rsi' => $pick($ctx['rsi'])];
        }
        return $a;
    }

    /** Barcha instrumentlarni tekshiradi, yangi signallarni jurnalga yozadi va qaytaradi. */
    public function scan(): array
    {
        $new = []; $errors = [];
        foreach (array_keys($this->cfg['symbols']) as $s) {
            try {
                $a = $this->analyze($s, false);
                if (!$a['signal']) continue;
                if ($this->db->signals('open', 1, $s)) continue;                  // ochiq signal bor
                if ($this->db->get("last_bar:$s") === $a['t']) continue;          // shu sham uchun yuborilgan
                $this->db->set("last_bar:$s", $a['t']);
                $sg = $a['signal'];
                $id = $this->db->addSignal(['symbol' => $s, 'dir' => $sg['dir'], 'score' => $sg['score'], 'tf' => $a['tf'],
                    'entry' => $sg['entry'], 'sl' => $sg['sl'], 'tp1' => $sg['tp1'], 'tp2' => $sg['tp2'], 'tp3' => $sg['tp3'],
                    'risk' => $sg['risk'], 'bar_t' => $a['t'], 'created' => time(), 'prob' => $a['prob'],
                    'analysis' => ['parts' => $a[$sg['dir']]['parts'], 'room_r' => $sg['room_r']]]);
                $new[] = $this->db->signal($id);
            } catch (Throwable $e) { $errors[$s] = $e->getMessage(); }
        }
        return ['new' => $new, 'errors' => $errors];
    }

    /** Ochiq signallar natijasini shamlar bo'yicha yangilaydi (yutuq ham, zarar ham). */
    public function track(): array
    {
        $changed = [];
        foreach ($this->db->signals('open', 500) as $sg) {
            try {
                $c = $this->data->candles($sg['symbol'], $sg['tf'], 600);
                $bars = array_values(array_filter($c, fn($x) => $x['t'] > $sg['bar_t']));
                if (!$bars) continue;
                $res = Backtester::simulate($bars, $sg, $sg['dir'], $this->cfg['risk'], (float)($this->sym($sg['symbol'])['spread'] ?? 0));
                $upd = ['hit' => $res['hit'], 'mfe' => $res['mfe'], 'mae' => $res['mae'], 'r' => $res['r']];
                if ($res['status'] !== 'open') $upd += ['status' => $res['status'], 'exit_t' => $res['exit_t'], 'exit' => $res['exit']];
                $prevHit = (int)$sg['hit'];
                $this->db->updateSignal((int)$sg['id'], $upd);
                if ($res['status'] !== 'open' || $res['hit'] > $prevHit) $changed[] = $this->db->signal((int)$sg['id']) + ['prev_hit' => $prevHit];
            } catch (Throwable $e) { /* keyingi safar */ }
        }
        return $changed;
    }

    /** Jurnaldagi HAQIQIY natijalar statistikasi. */
    public function liveStats(): array
    {
        $closed = array_reverse($this->db->signals('closed', 5000));
        $tr = array_map(fn($x) => ['t' => (int)$x['created'], 'r' => (float)$x['r'], 'hit' => (int)$x['hit'], 'status' => $x['status']], $closed);
        $st = Backtester::stats($tr);
        $per = [];
        foreach ($closed as $x) $per[$x['symbol']][] = ['t' => (int)$x['created'], 'r' => (float)$x['r'], 'hit' => (int)$x['hit'], 'status' => $x['status']];
        foreach ($per as $k => $v) { $per[$k] = Backtester::stats($v); unset($per[$k]['curve']); }
        $st['by_symbol'] = $per;
        $st['open'] = count($this->db->signals('open', 500));
        return $st;
    }

    /** Lot hajmi: balans * risk% / (SL pips * 1 lot pip qiymati). */
    public function lot(string $s, float $balance, float $riskPct, float $slPips, ?float $price = null): array
    {
        $sym = $this->sym($s); $riskUsd = $balance * $riskPct / 100;
        $pv = $sym['pip_value'] ?? null;
        if (($sym['pip_value_quote'] ?? false) && $price) $pv = $sym['pip_value_quote'] / $price;
        if (!$pv) { // kripto: dona (coin) miqdori
            $units = $slPips > 0 ? $riskUsd / ($slPips * $sym['pip']) : 0;
            return ['risk_usd' => round($riskUsd, 2), 'units' => round($units, 5), 'unit' => 'dona'];
        }
        $lot = $slPips > 0 ? $riskUsd / ($slPips * $pv) : 0;
        return ['risk_usd' => round($riskUsd, 2), 'lot' => floor($lot * 100) / 100, 'lot_exact' => round($lot, 3), 'pip_value' => round($pv, 3)];
    }

    public function fmt(string $s, float $v): string { return number_format($v, $this->sym($s)['digits'] ?? 5, '.', ''); }
}
