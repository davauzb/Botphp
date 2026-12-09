<?php
require_once __DIR__ . '/Indicators.php';

/**
 * Ko'p vaqt oralig'idagi (multi-timeframe) "trend + pullback" strategiyasi.
 *
 * G'oya: katta vaqt oralig'idagi (HTF) trend yo'nalishida, kichik oraliqda (entry TF)
 * narx EMA zonasiga qaytib (pullback), keyin yana trend tomonga burilganda kirish.
 * Har bir shart ball beradi (jami 100). Majburiy shartlardan biri bajarilmasa signal yo'q.
 *
 * Hech qanday strategiya 100% emas: ball faqat shartlar qanchalik ko'p mos kelganini
 * bildiradi, haqiqiy ehtimollik esa Backtester'dagi tarixiy natijadan olinadi.
 */
final class Strategy
{
    public function __construct(private array $risk, private array $sym) {}

    public function prepare(array $c, array $h): array
    {
        $cl = Indicators::closes($c); $hcl = Indicators::closes($h);
        $ctx = [
            'c' => $c, 'h' => $h,
            'ema20' => Indicators::ema($cl, 20), 'ema50' => Indicators::ema($cl, 50), 'ema200' => Indicators::ema($cl, 200),
            'rsi' => Indicators::rsi($cl), 'atr' => Indicators::atr($c), 'macd' => Indicators::macd($cl),
            'adx' => Indicators::adx($c), 'stoch' => Indicators::stochastic($c), 'bb' => Indicators::bollinger($cl),
            'sw' => Indicators::swings($c, 3),
            'h_ema50' => Indicators::ema($hcl, 50), 'h_ema200' => Indicators::ema($hcl, 200),
            'h_adx' => Indicators::adx($h), 'h_rsi' => Indicators::rsi($hcl),
        ];
        // Har bir entry shamiga mos, YOPILGAN oxirgi HTF shamini topamiz (oldindan ko'rish yo'q).
        $pe = self::period($c); $ph = self::period($h); $map = []; $j = -1; $nh = count($h);
        foreach ($c as $i => $x) {
            while ($j + 1 < $nh && $h[$j + 1]['t'] + $ph <= $x['t'] + $pe) $j++;
            $map[$i] = $j;
        }
        $ctx['hmap'] = $map;
        return $ctx;
    }

    public static function period(array $c): int
    {
        $n = count($c);
        if ($n < 3) return 3600;
        $d = [];
        for ($i = max(1, $n - 50); $i < $n; $i++) $d[] = $c[$i]['t'] - $c[$i - 1]['t'];
        sort($d);
        return max(60, (int)$d[intdiv(count($d), 2)]);
    }

    /** $i-shamdagi to'liq tahlil: ikkala yo'nalish bo'yicha ball, sabablar va (bo'lsa) signal. */
    public function evaluate(array $ctx, int $i): array
    {
        $res = ['i' => $i, 't' => $ctx['c'][$i]['t'], 'price' => $ctx['c'][$i]['c'], 'signal' => null];
        foreach (['long', 'short'] as $dir) $res[$dir] = $this->scoreDir($ctx, $i, $dir);
        $best = $res['long']['score'] >= $res['short']['score'] ? 'long' : 'short';
        $b = $res[$best];
        $res['bias'] = $best;
        if ($b['pass']) {
            $res['signal'] = ['dir' => $best, 'score' => $b['score']] + $b['levels'];
        }
        return $res;
    }

