<?php
// 💠 NFT buyumlar: har bir qurol/zirh/tumor — noyob token, seriya raqami, egasi va tarixi bilan.
// Afsonaviy va undan yuqori kamyoblikdagi har bir shablon uchun cheklangan nusxa (supply cap) bor.

function nft_get(int $id): ?array
{
    return row('SELECT * FROM nfts WHERE id=?', [$id]);
}

function nft_mint(int $owner, string $tpl, int $rarity, string $source): array
{
    // Cheklangan nusxa tugagan bo'lsa — kamyoblik pasayadi
    while ($rarity > 0 && RARITIES[$rarity]['cap'] > 0) {
        $count = (int)val('SELECT COUNT(*) FROM nfts WHERE tpl=? AND rarity=?', [$tpl, $rarity]);
        if ($count < RARITIES[$rarity]['cap']) break;
        $rarity--;
    }
    $serial = (int)val('SELECT COUNT(*) FROM nfts WHERE tpl=? AND rarity=?', [$tpl, $rarity]) + 1;
    $now = time();
    q('INSERT INTO nfts(tpl,rarity,serial,owner_id,source,minted_at) VALUES(?,?,?,?,?,?)', [$tpl, $rarity, $serial, $owner, $source, $now]);
    $id = (int)db()->lastInsertId();
    $token = 'SOYA-' . str_pad(strtoupper(base_convert((string)($id * 7919 + 100000), 10, 36)), 6, '0', STR_PAD_LEFT);
    $hash = '0x' . hash('sha256', "$id|$token|$tpl|$rarity|$serial|$owner|$now");
    q('UPDATE nfts SET token=?, hash=? WHERE id=?', [$token, $hash, $id]);
    q('INSERT INTO nft_log(nft_id,from_id,to_id,action,at) VALUES(?,?,?,?,?)', [$id, 0, $owner, 'mint:' . $source, $now]);
    return nft_get($id);
}

function nft_stats(array $n): array
{
    $t = ITEMS[$n['tpl']];
    $m = RARITIES[$n['rarity']]['mult'] * (1 + $n['plus'] * 0.08) * (1 + ($t[2] - 1) * 0.05);
    $s = [];
    foreach ($t[3] as $k => $v) $s[$k] = (int)round($v * $m);
    return $s;
}

function nft_public(array $n): array
{
    $t = ITEMS[$n['tpl']];
    $r = RARITIES[$n['rarity']];
    return [
        'id' => (int)$n['id'], 'token' => $n['token'], 'tpl' => $n['tpl'], 'name' => $t[1],
        'slot' => $t[0], 'slot_name' => SLOTS[$t[0]]['name'], 'slot_emoji' => SLOTS[$t[0]]['emoji'],
        'tier' => $t[2], 'rarity' => (int)$n['rarity'], 'rarity_name' => $r['name'], 'color' => $r['color'],
        'plus' => (int)$n['plus'], 'serial' => (int)$n['serial'], 'cap' => $r['cap'],
        'stats' => nft_stats($n), 'equipped' => (bool)$n['equipped'], 'locked' => (bool)$n['locked'],
        'hash' => $n['hash'], 'owner_id' => (int)$n['owner_id'], 'minted_at' => (int)$n['minted_at'],
        'img' => img_url('item', $n['tpl'], (int)$n['rarity']),
        'melt' => intdiv(nft_melt_value($n), 2),
        'upgrade' => (int)$n['plus'] < MAX_PLUS ? nft_upgrade_info($n) : null,
    ];
}

function nft_own(int $pid, int $nftId): array
{
    $n = nft_get($nftId);
    if (!$n || (int)$n['owner_id'] !== $pid) throw new GameError('Bu NFT sizga tegishli emas.');
    return $n;
}

function nft_inventory(int $pid): array
{
    $list = rows('SELECT * FROM nfts WHERE owner_id=? ORDER BY equipped DESC, rarity DESC, plus DESC, id DESC', [$pid]);
    return array_map('nft_public', $list);
}

function nft_equip(int $pid, int $nftId): void
{
    $n = nft_own($pid, $nftId);
    if ($n['locked']) throw new GameError('Bozorga qo\'yilgan NFT\'ni kiyib bo\'lmaydi.');
    $slot = ITEMS[$n['tpl']][0];
    tx(function () use ($pid, $n, $slot) {
        foreach (rows('SELECT id,tpl FROM nfts WHERE owner_id=? AND equipped=1', [$pid]) as $e) {
            if (ITEMS[$e['tpl']][0] === $slot) q('UPDATE nfts SET equipped=0 WHERE id=?', [$e['id']]);
        }
        q('UPDATE nfts SET equipped=1 WHERE id=?', [$n['id']]);
    });
    player_clamp_hp($pid);
}

