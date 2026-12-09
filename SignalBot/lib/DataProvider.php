<?php
/**
 * Sham (OHLC) ma'lumotlarini olish: TwelveData (forex/oltin), Binance (kripto),
 * Yahoo (zaxira, kalitsiz) va "demo" (sun'iy, faqat sinov uchun).
 * Faqat YOPILGAN shamlar qaytariladi, natija SQLite'da keshlanadi.
 */
final class DataProvider
{
    public const SEC = ['15m' => 900, '1h' => 3600, '4h' => 14400, '1d' => 86400];

    public function __construct(private array $cfg, private Storage $db) {}

    public function candles(string $symbol, string $tf, int $limit = 1500): array
    {
        $sym = $this->cfg['symbols'][$symbol] ?? throw new RuntimeException("Noma'lum instrument: $symbol");
        $src = ($this->cfg['data_mode'] ?? 'live') === 'demo' ? 'demo' : $sym['source'];
        if ($src === 'twelvedata' && empty($this->cfg['twelvedata_key'])) $src = 'yahoo';
        $key = "$src:$symbol:$tf:$limit";
        if ($c = $this->db->cacheGet($key)) return $c;
        $p = self::SEC[$tf];
        try {
            $c = match ($src) {
                'twelvedata' => $this->twelve($sym['td'] ?? $symbol, $tf, $limit),
                'binance' => $this->binance($sym['binance'] ?? $symbol, $tf, $limit),
                'yahoo' => $this->yahoo($sym['yahoo'], $tf, $limit),
                'demo' => self::demo($symbol, $sym, $tf, $limit),
            };
        } catch (Throwable $e) {
            if ($old = $this->db->cacheStale($key)) return $old; // tarmoq xatosida eski kesh
            throw $e;
        }
        // Hali yopilmagan oxirgi shamni olib tashlash
        $now = time();
        while ($c && end($c)['t'] + $p > $now) array_pop($c);
        $c = array_values(array_slice($c, -$limit));
        $this->db->cacheSet($key, $c, (intdiv($now, $p) + 1) * $p + 20);
        return $c;
    }