    private function scoreDir(array $x, int $i, string $dir): array
    {
        $L = $dir === 'long'; $s = $L ? 1 : -1;
        $c = $x['c']; $bar = $c[$i]; $prev = $c[$i - 1] ?? $bar;
        $parts = []; $block = [];
        $add = function (string $group, string $label, int $pts, int $max, bool $ok, string $val = '') use (&$parts) {
            $parts[] = ['group' => $group, 'label' => $label, 'pts' => $ok ? $pts : 0, 'max' => $max, 'ok' => $ok, 'val' => $val];
        };
        $need = [$x['ema200'][$i], $x['atr'][$i], $x['rsi'][$i - 5] ?? null, $x['macd']['hist'][$i - 2] ?? null, $x['adx']['adx'][$i]];
        $j = $x['hmap'][$i];
        if (in_array(null, $need, true) || $j < 0 || ($x['h_ema200'][$j] ?? null) === null || ($x['h_adx']['adx'][$j] ?? null) === null) {
            return ['score' => 0, 'pass' => false, 'parts' => [], 'block' => ["Ma'lumot yetarli emas (indikatorlar isinmagan)"], 'levels' => null];
        }
        $atr = $x['atr'][$i]; $close = $bar['c'];
        $hc = $x['h'][$j]['c']; $he50 = $x['h_ema50'][$j]; $he200 = $x['h_ema200'][$j];
        $hadx = $x['h_adx']['adx'][$j]; $hp = $x['h_adx']['pdi'][$j]; $hm = $x['h_adx']['mdi'][$j];

        // 1) Katta vaqt oralig'i trendi — 30 ball
        $add('HTF trend', 'Narx HTF EMA200 ' . ($L ? 'ustida' : 'ostida'), 10, 10, $s * ($hc - $he200) > 0, self::f($hc) . ' / ' . self::f($he200));
        $add('HTF trend', 'HTF EMA50 ' . ($L ? '>' : '<') . ' EMA200', 10, 10, $s * ($he50 - $he200) > 0);
        $add('HTF trend', 'HTF ADX>20 va yo\'nalish ' . ($L ? '+DI>-DI' : '-DI>+DI'), 10, 10, $hadx > 20 && $s * ($hp - $hm) > 0, 'ADX ' . round($hadx, 1));
        $htfPts = array_sum(array_column($parts, 'pts'));

        // 2) Entry TF trendi — 20 ball
        $e20 = $x['ema20'][$i]; $e50 = $x['ema50'][$i]; $e200 = $x['ema200'][$i];
        $stack = $s * ($e20 - $e50) > 0 && $s * ($e50 - $e200) > 0;
        $add('Trend', 'EMA20/50/200 tartibi ' . ($L ? 'o\'suvchi' : 'tushuvchi'), 10, 10, $stack);
        $add('Trend', 'Narx EMA200 ' . ($L ? 'ustida' : 'ostida'), 5, 5, $s * ($close - $e200) > 0);
        $adx = $x['adx']['adx'][$i];
        $add('Trend', 'ADX > 18 (trend kuchi bor)', 5, 5, $adx > 18, round($adx, 1));

        // 3) Pullback va kirish triggeri — 30 ball
        $touched = false;
        for ($k = $i - 5; $k <= $i; $k++) {
            if ($x['ema20'][$k] === null || $x['ema50'][$k] === null) continue;
            $edge = $L ? max($x['ema20'][$k], $x['ema50'][$k]) + 0.2 * $atr : min($x['ema20'][$k], $x['ema50'][$k]) - 0.2 * $atr;
            if ($L ? $c[$k]['l'] <= $edge : $c[$k]['h'] >= $edge) { $touched = true; break; }
        }
        $add('Kirish', 'Pullback: narx EMA20–50 zonasiga qaytdi', 10, 10, $touched);
        $rsi = $x['rsi'][$i]; $rsiExt = $L ? min(array_slice($x['rsi'], $i - 5, 6)) : max(array_slice($x['rsi'], $i - 5, 6));
        $rsiOk = $L ? ($rsi >= 45 && $rsi <= 68 && $rsi > $x['rsi'][$i - 1] && $rsiExt < 52)
                    : ($rsi <= 55 && $rsi >= 32 && $rsi < $x['rsi'][$i - 1] && $rsiExt > 48);
        $add('Kirish', 'RSI pullbackdan keyin qaytdi', 8, 8, $rsiOk, round($rsi, 1));
        $h0 = $x['macd']['hist'][$i]; $h1 = $x['macd']['hist'][$i - 1]; $h2 = $x['macd']['hist'][$i - 2];
        $add('Kirish', 'MACD gistogramma ' . ($L ? 'yuqoriga' : 'pastga') . ' burildi', 6, 6, $s * ($h0 - $h1) > 0 && ($s * ($h1 - $h2) > 0 || $s * $h0 > 0));
        $trigger = $L ? ($close > $bar['o'] && $close > $prev['h']) : ($close < $bar['o'] && $close < $prev['l']);
        $add('Kirish', 'Trigger sham: oldingi ' . ($L ? 'max' : 'min') . ' yorib yopildi', 6, 6, $trigger);

        // SL / TP darajalari
        $levels = $this->levels($x, $i, $dir, $atr);
        // 4) Struktura va risk — 20 ball
        $roomR = $levels ? $levels['room_r'] : 0;
        $add('Risk', 'Qarshilikgacha joy ≥ 2R', 10, 10, $roomR >= 2, $roomR >= 99 ? 'ochiq' : round($roomR, 2) . 'R');
        $atrPct = Indicators::percentile($x['atr'], $i, 100);
        $volOk = $atrPct !== null && $atrPct >= 15 && $atrPct <= 90;
        $add('Risk', 'Volatillik normal (ATR persentili 15–90)', 5, 5, $volOk, $atrPct === null ? '-' : round($atrPct) . '%');
        $ext = abs($close - $e20) / $atr;
        $add('Risk', 'Narx haddan tashqari cho\'zilmagan', 5, 5, $ext < 1.5, round($ext, 2) . ' ATR');

        $score = array_sum(array_column($parts, 'pts'));

        // Majburiy shartlar
        if ($htfPts < 20) $block[] = 'Katta trend tasdiqlamayapti';
        if (!$trigger) $block[] = 'Kirish triggeri yo\'q';
        if (!$touched) $block[] = 'Pullback bo\'lmagan';
        if (!$levels) $block[] = 'SL uchun mos daraja topilmadi';
        elseif ($roomR < 1.2) $block[] = 'Qarshilikgacha joy juda kam';
        if ($atrPct !== null && $atrPct > 97) $block[] = 'Volatillik juda baland (yangilik?)';
        if (!empty($this->sym['session'])) {
            $hr = (int)gmdate('G', $bar['t'] + self::period($c));
            if ($hr < 7 || $hr >= 20) $block[] = 'London/Nyu-York sessiyasi emas';
        }
        if ($score < (int)($this->risk['min_score'] ?? 70)) $block[] = 'Ball yetarli emas';

        return ['score' => $score, 'pass' => !$block, 'parts' => $parts, 'block' => $block, 'levels' => $levels];
    }

