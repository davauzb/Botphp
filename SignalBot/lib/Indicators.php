<?php
/**
 * Texnik indikatorlar. Har bir funksiya sham indekslariga mos massiv qaytaradi;
 * hisoblash uchun ma'lumot yetmagan joylarda null turadi.
 * Sham formati: ['t'=>unix, 'o'=>, 'h'=>, 'l'=>, 'c'=>, 'v'=>]
 */
final class Indicators
{
    public static function closes(array $c): array { return array_map(fn($x) => (float)$x['c'], $c); }

    public static function sma(array $v, int $p): array
    {
        $n = count($v); $out = array_fill(0, $n, null); $sum = 0.0;
        for ($i = 0; $i < $n; $i++) {
            $sum += $v[$i];
            if ($i >= $p) $sum -= $v[$i - $p];
            if ($i >= $p - 1) $out[$i] = $sum / $p;
        }
        return $out;
    }

    public static function ema(array $v, int $p): array
    {
        $n = count($v); $out = array_fill(0, $n, null);
        if ($n < $p) return $out;
        $k = 2 / ($p + 1);
        $prev = array_sum(array_slice($v, 0, $p)) / $p;
        $out[$p - 1] = $prev;
        for ($i = $p; $i < $n; $i++) { $prev = $v[$i] * $k + $prev * (1 - $k); $out[$i] = $prev; }
        return $out;
    }

    /** Wilder silliqlashi (RSI, ATR, ADX uchun). */
    private static function wilder(array $v, int $p, int $start = 0): array
    {
        $n = count($v); $out = array_fill(0, $n, null);
        if ($n - $start < $p) return $out;
        $prev = array_sum(array_slice($v, $start, $p)) / $p;
        $out[$start + $p - 1] = $prev;
        for ($i = $start + $p; $i < $n; $i++) { $prev = ($prev * ($p - 1) + $v[$i]) / $p; $out[$i] = $prev; }
        return $out;
    }

    public static function rsi(array $closes, int $p = 14): array
    {
        $n = count($closes); $g = [0.0]; $l = [0.0];
        for ($i = 1; $i < $n; $i++) { $d = $closes[$i] - $closes[$i - 1]; $g[] = max($d, 0); $l[] = max(-$d, 0); }
        $ag = self::wilder($g, $p, 1); $al = self::wilder($l, $p, 1);
        $out = array_fill(0, $n, null);
        for ($i = 0; $i < $n; $i++) {
            if ($ag[$i] === null) continue;
            $out[$i] = $al[$i] == 0 ? 100.0 : 100 - 100 / (1 + $ag[$i] / $al[$i]);
        }
        return $out;
    }

    public static function trueRange(array $c): array
    {
        $tr = [];
        foreach ($c as $i => $x) {
            $tr[] = $i === 0 ? $x['h'] - $x['l']
                : max($x['h'] - $x['l'], abs($x['h'] - $c[$i - 1]['c']), abs($x['l'] - $c[$i - 1]['c']));
        }
        return $tr;
    }

    public static function atr(array $c, int $p = 14): array { return self::wilder(self::trueRange($c), $p); }

    public static function macd(array $closes, int $f = 12, int $s = 26, int $sig = 9): array
    {
        $ef = self::ema($closes, $f); $es = self::ema($closes, $s); $n = count($closes);
        $line = array_fill(0, $n, null); $first = null;
        for ($i = 0; $i < $n; $i++) if ($ef[$i] !== null && $es[$i] !== null) { $line[$i] = $ef[$i] - $es[$i]; $first ??= $i; }
        $signal = array_fill(0, $n, null); $hist = array_fill(0, $n, null);
        if ($first !== null) {
            $e = self::ema(array_slice($line, $first), $sig);
            foreach ($e as $j => $val) {
                $signal[$first + $j] = $val;
                if ($val !== null) $hist[$first + $j] = $line[$first + $j] - $val;
            }
        }
        return ['line' => $line, 'signal' => $signal, 'hist' => $hist];
    }

    public static function bollinger(array $closes, int $p = 20, float $k = 2.0): array
    {
        $mid = self::sma($closes, $p); $n = count($closes);
        $up = $lo = $bw = array_fill(0, $n, null);
        for ($i = $p - 1; $i < $n; $i++) {
            $sl = array_slice($closes, $i - $p + 1, $p); $m = $mid[$i];
            $sd = sqrt(array_sum(array_map(fn($x) => ($x - $m) ** 2, $sl)) / $p);
            $up[$i] = $m + $k * $sd; $lo[$i] = $m - $k * $sd; $bw[$i] = $m ? ($up[$i] - $lo[$i]) / $m : null;
        }
        return ['mid' => $mid, 'upper' => $up, 'lower' => $lo, 'width' => $bw];
    }

