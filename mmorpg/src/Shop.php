<?php
// 🛒 Do'kon: sandiqlar (material to'plamlari), ichimlik, energiya, qobiliyatni qayta tashlash.

function shop_info(): array
{
    $chests = [];
    foreach (CHESTS as $id => $c) {
        $chests[] = ['id' => $id, 'name' => $c[0], 'price' => $c[1], 'currency' => $c[2], 'info' => CHEST_INFO[$id] ?? [], 'img' => img_url('chest', $id, $id === 'royal' ? 3 : ($id === 'crystal' ? 2 : 0))];
    }
    return [
        'chests' => $chests,
        'potion' => POTION_PRICE, 'energy' => ENERGY_REFILL_GEMS, 'reroll' => REROLL_GEMS,
    ];
}

function shop_buy(array $p, string $what, int $qty = 1): array
{
    $pid = (int)$p['id'];
    $qty = max(1, min(10, $qty));
    return tx(function () use ($p, $pid, $what, $qty) {
        $p = player_get($pid);
        if (strpos($what, 'chest:') === 0) {
            $id = substr($what, 6);
            if (!isset(CHESTS[$id])) throw new GameError('Sandiq topilmadi.');
            [$name, $price, $cur, $weights] = CHESTS[$id];
            $total = $price * $qty;
            if ($p[$cur] < $total) throw new GameError('Mablag\' yetarli emas.');
            q("UPDATE players SET $cur=$cur-?, chests=chests+? WHERE id=?", [$total, $qty, $pid]);
            quest_add($pid, 'chest', $qty);
            $ml = [];
            for ($i = 0; $i < $qty; $i++) $ml = array_merge($ml, chest_roll($id, (int)$p['level']));
            $unlock = ability_check_unlock($pid);
            return ['mats' => mats_add($pid, $ml), 'unlock' => $unlock];
        }
        if ($what === 'potion') {
            $cost = POTION_PRICE * $qty;
            if ($p['gold'] < $cost) throw new GameError('Oltin yetarli emas.');
            q('UPDATE players SET gold=gold-?, potions=potions+? WHERE id=?', [$cost, $qty, $pid]);
            return ['potions' => $qty];
        }
        if ($what === 'energy') {
            if ($p['gems'] < ENERGY_REFILL_GEMS) throw new GameError('Kristall yetarli emas.');
            q('UPDATE players SET gems=gems-?, energy=?, energy_at=? WHERE id=?', [ENERGY_REFILL_GEMS, energy_max($p), time(), $pid]);
            return ['energy' => energy_max($p)];
        }
        if ($what === 'reroll') {
            if ($p['gems'] < REROLL_GEMS) throw new GameError('Kristall yetarli emas.');
            $new = ability_roll($p['element'], 1.6, $p['ability_id']);
            q('UPDATE players SET gems=gems-?, ability_id=?, ability_stage=1 WHERE id=?', [REROLL_GEMS, $new, $pid]);
            player_clamp_hp($pid);
            return ['ability' => ability_public($new, 1, player_get($pid))];
        }
        throw new GameError('Noma\'lum mahsulot.');
    });
}