    private function levels(array $x, int $i, string $dir, float $atr): ?array
    {
        $L = $dir === 'long'; $close = $x['c'][$i]['c'];
        $spread = (float)($this->sym['spread'] ?? 0);
        $entry = $close + ($L ? $spread / 2 : -$spread / 2);
        // SL: oxirgi tasdiqlangan swing ortida, 1..2.5 ATR oralig'ida
        $sw = null;
        foreach (array_reverse($x['sw'][$L ? 'low' : 'high']) as $p) {
            if ($p['confirmed'] > $i) continue;
            if ($i - $p['i'] > 30) break;
            if ($L ? $p['p'] < $close : $p['p'] > $close) { $sw = $p['p']; break; }
        }
        $minD = 1.0 * $atr; $maxD = 2.5 * $atr; $def = (float)($this->risk['sl_atr'] ?? 1.5) * $atr;
        $dist = $sw !== null ? abs($entry - $sw) + 0.2 * $atr : $def;
        $dist = max($minD, $dist);
        if ($dist > $maxD) return null; // swing juda uzoq — risk katta, o'tkazib yuboramiz
        $sl = $L ? $entry - $dist : $entry + $dist;
        $tp = [];
        foreach ([1, 2, 3] as $k) $tp[$k] = $L ? $entry + $dist * $this->risk["tp{$k}_r"] : $entry - $dist * $this->risk["tp{$k}_r"];
        // Eng yaqin qarama-qarshi daraja (qarshilik/qo'llab-quvvatlash)
        $wall = null;
        foreach (array_reverse($x['sw'][$L ? 'high' : 'low']) as $p) {
            if ($p['confirmed'] > $i) continue;
            if ($i - $p['i'] > 120) break;
            if ($L ? $p['p'] > $close + 0.1 * $atr : $p['p'] < $close - 0.1 * $atr) {
                $wall = $wall === null ? $p['p'] : ($L ? min($wall, $p['p']) : max($wall, $p['p']));
            }
        }
        $room = $wall === null ? 99 : abs($wall - $entry) / $dist;
        return ['entry' => $entry, 'sl' => $sl, 'tp1' => $tp[1], 'tp2' => $tp[2], 'tp3' => $tp[3],
                'risk' => $dist, 'atr' => $atr, 'wall' => $wall, 'room_r' => $room];
    }

    private static function f(float $v): string { return rtrim(rtrim(number_format($v, 5, '.', ''), '0'), '.'); }
}