    /** ADX va yo'nalish indekslari (+DI / -DI). */
    public static function adx(array $c, int $p = 14): array
    {
        $n = count($c); $pdm = [0.0]; $mdm = [0.0];
        for ($i = 1; $i < $n; $i++) {
            $up = $c[$i]['h'] - $c[$i - 1]['h']; $dn = $c[$i - 1]['l'] - $c[$i]['l'];
            $pdm[] = ($up > $dn && $up > 0) ? $up : 0.0;
            $mdm[] = ($dn > $up && $dn > 0) ? $dn : 0.0;
        }
        $tr = self::trueRange($c);
        $str = self::wilder($tr, $p, 1); $sp = self::wilder($pdm, $p, 1); $sm = self::wilder($mdm, $p, 1);
        $pdi = $mdi = $dx = array_fill(0, $n, null);
        $dxStart = null;
        for ($i = 0; $i < $n; $i++) {
            if (!$str[$i]) continue;
            $pdi[$i] = 100 * $sp[$i] / $str[$i]; $mdi[$i] = 100 * $sm[$i] / $str[$i];
            $s = $pdi[$i] + $mdi[$i];
            $dx[$i] = $s ? 100 * abs($pdi[$i] - $mdi[$i]) / $s : 0.0;
            $dxStart ??= $i;
        }
        $adx = array_fill(0, $n, null);
        if ($dxStart !== null) {
            $w = self::wilder(array_map(fn($x) => $x ?? 0.0, $dx), $p, $dxStart);
            foreach ($w as $i => $val) $adx[$i] = $val;
        }
        return ['adx' => $adx, 'pdi' => $pdi, 'mdi' => $mdi];
    }

    public static function stochastic(array $c, int $k = 14, int $d = 3, int $smooth = 3): array
    {
        $n = count($c); $raw = array_fill(0, $n, null);
        for ($i = $k - 1; $i < $n; $i++) {
            $hh = -INF; $ll = INF;
            for ($j = $i - $k + 1; $j <= $i; $j++) { $hh = max($hh, $c[$j]['h']); $ll = min($ll, $c[$j]['l']); }
            $raw[$i] = $hh == $ll ? 50.0 : 100 * ($c[$i]['c'] - $ll) / ($hh - $ll);
        }
        $kk = self::smaNullable($raw, $smooth); $dd = self::smaNullable($kk, $d);
        return ['k' => $kk, 'd' => $dd];
    }

    private static function smaNullable(array $v, int $p): array
    {
        $n = count($v); $out = array_fill(0, $n, null);
        for ($i = $p - 1; $i < $n; $i++) {
            $sl = array_slice($v, $i - $p + 1, $p);
            if (in_array(null, $sl, true)) continue;
            $out[$i] = array_sum($sl) / $p;
        }
        return $out;
    }

    /**
     * Fraktal swing nuqtalari: $i nuqta chap va o'ngdagi $w ta shamdan baland/past bo'lsa.
     * Diqqat: swing faqat $w sham o'tgandan keyin tasdiqlanadi (oldindan ko'rish yo'q).
     */
    public static function swings(array $c, int $w = 3): array
    {
        $n = count($c); $hi = []; $lo = [];
        for ($i = $w; $i < $n - $w; $i++) {
            $isH = $isL = true;
            for ($j = 1; $j <= $w; $j++) {
                if ($c[$i]['h'] <= $c[$i - $j]['h'] || $c[$i]['h'] < $c[$i + $j]['h']) $isH = false;
                if ($c[$i]['l'] >= $c[$i - $j]['l'] || $c[$i]['l'] > $c[$i + $j]['l']) $isL = false;
            }
            if ($isH) $hi[] = ['i' => $i, 'confirmed' => $i + $w, 'p' => $c[$i]['h']];
            if ($isL) $lo[] = ['i' => $i, 'confirmed' => $i + $w, 'p' => $c[$i]['l']];
        }
        return ['high' => $hi, 'low' => $lo];
    }

    /** Qiymatning oxirgi $len ichidagi persentili (0..100). */
    public static function percentile(array $v, int $i, int $len): ?float
    {
        if ($v[$i] === null || $i < $len) return null;
        $below = 0; $cnt = 0;
        for ($j = $i - $len + 1; $j <= $i; $j++) { if ($v[$j] === null) continue; $cnt++; if ($v[$j] <= $v[$i]) $below++; }
        return $cnt ? 100 * $below / $cnt : null;
    }
}
