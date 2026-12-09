<?php
declare(strict_types=1);

/**
 * Mini App uchun API. Har bir so'rovda Telegram initData imzosi tekshiriladi.
 * POST JSON: {"action": "...", "initData": "...", ...}
 */
require_once dirname(__DIR__) . '/src/bootstrap.php';
require_once dirname(__DIR__) . '/src/Bot.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

function reply(array $data, int $code = 200): never
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function int_arg(array $req, string $key): int
{
    $v = $req[$key] ?? 0;
    return is_int($v) || (is_string($v) && ctype_digit($v)) ? (int)$v : 0;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'POST kerak'], 405);
}
$raw = (string)file_get_contents('php://input', false, null, 0, 16384);
$req = json_decode($raw, true);
if (!is_array($req)) {
    reply(['error' => "Noto'g'ri so'rov"], 400);
}
$cfg = app_config();
$store = app_store();

// imzosiz so'rovlarni IP bo'yicha ham cheklaymiz (initData taxmin qilishga urinishlarga qarshi)
$ip = $_SERVER['REMOTE_ADDR'] ?? '0';
if (!$store->rateHit('ip:' . $ip, 300, 60)) {
    reply(['error' => "Juda ko'p so'rov. Bir daqiqadan so'ng urinib ko'ring."], 429);
}
$tgUser = WebAppAuth::validate((string)($req['initData'] ?? ''), (string)$cfg['bot_token']);
if ($tgUser === null) {
    reply(['error' => 'Ilovani Telegram orqali oching'], 401);
}
$user = $store->touchUser($tgUser);
$userId = (int)$user['id'];
if ((int)($user['banned'] ?? 0) === 1) {
    reply(['error' => 'Hisobingiz bloklangan'], 403);
}
$action = (string)($req['action'] ?? '');
$limits = ['watch' => 30, 'progress' => 120, 'invoice' => 10, 'follow' => 30];
if (!$store->rateHit("api:{$userId}:" . (isset($limits[$action]) ? $action : 'read'), $limits[$action] ?? 120, 60)) {
    reply(['error' => "Juda ko'p so'rov. Biroz kuting."], 429);
}
$premium = (int)$user['premium_until'] > time();

/** Seriyani mijozga beriladigan ko'rinishga keltirish */
$seriesOut = function (array $s, array $followed): array {
    return [
        'id' => (int)$s['id'], 'title' => $s['title'], 'description' => $s['description'],
        'cover_url' => $s['cover_url'], 'episode_count' => (int)$s['episode_count'],
        'is_new' => (int)($s['updated_at'] ?? 0) > time() - 3 * 86400,
        'followed' => in_array((int)$s['id'], $followed, true),
    ];
};

switch ($action) {
    case 'me':
        reply([
            'id' => $userId,
            'name' => $user['first_name'],
            'premium' => $premium,
            'premium_until' => $premium ? (int)$user['premium_until'] : null,
            'price_stars' => (int)$cfg['premium_price_stars'],
            'premium_days' => (int)$cfg['premium_days'],
            'support' => $cfg['support_contact'],
        ]);

    case 'home':
        $followed = $store->followedIds($userId);
        reply([
            'continue' => array_map(fn($r) => [
                'episode_id' => (int)$r['id'], 'number' => (int)$r['number'], 'title' => $r['title'],
                'series_id' => (int)$r['series_id'], 'series_title' => $r['series_title'], 'cover_url' => $r['cover_url'],
                'percent' => $r['duration'] > 0 ? (int)round(100 * $r['position'] / $r['duration']) : 0,
            ], $store->continueWatching($userId)),
            'series' => array_map(fn($s) => $seriesOut($s, $followed), $store->seriesList()),
        ]);

    case 'episodes':
        $sid = int_arg($req, 'series_id');
        $prog = $store->progressMap($userId, $sid);
        $eps = array_map(function ($e) use ($premium, $prog) {
            $p = $prog[(int)$e['id']] ?? null;
            return [
                'id' => (int)$e['id'], 'number' => (int)$e['number'], 'title' => $e['title'],
                'premium' => (bool)$e['is_premium'], 'locked' => (bool)$e['is_premium'] && !$premium,
                'ready' => (bool)$e['ready'], 'is_new' => (int)$e['created_at'] > time() - 3 * 86400,
                'percent' => $p && $p['duration'] > 0 ? min(100, (int)round(100 * $p['position'] / $p['duration'])) : 0,
            ];
        }, $store->episodes($sid));
        reply(['episodes' => $eps, 'followed' => in_array($sid, $store->followedIds($userId), true)]);

    case 'watch':
        $ep = $store->episode(int_arg($req, 'episode_id'));
        if (!$ep) {
            reply(['error' => 'Qism topilmadi'], 404);
        }
        if ((int)$ep['is_premium'] === 1 && !$premium) {
            reply(['error' => 'premium', 'need_premium' => true], 402);
        }
        if ((string)$ep['video_path'] === '') {
            reply(['error' => 'Bu qism hali tayyorlanmoqda'], 409);
        }
        $store->countView((int)$ep['id']);
        $prev = $store->neighbour((int)$ep['series_id'], (int)$ep['number'], -1);
        $next = $store->neighbour((int)$ep['series_id'], (int)$ep['number'], 1);
        reply([
            'url' => VideoLink::make((int)$ep['id'], $userId, (string)$cfg['stream_secret']),
            'episode_id' => (int)$ep['id'],
            'series_id' => (int)$ep['series_id'],
            'title' => "{$ep['series_title']} — {$ep['number']}-qism",
            'subtitle' => $ep['title'],
            'resume' => $store->progressOf($userId, (int)$ep['id']),
            'prev_id' => $prev ? (int)$prev['id'] : null,
            'next_id' => $next ? (int)$next['id'] : null,
            'next_locked' => $next ? ((int)$next['is_premium'] === 1 && !$premium) : false,
            'watermark' => 'ID ' . $userId,
        ]);

    case 'progress':
        $eid = int_arg($req, 'episode_id');
        $pos = (float)($req['position'] ?? 0);
        $dur = (float)($req['duration'] ?? 0);
        if ($eid > 0 && $store->episode($eid) && is_finite($pos) && is_finite($dur)) {
            $store->saveProgress($userId, $eid, $pos, $dur);
        }
        reply(['ok' => true]);

    case 'follow':
        $sid = int_arg($req, 'series_id');
        if (!$store->seriesExists($sid)) {
            reply(['error' => 'Seriya topilmadi'], 404);
        }
        $store->setFollow($userId, $sid, (bool)($req['on'] ?? false));
        reply(['ok' => true, 'followed' => in_array($sid, $store->followedIds($userId), true)]);

    case 'invoice':
        $bot = new Bot($cfg, app_tg(), $store);
        $res = app_tg()->call('createInvoiceLink', $bot->invoiceParams($userId));
        if (empty($res['ok'])) {
            reply(['error' => "To'lov havolasi yaratilmadi"], 502);
        }
        reply(['url' => $res['result']]);
}
reply(['error' => "Noma'lum amal"], 400);