function nft_unequip(int $pid, int $nftId): void
{
    nft_own($pid, $nftId);
    q('UPDATE nfts SET equipped=0 WHERE id=?', [$nftId]);
    player_clamp_hp($pid);
}

function player_clamp_hp(int $pid): void
{
    $p = player_get($pid);
    $max = player_stats($p)['hp_max'];
    if ($p['hp'] > $max) q('UPDATE players SET hp=? WHERE id=?', [$max, $pid]);
}

function nft_upgrade_info(array $n): array
{
    $plus = (int)$n['plus'];
    return [
        'cost' => (int)(150 * pow($plus + 1, 2) * (1 + $n['rarity'] * 0.6)),
        'chance' => max(15, 100 - $plus * 7),
        'risk' => $plus >= 5,
    ];
}

/** 🔨 Temirchi: +1 kuchaytirish. +5 dan keyin muvaffaqiyatsizlikda daraja tushadi */
function nft_upgrade(int $pid, int $nftId): array
{
    return tx(function () use ($pid, $nftId) {
        $n = nft_own($pid, $nftId);
        if ($n['plus'] >= MAX_PLUS) throw new GameError('Maksimal daraja!');
        $info = nft_upgrade_info($n);
        $p = player_get($pid);
        if ($p['gold'] < $info['cost']) throw new GameError("Oltin yetarli emas ({$info['cost']} 🪙 kerak).");
        q('UPDATE players SET gold=gold-? WHERE id=?', [$info['cost'], $pid]);
        $ok = chance($info['chance']);
        $plus = (int)$n['plus'];
        if ($ok) $plus++;
        elseif ($info['risk']) $plus--;
        q('UPDATE nfts SET plus=? WHERE id=?', [$plus, $nftId]);
        quest_add($pid, 'upgrade', 1);
        q('INSERT INTO nft_log(nft_id,from_id,to_id,action,price,currency,at) VALUES(?,?,?,?,?,?,?)',
            [$nftId, $pid, $pid, $ok ? 'upgrade+' : 'upgrade-fail', $info['cost'], 'gold', time()]);
        return ['success' => $ok, 'plus' => $plus, 'item' => nft_public(nft_get($nftId))];
    });
}

function nft_melt_value(array $n): int
{
    return (int)(RARITIES[$n['rarity']]['sell'] * (1 + $n['plus'] * 0.25) * (1 + (ITEMS[$n['tpl']][2] - 1) * 0.2));
}

/** 🔥 Eritish: NFT yo'q qilinadi, oltin beriladi */
function nft_melt(int $pid, int $nftId): int
{
    return tx(function () use ($pid, $nftId) {
        $n = nft_own($pid, $nftId);
        if ($n['equipped'] || $n['locked']) throw new GameError('Avval yechib oling / bozordan oling.');
        $g = intdiv(nft_melt_value($n), 2);
        q('UPDATE players SET gold=gold+? WHERE id=?', [$g, $pid]);
        $GLOBALS['MELT_MATS'] = mats_add($pid, melt_mats($n));
        q('UPDATE nfts SET owner_id=0, equipped=0 WHERE id=?', [$nftId]); // 0 = kuydirilgan (burn)
        q('INSERT INTO nft_log(nft_id,from_id,to_id,action,price,currency,at) VALUES(?,?,?,?,?,?,?)', [$nftId, $pid, 0, 'burn', $g, 'gold', time()]);
        return $g;
    });
}

/** 🎁 Boshqa o'yinchiga sovg'a qilish */
function nft_gift(int $pid, int $nftId, int $to): void
{
    tx(function () use ($pid, $nftId, $to) {
        $n = nft_own($pid, $nftId);
        if ($n['equipped'] || $n['locked']) throw new GameError('Avval yechib oling / bozordan oling.');
        $target = player_get($to);
        if (!$target || !$target['ability_id'] || $to === $pid) throw new GameError('Bunday o\'yinchi topilmadi.');
        q('UPDATE nfts SET owner_id=? WHERE id=?', [$to, $nftId]);
        q('INSERT INTO nft_log(nft_id,from_id,to_id,action,at) VALUES(?,?,?,?,?)', [$nftId, $pid, $to, 'gift', time()]);
        $from = player_get($pid);
        tg_send($to, "🎁 <b>" . htmlspecialchars($from['name']) . "</b> sizga NFT sovg'a qildi: <b>" .
            ITEMS[$n['tpl']][1] . "</b> " . RARITIES[$n['rarity']]['emoji'] . ' ' . RARITIES[$n['rarity']]['name'] . " ({$n['token']})", kb_webapp('🎒 Inventarni ochish'));
    });
}