    private function http(string $url): array
    {
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 25, CURLOPT_USERAGENT => 'Mozilla/5.0 SignalBot']);
        $body = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
        if ($body === false || $code >= 400) throw new RuntimeException("HTTP $code $err: " . substr((string)$body, 0, 200));
        $j = json_decode($body, true);
        if (!is_array($j)) throw new RuntimeException('JSON emas: ' . substr($body, 0, 200));
        return $j;
    }

    private function twelve(string $s, string $tf, int $limit): array
    {
        // Bepul tarif: daqiqasiga 8 so'rov — kerak bo'lsa kutamiz
        $min = intdiv(time(), 60); $cnt = $this->db->get('td_rate', ['m' => 0, 'n' => 0]);
        if ($cnt['m'] === $min && $cnt['n'] >= 7) { sleep(61 - time() % 60); $min = intdiv(time(), 60); $cnt = ['m' => $min, 'n' => 0]; }
        $this->db->set('td_rate', ['m' => $min, 'n' => ($cnt['m'] === $min ? $cnt['n'] : 0) + 1]);
        $iv = ['15m' => '15min', '1h' => '1h', '4h' => '4h', '1d' => '1day'][$tf];
        $j = $this->http('https://api.twelvedata.com/time_series?' . http_build_query([
            'symbol' => $s, 'interval' => $iv, 'outputsize' => min(5000, $limit + 5), 'timezone' => 'UTC',
            'order' => 'ASC', 'apikey' => $this->cfg['twelvedata_key']]));
        if (($j['status'] ?? '') !== 'ok') throw new RuntimeException('TwelveData: ' . ($j['message'] ?? 'xato'));
        return array_map(fn($v) => ['t' => strtotime($v['datetime'] . ' UTC'), 'o' => +$v['open'], 'h' => +$v['high'],
            'l' => +$v['low'], 'c' => +$v['close'], 'v' => +($v['volume'] ?? 0)], $j['values']);
    }

    private function binance(string $s, string $tf, int $limit): array
    {
        $all = []; $end = null;
        while (count($all) < $limit) {
            $q = ['symbol' => $s, 'interval' => $tf, 'limit' => 1000] + ($end ? ['endTime' => $end] : []);
            // api.binance.com ba'zi mintaqalarda yopiq — ochiq data-api.binance.vision zaxira
            try { $j = $this->http('https://api.binance.com/api/v3/klines?' . http_build_query($q)); if (isset($j['code'])) throw new RuntimeException($j['msg'] ?? 'binance'); }
            catch (Throwable $x) { $j = $this->http('https://data-api.binance.vision/api/v3/klines?' . http_build_query($q)); }
            if (!$j) break;
            $part = array_map(fn($k) => ['t' => intdiv($k[0], 1000), 'o' => +$k[1], 'h' => +$k[2], 'l' => +$k[3], 'c' => +$k[4], 'v' => +$k[5]], $j);
            $all = array_merge($part, $all); $end = $j[0][0] - 1;
            if (count($j) < 1000) break;
        }
        return $all;
    }

    private function yahoo(string $s, string $tf, int $limit): array
    {
        [$iv, $range] = ['15m' => ['15m', '60d'], '1h' => ['60m', '730d'], '4h' => ['60m', '730d'], '1d' => ['1d', '10y']][$tf];
        $j = $this->http("https://query1.finance.yahoo.com/v8/finance/chart/" . rawurlencode($s) . "?interval=$iv&range=$range");
        $r = $j['chart']['result'][0] ?? throw new RuntimeException('Yahoo: ma\'lumot yo\'q');
        $q = $r['indicators']['quote'][0]; $c = [];
        foreach ($r['timestamp'] as $k => $t) {
            if ($q['close'][$k] === null || $q['open'][$k] === null) continue;
            $c[] = ['t' => $t, 'o' => $q['open'][$k], 'h' => $q['high'][$k], 'l' => $q['low'][$k], 'c' => $q['close'][$k], 'v' => $q['volume'][$k] ?? 0];
        }
        return $tf === '4h' ? self::resample($c, 14400) : $c;
    }

    public static function resample(array $c, int $p): array
    {
        $out = [];
        foreach ($c as $x) {
            $b = intdiv($x['t'], $p) * $p;
            if (!$out || end($out)['t'] !== $b) { $out[] = ['t' => $b] + $x; $out[count($out) - 1]['t'] = $b; continue; }
            $k = count($out) - 1;
            $out[$k]['h'] = max($out[$k]['h'], $x['h']); $out[$k]['l'] = min($out[$k]['l'], $x['l']);
            $out[$k]['c'] = $x['c']; $out[$k]['v'] += $x['v'];
        }
        return $out;
    }

    /**
     * Sun'iy bozor: trend/flat rejimlari almashadigan tasodifiy yurish.
     * FAQAT dasturni sinash uchun — undagi natijalar haqiqiy bozorni anglatmaydi.
     */
    public static function demo(string $symbol, array $sym, string $tf, int $limit): array
    {
        $base = 900; $step = self::SEC[$tf]; $per = intdiv($step, $base);
        $need = ($limit + 2) * $per; $now = intdiv(time(), $step) * $step;
        $start = $now - $need * $base;
        mt_srand(crc32($symbol) + intdiv($start, 86400 * 30));
        $p = (float)($sym['demo_price'] ?? 100); $vol = (float)($sym['demo_vol'] ?? 0.0015);
        $drift = 0; $c = []; $regime = 0;
        for ($k = 0; $k < $need; $k++) {
            if ($regime-- <= 0) { $regime = mt_rand(150, 900); $drift = (mt_rand(-100, 100) / 100) * $vol * 0.12; }
            $g = (mt_rand() / mt_getrandmax() + mt_rand() / mt_getrandmax() + mt_rand() / mt_getrandmax() - 1.5) * 2;
            $o = $p; $p = $p * (1 + $drift + $vol * $g * 0.5);
            $hi = max($o, $p) * (1 + abs($vol * 0.3 * mt_rand() / mt_getrandmax()));
            $lo = min($o, $p) * (1 - abs($vol * 0.3 * mt_rand() / mt_getrandmax()));
            $c[] = ['t' => $start + $k * $base, 'o' => $o, 'h' => $hi, 'l' => $lo, 'c' => $p, 'v' => mt_rand(100, 1000)];
        }
        return $per > 1 ? self::resample($c, $step) : $c;
    }
}
