<?php
require_once __DIR__ . '/Strategy.php';

/**
 * Strategiyani tarixiy ma'lumotda sinash.
 *  - Oldindan ko'rish (look-ahead) yo'q: signal yopilgan shamda, kirish KEYINGI sham ochilishida.
 *  - Bir shamda ham SL, ham TP tegsa — SL hisoblanadi (pessimistik).
 *  - Spred xarajati hisobga olinadi.
 *  - Walk-forward: eng yaxshi ball chegarasi birinchi 70% da tanlanadi,
 *    natija esa strategiya ko'rmagan oxirgi 30% da o'lchanadi (out-of-sample).
 */
final class Backtester
{
    public const THRESHOLDS = [55, 60, 65, 70, 75, 80, 85, 90];

    public function __construct(private array $risk, private array $sym) {}

    /** Bitta savdoni shamlar bo'yicha yuritish (live kuzatuvda ham shu ishlatiladi). */
    public static function simulate(array $bars, array $lv, string $dir, array $risk, float $spread = 0): array
    {
        $s = $dir === 'long' ? 1 : -1; $entry = $lv['entry']; $R = abs($entry - $lv['sl']);
        $w = $risk['partials'] ?? [0.5, 0.3, 0.2];
        $tps = [$lv['tp1'], $lv['tp2'], $lv['tp3']];
        $stop = $lv['sl']; $hit = 0; $real = 0.0; $left = 1.0; $maxBars = (int)($risk['expire_bars'] ?? 48);
        $mfe = 0.0; $mae = 0.0;
        foreach ($bars as $k => $b) {
            $mfe = max($mfe, $s * (($s > 0 ? $b['h'] : $b['l']) - $entry) / $R);
            $mae = min($mae, $s * (($s > 0 ? $b['l'] : $b['h']) - $entry) / $R);
            // avval stop (pessimistik)
            if ($s * ($stop - ($s > 0 ? $b['l'] : $b['h'])) >= 0) {
                $real += $left * $s * ($stop - $entry) / $R;
                $status = $hit === 0 ? 'sl' : ($hit === 1 ? 'tp1_be' : 'tp2_trail');
                return self::out($status, $real, $hit, $b['t'], $stop, $k + 1, $spread, $R, $mfe, $mae);
            }
            while ($hit < 3 && $s * (($s > 0 ? $b['h'] : $b['l']) - $tps[$hit]) >= 0) {
                $real += $w[$hit] * $s * ($tps[$hit] - $entry) / $R; $left -= $w[$hit]; $hit++;
                if ($hit === 1) $stop = $entry;          // TP1 dan keyin — zararsizlik (breakeven)
                elseif ($hit === 2) $stop = $tps[0];     // TP2 dan keyin — stop TP1 ga
            }
            if ($hit === 3) return self::out('tp3', $real, 3, $b['t'], $tps[2], $k + 1, $spread, $R, $mfe, $mae);
            if ($k + 1 >= $maxBars) {
                $real += $left * $s * ($b['c'] - $entry) / $R;
                return self::out('expired', $real, $hit, $b['t'], $b['c'], $k + 1, $spread, $R, $mfe, $mae);
            }
        }
        return ['status' => 'open', 'r' => round($real + $left * (count($bars) ? $s * (end($bars)['c'] - $entry) / $R : 0), 3),
                'hit' => $hit, 'bars' => count($bars), 'mfe' => round($mfe, 2), 'mae' => round($mae, 2)];
    }

    private static function out($st, $r, $hit, $t, $px, $bars, $spread, $R, $mfe, $mae): array
    {
        $r -= ($spread / 2) / $R; // chiqishdagi spred
        return ['status' => $st, 'r' => round($r, 3), 'hit' => $hit, 'exit_t' => $t, 'exit' => $px, 'bars' => $bars,
                'mfe' => round($mfe, 2), 'mae' => round($mae, 2)];
    }

    /** Barcha nomzod signallarni (ball chegarasisiz) yig'ib, har birini alohida yuritadi. */
    public function candidates(array $c, array $h): array
    {
        $strat = new Strategy(['min_score' => 0] + $this->risk, $this->sym);
        $ctx = $strat->prepare($c, $h); $n = count($c); $out = [];
        $spread = (float)($this->sym['spread'] ?? 0);
        for ($i = 210; $i < $n - 1; $i++) {
            $a = $strat->evaluate($ctx, $i);
            if (!$a['signal']) continue;
            $sg = $a['signal']; $shift = $c[$i + 1]['o'] - $c[$i]['c']; // keyingi sham ochilishida kirish
            $lv = [];
            foreach (['entry', 'sl', 'tp1', 'tp2', 'tp3'] as $k) $lv[$k] = $sg[$k] + $shift;
            $res = self::simulate(array_slice($c, $i + 1), $lv, $sg['dir'], $this->risk, $spread);
            if ($res['status'] === 'open') continue;
            $out[] = ['i' => $i, 't' => $c[$i]['t'], 'dir' => $sg['dir'], 'score' => $sg['score'],
                      'entry' => $lv['entry'], 'sl' => $lv['sl'], 'exit_i' => $i + $res['bars']] + $res;
        }
        return $out;
    }

