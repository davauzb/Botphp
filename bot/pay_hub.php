<?php
declare(strict_types=1);

/**
 * 🔗 Humo kassa API (lib/PayHub.php) — boshqa botlar (masalan Manga UZ) shu manzilga ulanadi.
 * POST JSON, sarlavhalar: X-Hub-Ts (unix vaqt), X-Hub-Sign = hex(HMAC-SHA256(ts + "\n" + tana, kalit)).
 * Sarlavhalarni kesadigan hostinglar uchun ts/sign tanada ham bo'lishi mumkin: {"ts":..,"sign":..,"data":"<JSON matn>"}.
 *   {"action":"create","client":"manga","ref":"p123","user":"42","amount":15000,"notify_url":"https://…/humo_hook.php"}
 *   {"action":"status","client":"manga","id":7}
 *   {"action":"cancel","client":"manga","id":7}
 */
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/lib/Telegram.php';

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function hout(array $d, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($d, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    hout(['ok' => false, 'error' => 'POST kerak'], 405);
}
$ip = (string)($_SERVER['REMOTE_ADDR'] ?? '0');
if (!AdminSecurity::rate('payhub:' . $ip, 600, 60)) {
    hout(['ok' => false, 'error' => 'rate'], 429);
}
$secret = PayHub::secret();
if ($secret === '') {
    hout(['ok' => false, 'error' => 'disabled', 'msg' => "Kassa o'chiq (SlayderAi botida /payhub)"], 503);
}
$raw = (string)file_get_contents('php://input', false, null, 0, 8192);
$ts = (string)($_SERVER['HTTP_X_HUB_TS'] ?? '');
$sig = (string)($_SERVER['HTTP_X_HUB_SIGN'] ?? '');
$body = $raw;
if ($sig === '') {
    $env = json_decode($raw, true);
    if (is_array($env) && isset($env['data'], $env['sign'], $env['ts']) && is_string($env['data'])) {
        $ts = (string)$env['ts'];
        $sig = (string)$env['sign'];
        $body = $env['data'];
    }
}
if (!ctype_digit($ts) || abs(time() - (int)$ts) > PayHub::MAX_SKEW || !hash_equals(PayHub::sign($ts, $body, $secret), strtolower($sig))) {
    hout(['ok' => false, 'error' => 'auth', 'msg' => "Imzo noto'g'ri yoki soat farqi katta"], 401);
}
$req = json_decode($body, true);
if (!is_array($req)) {
    hout(['ok' => false, 'error' => 'bad_json'], 400);
}
$client = (string)($req['client'] ?? '');
if (!preg_match('/^[a-z0-9_-]{2,24}$/i', $client)) {
    hout(['ok' => false, 'error' => 'bad_client'], 400);
}
$id = (int)($req['id'] ?? 0);

try {
    switch ((string)($req['action'] ?? '')) {
        case 'create':
            $ref = (string)($req['ref'] ?? '');
            $user = (string)($req['user'] ?? '');
            if (!preg_match('/^[A-Za-z0-9:_-]{1,64}$/', $ref) || !preg_match('/^[A-Za-z0-9_-]{0,32}$/', $user)) {
                hout(['ok' => false, 'error' => 'bad_ref'], 400);
            }
            hout(PayHub::create($client, $ref, $user, (int)($req['amount'] ?? 0), (string)($req['notify_url'] ?? '')));
        case 'status':
            hout(PayHub::status($client, $id));
        case 'cancel':
            hout(PayHub::cancel($client, $id));
        case 'ping':
            hout(['ok' => true, 'humo_ready' => HumoAuto::ready(), 'time' => time()]);
    }
} catch (Throwable $e) {
    logError('payhub', 'api: ' . $e->getMessage());
    hout(['ok' => false, 'error' => 'internal'], 500);
}
hout(['ok' => false, 'error' => 'unknown_action'], 400);
