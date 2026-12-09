<?php
/** WebApp uchun JSON API. Faqat bot egasi (Telegram initData imzosi orqali) kira oladi. */
require __DIR__ . '/bootstrap.php';
header('Content-Type: application/json; charset=utf-8');
$cfg = app_config();
$out = function ($d, int $code = 200) { http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION); exit; };

$init = $_SERVER['HTTP_X_INIT_DATA'] ?? '';
$user = $init ? Telegram::verifyInitData($init, $cfg['bot_token']) : null;
$devOk = !empty($cfg['dev_key']) && hash_equals((string)$cfg['dev_key'], (string)($_SERVER['HTTP_X_DEV_KEY'] ?? ''));
if (!$devOk && (!$user || (int)$user['id'] !== (int)$cfg['owner_id'])) $out(['error' => 'Ruxsat yo\'q'], 403);

$e = new Engine($cfg);
$s = strtoupper(preg_replace('/[^A-Za-z]/', '', $_GET['s'] ?? ''));
try {
    switch ($_GET['a'] ?? '') {
        case 'overview':
            $rows = [];
            foreach ($cfg['symbols'] as $k => $sym) {
                try {
                    $a = $e->analyze($k, false);
                    $rows[] = ['symbol' => $k, 'name' => $sym['name'] ?? $k, 'price' => $a['price'], 'digits' => $a['digits'], 't' => $a['t'],
                        'bias' => $a['bias'], 'long' => $a['long']['score'], 'short' => $a['short']['score'], 'threshold' => $a['threshold'],
                        'signal' => $a['signal'] ? $a['signal']['dir'] : null, 'blocked' => $a['signal_blocked'] ?? null,
                        'edge' => $a['prob']['edge'], 'oos_win' => $a['prob']['win_rate'], 'oos_avg_r' => $a['prob']['avg_r'], 'oos_n' => $a['prob']['n']];
                } catch (Throwable $x) { $rows[] = ['symbol' => $k, 'name' => $sym['name'] ?? $k, 'error' => $x->getMessage()]; }
            }
            $out(['rows' => $rows, 'mode' => $cfg['data_mode'], 'tf' => $cfg['entry_tf'], 'htf' => $cfg['htf']]);
        case 'analyze':
            $out($e->analyze($s));
        case 'signals':
            $out(['open' => $e->db->signals('open'), 'closed' => $e->db->signals('closed', 150)]);
        case 'stats':
            $out($e->liveStats());
        case 'backtest':
            $out($e->backtest($s, !empty($_GET['force'])));
        case 'lot':
            $out($e->lot($s, (float)$_GET['balance'], (float)$_GET['risk'], (float)$_GET['sl_pips'], isset($_GET['price']) ? (float)$_GET['price'] : null));
        case 'scan':
            $r = $e->scan(); $tg = new Telegram($cfg['bot_token']);
            if ($cfg['owner_id']) foreach ($r['new'] as $sg) $tg->send((int)$cfg['owner_id'], signal_message($e, $sg));
            $out($r);
        case 'meta':
            $out(['symbols' => array_map(fn($k, $v) => ['symbol' => $k, 'name' => $v['name'] ?? $k, 'pip' => $v['pip'], 'digits' => $v['digits'] ?? 5,
                'lots' => !empty($v['pip_value']) || !empty($v['pip_value_quote'])], array_keys($cfg['symbols']), $cfg['symbols']),
                'risk' => $cfg['risk'], 'mode' => $cfg['data_mode']]);
        default:
            $out(['error' => 'Noma\'lum amal'], 400);
    }
} catch (Throwable $x) { $out(['error' => $x->getMessage()], 500); }