function nft_history(int $nftId): array
{
    return rows("SELECT l.action, l.price, l.currency, l.at, f.name AS from_name, t.name AS to_name
        FROM nft_log l LEFT JOIN players f ON f.id=l.from_id LEFT JOIN players t ON t.id=l.to_id
        WHERE l.nft_id=? ORDER BY l.id DESC LIMIT 20", [$nftId]);
}

// ===================== 🏪 BOZOR =====================

function market_list_item(int $pid, int $nftId, int $price, string $cur): void
{
    if (!in_array($cur, ['gold', 'gems'], true)) throw new GameError('Valyuta noto\'g\'ri.');
    if ($price < 1 || $price > 100000000) throw new GameError('Narx noto\'g\'ri.');
    tx(function () use ($pid, $nftId, $price, $cur) {
        $n = nft_own($pid, $nftId);
        if ($n['locked']) throw new GameError('Allaqachon bozorda.');
        if ((int)val('SELECT COUNT(*) FROM market WHERE seller_id=?', [$pid]) >= 20) throw new GameError('Bozorda 20 tadan ortiq e\'lon qo\'yib bo\'lmaydi.');
        q('UPDATE nfts SET locked=1, equipped=0 WHERE id=?', [$nftId]);
        q('INSERT INTO market(nft_id,seller_id,price,currency,created_at) VALUES(?,?,?,?,?)', [$nftId, $pid, $price, $cur, time()]);
    });
    player_clamp_hp($pid);
}

function market_cancel(int $pid, int $listingId): void
{
    tx(function () use ($pid, $listingId) {
        $l = row('SELECT * FROM market WHERE id=? AND seller_id=?', [$listingId, $pid]);
        if (!$l) throw new GameError('E\'lon topilmadi.');
        q('DELETE FROM market WHERE id=?', [$listingId]);
        q('UPDATE nfts SET locked=0 WHERE id=?', [$l['nft_id']]);
    });
}

function market_buy(int $pid, int $listingId): array
{
    return tx(function () use ($pid, $listingId) {
        $l = row('SELECT * FROM market WHERE id=?', [$listingId]);
        if (!$l) throw new GameError('Bu NFT allaqachon sotilgan.');
        if ((int)$l['seller_id'] === $pid) throw new GameError('O\'z NFT\'ingizni sotib ololmaysiz.');
        $cur = $l['currency'];
        $p = player_get($pid);
        if ($p[$cur] < $l['price']) throw new GameError('Mablag\' yetarli emas.');
        $fee = (int)ceil($l['price'] * MARKET_FEE / 100);
        q("UPDATE players SET $cur=$cur-? WHERE id=?", [$l['price'], $pid]);
        q("UPDATE players SET $cur=$cur+? WHERE id=?", [$l['price'] - $fee, $l['seller_id']]);
        q('UPDATE nfts SET owner_id=?, locked=0, equipped=0 WHERE id=?', [$pid, $l['nft_id']]);
        q('DELETE FROM market WHERE id=?', [$listingId]);
        q('INSERT INTO nft_log(nft_id,from_id,to_id,action,price,currency,at) VALUES(?,?,?,?,?,?,?)',
            [$l['nft_id'], $l['seller_id'], $pid, 'sale', $l['price'], $cur, time()]);
        $n = nft_get((int)$l['nft_id']);
        tg_send($l['seller_id'], "💰 NFT sotildi: <b>" . ITEMS[$n['tpl']][1] . "</b> ({$n['token']})\nTushum: <b>" .
            ($l['price'] - $fee) . ($cur === 'gold' ? ' 🪙' : ' 💎') . "</b> (komissiya {$fee})");
        return nft_public($n);
    });
}

function market_browse(int $pid, string $filter = '', string $sort = 'new'): array
{
    $order = ['new' => 'm.id DESC', 'cheap' => 'm.currency, m.price ASC', 'rare' => 'n.rarity DESC, n.plus DESC'][$sort] ?? 'm.id DESC';
    $list = rows("SELECT m.id AS listing_id, m.price, m.currency, m.seller_id, p.name AS seller_name, n.*
        FROM market m JOIN nfts n ON n.id=m.nft_id JOIN players p ON p.id=m.seller_id ORDER BY $order LIMIT 200");
    $out = [];
    foreach ($list as $r) {
        if ($filter && ITEMS[$r['tpl']][0] !== $filter) continue;
        $c = nft_public($r);
        $c['listing'] = ['id' => (int)$r['listing_id'], 'price' => (int)$r['price'], 'currency' => $r['currency'],
            'seller' => $r['seller_name'], 'mine' => (int)$r['seller_id'] === $pid];
        $out[] = $c;
    }
    return $out;
}