    /** Ketma-ket (bir vaqtda bitta savdo) filtrlash. */
    public static function sequential(array $cands, int $minScore): array
    {
        $t = []; $busy = -1;
        foreach ($cands as $x) {
            if ($x['score'] < $minScore || $x['i'] <= $busy) continue;
            $t[] = $x; $busy = $x['exit_i'];
        }
        return $t;
    }

    public static function stats(array $tr): array
    {
        $n = count($tr);
        if (!$n) return ['trades' => 0];
        $rs = array_column($tr, 'r');
        $wins = count(array_filter($rs, fn($r) => $r > 0.05));
        $loss = count(array_filter($rs, fn($r) => $r < -0.05));
        $tp1 = count(array_filter($tr, fn($x) => $x['hit'] >= 1));
        $gp = array_sum(array_filter($rs, fn($r) => $r > 0)); $gl = -array_sum(array_filter($rs, fn($r) => $r < 0));
        $eq = 0; $peak = 0; $dd = 0; $curve = []; $streak = 0; $maxStreak = 0;
        foreach ($tr as $x) {
            $eq += $x['r']; $peak = max($peak, $eq); $dd = max($dd, $peak - $eq); $curve[] = [$x['t'], round($eq, 2)];
            $streak = $x['r'] < -0.05 ? $streak + 1 : 0; $maxStreak = max($maxStreak, $streak);
        }
        $avg = array_sum($rs) / $n;
        $sd = $n > 1 ? sqrt(array_sum(array_map(fn($r) => ($r - $avg) ** 2, $rs)) / ($n - 1)) : 0;
        return [
            'trades' => $n, 'wins' => $wins, 'losses' => $loss, 'breakeven' => $n - $wins - $loss,
            'win_rate' => round(100 * $wins / $n, 1),
            'win_rate_low' => round(100 * self::wilsonLow($wins, $n), 1),
            'tp1_rate' => round(100 * $tp1 / $n, 1),
            'full_sl_rate' => round(100 * count(array_filter($tr, fn($x) => $x['status'] === 'sl')) / $n, 1),
            'avg_r' => round($avg, 3), 'total_r' => round(array_sum($rs), 2),
            'profit_factor' => $gl > 0 ? round($gp / $gl, 2) : null,
            'max_dd_r' => round($dd, 2), 'max_loss_streak' => $maxStreak,
            'sharpe_like' => $sd > 0 ? round($avg / $sd * sqrt($n), 2) : null,
            'curve' => $curve,
        ];
    }

    /** Wilson 95% ishonch oralig'ining quyi chegarasi — kichik namunada ortiqcha optimizmdan saqlaydi. */
    public static function wilsonLow(int $k, int $n, float $z = 1.96): float
    {
        if ($n === 0) return 0;
        $p = $k / $n; $d = 1 + $z * $z / $n;
        return max(0, ($p + $z * $z / (2 * $n) - $z * sqrt($p * (1 - $p) / $n + $z * $z / (4 * $n * $n))) / $d);
    }

    /** To'liq hisobot: walk-forward, chegaralar jadvali, ball guruhlari. */
    public function run(array $c, array $h): array
    {
        $cands = $this->candidates($c, $h);
        $n = count($c); $split = (int)($n * 0.7);
        $train = array_values(array_filter($cands, fn($x) => $x['exit_i'] < $split));
        $test = array_values(array_filter($cands, fn($x) => $x['i'] >= $split));

        $table = []; $best = null;
        foreach (self::THRESHOLDS as $th) {
            $tr = self::stats(self::sequential($train, $th)); $te = self::stats(self::sequential($test, $th));
            $al = self::stats(self::sequential($cands, $th));
            unset($tr['curve'], $te['curve'], $al['curve']);
            $table[] = ['threshold' => $th, 'train' => $tr, 'test' => $te, 'all' => $al];
            $minN = max(8, (int)(count($train) * 0.05));
            if (($tr['trades'] ?? 0) >= $minN) {
                // Kutilma (avg R) asosiy mezon; teng bo'lsa — qattiqroq chegara
                if ($best === null || $tr['avg_r'] > $best['avg'] + 0.02) $best = ['th' => $th, 'avg' => $tr['avg_r']];
            }
        }
        $th = $best['th'] ?? (int)($this->risk['min_score'] ?? 70);
        $buckets = [];
        foreach ([[55, 64], [65, 74], [75, 84], [85, 100]] as [$a, $b]) {
            $sel = array_values(array_filter($cands, fn($x) => $x['score'] >= $a && $x['score'] <= $b));
            $st = self::stats($sel); unset($st['curve']);
            $buckets[] = ['range' => "{$a}–{$b}", 'stats' => $st];
        }
        $oos = self::stats(self::sequential($test, $th));
        $full = self::stats(self::sequential($cands, $th));
        return [
            'generated' => time(), 'bars' => $n, 'from' => $c[0]['t'] ?? null, 'to' => end($c)['t'] ?? null,
            'split_t' => $c[$split]['t'] ?? null, 'candidates' => count($cands),
            'chosen_threshold' => $th, 'test' => $oos, 'full' => $full, 'table' => $table, 'buckets' => $buckets,
            'recent' => array_slice(array_map(fn($x) => array_intersect_key($x, array_flip(['t', 'dir', 'score', 'entry', 'sl', 'status', 'r', 'exit_t', 'mfe', 'mae'])),
                self::sequential($cands, $th)), -40),
        ];
    }
}
