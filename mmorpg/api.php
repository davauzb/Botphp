<?php
// 🌐 WebApp JSON API. Har bir so'rov Telegram initData imzosi bilan tekshiriladi.
require __DIR__ . '/src/bootstrap.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function out(array $d): void
{
    echo json_encode($d, JSON_UNESCAPED_UNICODE);
    exit;
}

$in = json_decode(file_get_contents('php://input'), true) ?: [];
$user = webapp_auth((string)($in['initData'] ?? ''));
if (!$user) { http_response_code(401); out(['ok' => false, 'error' => 'Telegram orqali oching.']); }

try {
    $p = player_touch($user);
    $pid = (int)$p['id'];
    $a = (string)($in['a'] ?? 'state');
    $d = $in['d'] ?? [];
    if (!empty($p['banned'])) throw new GameError('⛔ Hisobingiz bloklangan.');
    if (strpos($a, 'adm_') === 0) {
        $res = admin_api($pid, $a, is_array($d) ? $d : []);
        out(['ok' => true, 'data' => $res, 'me' => player_public(player_refresh($pid)), 'v' => app_version()]);
    }
    $awakenedOnly = !in_array($a, ['state', 'awaken'], true);
    if ($awakenedOnly && !$p['ability_id']) throw new GameError('Avval uyg\'onish marosimidan o\'ting.');

    $res = [];
    switch ($a) {
        case 'state':
            $res = ['battle' => battle_get($pid), 'world' => ($w = world_get($pid)) ? world_public($w) : null, 'questions' => awakening_questions()];
            break;
        case 'awaken':
            $res = player_awaken($p, (string)($d['name'] ?? ''), (string)($d['element'] ?? ''), (string)($d['trait'] ?? ''), (string)($d['door'] ?? ''));
            break;
        case 'daily':
            $res = player_daily($p);
            break;
        case 'inventory':
            $res = ['items' => nft_inventory($pid)];
            break;
        case 'nft':
            $n = nft_get((int)($d['id'] ?? 0));
            if (!$n) throw new GameError('NFT topilmadi.');
            $owner = player_get((int)$n['owner_id']);
            $res = ['item' => nft_public($n), 'owner' => $owner['name'] ?? '🔥 Kuydirilgan', 'history' => nft_history((int)$n['id'])];
            break;
        case 'equip':
            nft_equip($pid, (int)$d['id']);
            break;
        case 'unequip':
            nft_unequip($pid, (int)$d['id']);
            break;
        case 'upgrade':
            $res = nft_upgrade($pid, (int)$d['id']);
            break;
        case 'melt':
            $res = ['gold' => nft_melt($pid, (int)$d['id']), 'mats' => $GLOBALS['MELT_MATS'] ?? []];
            break;
        case 'gift':
            nft_gift($pid, (int)$d['id'], (int)$d['to']);
            break;
        case 'craft':
            $res = craft_info($pid);
            break;
        case 'refine':
            $res = craft_refine($pid, (string)($d['out'] ?? ''), (int)($d['n'] ?? 1));
            break;
        case 'craft_item':
            $res = craft_item($pid, (string)($d['tpl'] ?? ''), (int)($d['r'] ?? 0));
            break;
        case 'learn':
            $res = craft_learn($pid, (string)($d['tpl'] ?? ''));
            break;
        case 'fuse':
            $res = craft_fuse($pid, (array)($d['ids'] ?? []));
            break;
        case 'locations':
            $res = ['locations' => locations_public($p), 'battle' => battle_get($pid)];
            break;
        case 'hunt':
            $res = ['battle' => hunt_start($p, (string)$d['loc'], !empty($d['boss']))];
            break;
        case 'act':
            $res = battle_act($p, (string)$d['action']);
            break;
        case 'moba_start':
            $res = moba_start($p);
            break;
        case 'moba_finish':
            $res = moba_finish($p, !empty($d['win']), (int)($d['k'] ?? 0), (int)($d['d'] ?? 0), (int)($d['a'] ?? 0), !empty($d['mvp']));
            break;
        case 'quests':
            $res = quests_public($pid);
            break;
        case 'quest_claim':
            $res = quest_claim($pid, (int)($d['i'] ?? -1));
            break;
        case 'quest_bonus':
            $res = quest_bonus($pid);
            break;
        case 'world_enter':
            $res = ['world' => world_enter($p, (string)($d['loc'] ?? ''))];
            break;
        case 'world_kill':
            $res = world_kill($p, (string)($d['mid'] ?? ''), (int)($d['hp'] ?? 0));
            break;
        case 'world_potion':
            $res = world_potion($p);
            break;
        case 'world_wave':
            $res = ['world' => world_wave($p)];
            break;
        case 'world_leave':
            $res = world_leave($p, (string)($d['result'] ?? 'left'), (int)($d['hp'] ?? 0));
            break;
        case 'world_sync':
            $res = world_sync($p, is_array($d) ? $d : []);
            break;
        case 'finish':
            $res = battle_finish($p, (string)($d['result'] ?? ''), (int)($d['hp'] ?? 0), (int)($d['potions'] ?? 0));
            break;
        case 'arena':
            $res = arena_fight($p);
            break;
        case 'top':
            $res = ['list' => leaderboard((string)($d['type'] ?? 'level'))];
            break;
        case 'shop':
            $res = shop_info();
            break;
        case 'buy':
            $res = shop_buy($p, (string)$d['what'], (int)($d['qty'] ?? 1));
            break;
        case 'market':
            $res = ['list' => market_browse($pid, (string)($d['slot'] ?? ''), (string)($d['sort'] ?? 'new'))];
            break;
        case 'market_sell':
            market_list_item($pid, (int)$d['id'], (int)$d['price'], (string)$d['currency']);
            break;
        case 'market_cancel':
            market_cancel($pid, (int)$d['id']);
            break;
        case 'market_buy':
            $res = ['item' => market_buy($pid, (int)$d['id'])];
            break;
        case 'donate':
            $packs = [];
            foreach (GEM_PACKS as $k => $v) $packs[] = ['id' => $k] + $v;
            $res = ['packs' => $packs, 'invoice' => invoice_current($pid), 'stars' => (bool)cfg('payment.stars_enabled', true), 'card' => (bool)cfg('payment.card_number')];
            break;
        case 'donate_card':
            $res = ['invoice' => invoice_create($pid, (string)$d['pkg'])];
            break;
        case 'donate_cancel':
            q("UPDATE invoices SET status='cancelled' WHERE player_id=? AND status='pending' AND method='card'", [$pid]);
            break;
        case 'donate_stars':
            $res = ['link' => stars_link($pid, (string)$d['pkg'])];
            break;
        default:
            throw new GameError('Noma\'lum amal.');
    }
    $me = player_public(player_refresh($pid));
    out(['ok' => true, 'data' => $res, 'me' => $me, 'v' => app_version()]);
} catch (GameError $e) {
    $me = isset($pid) ? player_public(player_refresh($pid)) : null;
    out(['ok' => false, 'error' => $e->getMessage(), 'me' => $me, 'v' => app_version()]);
} catch (Throwable $e) {
    error_log('[api] ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine());
    out(['ok' => false, 'error' => 'Server xatosi. Keyinroq urinib ko\'ring.', 'v' => app_version()]);
}

function awakening_questions(): array
{
    return [
        ['key' => 'element', 'q' => "Qorong'ulikda nima ko'rasan?", 'opts' => array_map(fn($k, $e) => ['v' => $k, 't' => $e['emoji'] . ' ' . ['olov' => 'Yonayotgan ko\'zlar', 'suv' => 'Muzlagan ko\'l', 'shamol' => 'Chaqmoq chaqnashi', 'soya' => 'Hech narsa... faqat soya'][$k]], array_keys(ELEMENTS), ELEMENTS)],
        ['key' => 'trait', 'q' => 'Seni nima kuchli qiladi?', 'opts' => [['v' => 'gazab', 't' => "😤 G'azab"], ['v' => 'aql', 't' => '🧠 Aql'], ['v' => 'sabr', 't' => '🪨 Sabr'], ['v' => 'qasos', 't' => '🗡 Qasos']]],
        ['key' => 'door', 'q' => 'Qaysi eshikni ochasan?', 'opts' => [['v' => 'oltin', 't' => '🟨 Oltin eshik'], ['v' => 'qora', 't' => '⬛ Qora eshik'], ['v' => 'qonli', 't' => '🟥 Qonli eshik'], ['v' => 'yorug', 't' => '⬜ Yorug\' eshik']]],
    ];
}
