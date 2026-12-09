<?php
declare(strict_types=1);

/**
 * Mini App uchun API. Har bir so'rovda Telegram initData tekshiriladi.
 * POST JSON: {"action": "me"|"catalog"|"episodes"|"watch"|"invoice", "initData": "...", ...}
 */
require_once dirname(__DIR__) . '/src/bootstrap.php';
require_once dirname(__DIR__) . '/src/Bot.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function reply(array $data, int $code = 200): never
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'POST kerak'], 405);
}
$req = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($req)) {
    reply(['error' => 'noto\'g\'ri so\'rov'], 400);
}
$cfg = app_config();
$tgUser = WebAppAuth::validate((string)($req['initData'] ?? ''), (string)$cfg['bot_token']);
if ($tgUser === null) {
    reply(['error' => 'Telegram orqali oching'], 401);
}
$store = app_store();
$user = $store->touchUser($tgUser);
$userId = (int)$user['id'];
$premium = (int)$user['premium_until'] > time();

switch ((string)($req['action'] ?? '')) {
    case 'me':
        reply([
            'id' => $userId,
            'name' => $user['first_name'],
            'premium' => $premium,
            'premium_until' => $premium ? (int)$user['premium_until'] : null,
            'price_stars' => (int)$cfg['premium_price_stars'],
            'premium_days' => (int)$cfg['premium_days'],
        ]);

    case 'catalog':
        $rows = array_map(fn($s) => [
            'id' => (int)$s['id'], 'title' => $s['title'], 'description' => $s['description'],
            'cover_url' => $s['cover_url'], 'episode_count' => (int)$s['episode_count'],
        ], $store->seriesList());
        reply(['series' => $rows]);

    case 'episodes':
        $eps = array_map(fn($e) => [
            'id' => (int)$e['id'], 'number' => (int)$e['number'], 'title' => $e['title'],
            'premium' => (bool)$e['is_premium'], 'locked' => (bool)$e['is_premium'] && !$premium,
        ], $store->episodes((int)($req['series_id'] ?? 0)));
        reply(['episodes' => $eps]);

    case 'watch':
        $ep = $store->episode((int)($req['episode_id'] ?? 0));
        if (!$ep) {
            reply(['error' => 'qism topilmadi'], 404);
        }
        if ((int)$ep['is_premium'] === 1 && !$premium) {
            reply(['error' => 'premium', 'need_premium' => true], 402);
        }
        // Videoni bot chatiga yuboramiz: forward/saqlash taqiqlangan (protect_content)
        $res = app_tg()->call('sendVideo', [
            'chat_id' => $userId,
            'video' => $ep['file_id'],
            'caption' => "🎬 {$ep['series_title']} — {$ep['number']}-qism" . ($ep['title'] !== '' ? "\n{$ep['title']}" : ''),
            'protect_content' => true,
            'supports_streaming' => true,
        ]);
        if (empty($res['ok'])) {
            reply(['error' => 'Video yuborilmadi. Botga /start yozib, qaytadan urinib ko\'ring.'], 502);
        }
        $store->countView((int)$ep['id']);
        reply(['ok' => true]);

    case 'invoice':
        $bot = new Bot($cfg, app_tg(), $store);
        $res = app_tg()->call('createInvoiceLink', $bot->invoiceParams($userId));
        if (empty($res['ok'])) {
            reply(['error' => 'To\'lov havolasi yaratilmadi'], 502);
        }
        reply(['url' => $res['result']]);
}
reply(['error' => 'noma\'lum amal'], 400);
