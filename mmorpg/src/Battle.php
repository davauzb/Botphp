<?php
// ⚔️ Jang tizimi: PvE (ov, boss) va PvP arena.

function fighter_from_player(array $p): array
{
    $st = player_stats($p);
    $a = ABILITIES[$p['ability_id']];
    $stage = (int)$p['ability_stage'];
    return [
        'name' => $p['name'], 'hp' => min((int)$p['hp'], $st['hp_max']), 'hp_max' => $st['hp_max'],
        'atk' => $st['atk'], 'def' => $st['def'], 'spd' => $st['spd'], 'luck' => $st['luck'],
        'mana' => $st['mana_max'], 'mana_max' => $st['mana_max'], 'fx' => $st['fx'],
        'skill' => ['name' => $a[3][0], 'mult' => $a[3][1] * (1 + 0.15 * ($stage - 1)), 'mana' => $a[3][2]],
        'element' => $p['element'], 'revived' => false, 'stunned' => false, 'boss' => false,
    ];
}

function monster_make(string $locId, int $playerLevel, bool $boss): array
{
    $loc = LOCATIONS[$locId];
    $L = max($loc[1], min($loc[2], $playerLevel + mt_rand(-1, 2)));
    $idx = mt_rand(0, count($loc[4]) - 1);
    $name = $boss ? $loc[5] : $loc[4][$idx];
    $hp = (int)((85 + $L * 34) * ($boss ? 3.8 : 1));
    return [
        'name' => $name, 'lvl' => $L, 'hp' => $hp, 'hp_max' => $hp,
        'atk' => (int)((10 + $L * 3.9) * ($boss ? 1.6 : 1)), 'def' => (int)((4 + $L * 2.3) * ($boss ? 1.4 : 1)),
        'spd' => 8 + $L, 'luck' => 3, 'fx' => $boss ? ['crit' => 8] : [], 'mana' => 0, 'mana_max' => 0,
        'boss' => $boss, 'stunned' => false, 'revived' => false,
        'img' => img_url('mon', $name, $boss ? 3 : 0),
    ];
}

/** Bitta zarba. $att -> $def. Log satrlarini qaytaradi. */
function strike(array &$att, array &$def, array &$log, float $mult = 1.0, float $pierce = 0.0, bool $night = false): void
{
    $fa = $att['fx'];
    $fd = $def['fx'];
    // Chetlab o'tish
    $dodge = min(55, ($fd['dodge'] ?? 0) + max(0, ($def['spd'] - $att['spd']) / 4));
    if (chance($dodge)) {
        $log[] = "💨 {$def['name']} zarbadan chetlab o'tdi!";
        return;
    }
    $dmgPct = $fa['dmg'] ?? 0;
    if ($night) {
        $dmgPct += $fa['night'] ?? 0;
        if (($att['element'] ?? '') === 'soya') $dmgPct += 10; // soya stixiyasi tunda kuchliroq
    }
    $atk = $att['atk'] * (1 + $dmgPct / 100) * $mult;
    $defv = $def['def'] * (1 - $pierce);
    $dmg = $atk * (100 / (100 + $defv)) * (0.9 + rnd() * 0.2);
    $critChance = 5 + $att['luck'] / 4 + ($fa['crit'] ?? 0);
    $crit = chance($critChance);
    if ($crit) $dmg *= 1.5 + ($fa['critx'] ?? 0) / 100;
    $dmg = max(1, (int)round($dmg));
    $def['hp'] -= $dmg;
    $log[] = ($crit ? '💥 KRITIK! ' : '⚔️ ') . "{$att['name']} → {$def['name']}: -$dmg";
    if (!empty($fa['lifesteal'])) {
        $h = (int)round($dmg * $fa['lifesteal'] / 100);
        if ($h > 0) { $att['hp'] = min($att['hp_max'], $att['hp'] + $h); $log[] = "🩸 {$att['name']} +$h jon so'rdi"; }
    }
    if (!empty($fd['reflect']) && $def['hp'] > 0) {
        $r = (int)round($dmg * $fd['reflect'] / 100);
        if ($r > 0) { $att['hp'] -= $r; $log[] = "🪞 {$def['name']} $r zararni qaytardi"; }
    }
    if (!empty($fa['stun']) && $def['hp'] > 0 && chance($fa['stun'])) {
        $def['stunned'] = true;
        $log[] = "😵 {$def['name']} karaxt bo'ldi!";
    }
    if (!empty($fa['execute']) && empty($def['boss']) && $def['hp'] > 0 && $def['hp'] < $def['hp_max'] * 0.2 && chance($fa['execute'])) {
        $def['hp'] = 0;
        $log[] = "☠️ QATL! {$att['name']} {$def['name']}ni bir zarbada tugatdi!";
    }
}

/** Raund boshida/oxirida: kuydirish, tiklanish, tirilish */
function tick(array &$f, array &$enemy, array &$log): void
{
    $fx = $f['fx'];
    if (!empty($fx['burn']) && $enemy['hp'] > 0) {
        $b = max(1, (int)round($f['atk'] * $fx['burn'] / 100));
        $enemy['hp'] -= $b;
        $log[] = "🔥 {$enemy['name']} kuydi: -$b";
    }
    if (!empty($fx['regen']) && $f['hp'] > 0) {
        $f['hp'] = min($f['hp_max'], $f['hp'] + (int)round($f['hp_max'] * $fx['regen'] / 100));
    }
    $f['mana'] = min($f['mana_max'], $f['mana'] + 5 + ($fx['manaregen'] ?? 0));
}

function try_revive(array &$f, array &$log): void
{
    if ($f['hp'] <= 0 && !$f['revived'] && !empty($f['fx']['revive'])) {
        $f['revived'] = true;
        $f['hp'] = (int)round($f['hp_max'] * min(100, $f['fx']['revive']) / 100);
        $log[] = "🔥🕊 {$f['name']} kuldan qayta tirildi! (+{$f['hp']})";
    }
}

/** Bir tomonning harakati (asosiy + qo'shimcha zarba) */
function do_attack(array &$a, array &$b, array &$log, bool $useSkill, bool $night): void
{
    if ($a['stunned']) {
        $a['stunned'] = false;
        $log[] = "😵 {$a['name']} karaxt — yurish o'tkazib yuborildi";
        return;
    }
    if ($useSkill) {
        $a['mana'] -= $a['skill']['mana'];
        $log[] = "✨ {$a['name']}: «{$a['skill']['name']}»!";
        strike($a, $b, $log, $a['skill']['mult'] * (1 + ($a['fx']['skill'] ?? 0) / 100), 0.3, $night);
    } else {
        strike($a, $b, $log, 1.0, 0, $night);
    }
    if ($b['hp'] > 0 && !empty($a['fx']['extra']) && chance($a['fx']['extra'])) {
        $log[] = "⚡ Qo'shimcha zarba!";
        strike($a, $b, $log, 0.7, 0, $night);
    }
}

// ===================== PvE =====================

function battle_get(int $pid): ?array
{
    $s = val('SELECT state FROM battles WHERE player_id=?', [$pid]);
    return $s ? json_decode($s, true) : null;
}

function battle_save(int $pid, array $b): void
{
    q('INSERT INTO battles(player_id,state,updated_at) VALUES(?,?,?) ON CONFLICT(player_id) DO UPDATE SET state=excluded.state, updated_at=excluded.updated_at',
        [$pid, json_encode($b, JSON_UNESCAPED_UNICODE), time()]);
}

function locations_public(array $p): array
{
    $out = [];
    foreach (LOCATIONS as $id => $l) {
        $locked = $p['level'] < $l[1] && !($id === 'soyalar' && $p['ability_stage'] >= 4);
        $out[] = ['id' => $id, 'name' => $l[0], 'min' => $l[1], 'max' => $l[2], 'tier' => $l[3],
            'monsters' => $l[4], 'boss' => $l[5], 'locked' => $locked, 'img' => img_url('loc', $id, 0)];
    }
    return $out;
}

function hunt_start(array $p, string $locId, bool $boss): array
{
    if (!isset(LOCATIONS[$locId])) throw new GameError('Joy topilmadi.');
    if ($b = battle_get((int)$p['id'])) return $b;
    if (world_get((int)$p['id'])) throw new GameError('Avval sarguzashtdan chiqing.');
    if ($boss) mode_check($p, 'boss');
    $loc = LOCATIONS[$locId];
    if ($p['level'] < $loc[1] && !($locId === 'soyalar' && $p['ability_stage'] >= 4)) throw new GameError("Bu joyga {$loc[1]}-darajadan kirish mumkin.");
    $cost = $boss ? 5 : 1;
    if ($p['energy'] < $cost) throw new GameError("Energiya yetarli emas ({$cost} ⚡ kerak).");
    $me = fighter_from_player($p);
    if ($me['hp'] < $me['hp_max'] * 0.1) throw new GameError('Jonning juda kam. Dam ol yoki ichimlik ich 🧪');
    $was = (int)$p['energy'] >= energy_max($p);
    q('UPDATE players SET energy=energy-?' . ($was ? ', energy_at=?' : '') . ' WHERE id=?',
        $was ? [$cost, time(), $p['id']] : [$cost, $p['id']]);
    // Real vaqt jangi: oddiy ovda 1–3 maxluq, bossda boss + 2 yordamchi
    $mons = [];
    if ($boss) {
        $mons[] = monster_make($locId, (int)$p['level'], true) + ['rw' => 1.0];
        for ($i = 0; $i < 2; $i++) $mons[] = monster_scale(monster_make($locId, (int)$p['level'], false), 0.5);
    } else {
        $n = (int)weighted_pick([1 => 45, 2 => 35, 3 => 20]);
        for ($i = 0; $i < $n; $i++) $mons[] = monster_scale(monster_make($locId, (int)$p['level'], false), $n > 1 ? 0.65 : 1.0);
    }
    $mon = $mons[0];
    $b = ['loc' => $locId, 'me' => $me, 'mon' => $mon, 'mons' => $mons, 'round' => 0, 'log' => ["👁 {$mon['name']} (Lv {$mon['lvl']}) paydo bo'ldi!"],
        'night' => is_night(), 'over' => false, 'started' => microtime(true), 'boss' => $boss, 'mode' => 'rt',
        'bg' => img_url('loc', $locId, 0), 'loc_name' => $loc[0]];
    battle_save((int)$p['id'], $b);
    return $b;
}

function monster_scale(array $m, float $k): array
{
    $m['hp'] = $m['hp_max'] = max(10, (int)round($m['hp_max'] * $k));
    $m['rw'] = $k;
    return $m;
}

/**
 * ⚔️ Real vaqt jangini yakunlash. Jang brauzerda o'ynaladi, server natijani tekshiradi:
 *  - g'alaba juda tez bo'lsa (imkonsiz DPS) — rad etiladi
 *  - ichimliklar soni bazadagidan oshmaydi
 *  - mukofotlar faqat serverda hisoblanadi
 */
function battle_finish(array $p, string $result, int $hpLeft, int $potionsUsed): array
{
    $pid = (int)$p['id'];
    $b = battle_get($pid);
    if (!$b) throw new GameError('Faol jang yo\'q.');
    $mons = $b['mons'] ?? [$b['mon']];
    $me = $b['me'];
    $potionsUsed = max(0, min((int)$p['potions'], $potionsUsed));
    if ($potionsUsed) q('UPDATE players SET potions=potions-? WHERE id=?', [$potionsUsed, $pid]);
    $hpLeft = max(0, min($me['hp_max'], $hpLeft));

    if ($result === 'win') {
        $elapsed = microtime(true) - (float)($b['started'] ?? 0);
        if ($elapsed < battle_min_time($me, $mons, (bool)$b['night'])) throw new GameError('Jang natijasi tasdiqlanmadi. Qaytadan urinib ko\'ring.');
        $b['me']['hp'] = max(1, $hpLeft);
        return array_merge(battle_win(player_get($pid), $b), ['over' => true, 'result' => 'win']);
    }
    q('DELETE FROM battles WHERE player_id=?', [$pid]);
    if ($result === 'flee') {
        q('UPDATE players SET hp=?, hp_at=? WHERE id=?', [max(1, $hpLeft), time(), $pid]);
        return ['over' => true, 'result' => 'fled'];
    }
    $lost = (int)floor($p['gold'] * 0.1);
    q('UPDATE players SET hp=?, hp_at=?, gold=gold-? WHERE id=?', [(int)($me['hp_max'] * 0.3), time(), $lost, $pid]);
    return ['over' => true, 'result' => 'lose', 'gold_lost' => $lost];
}

/** Eng kuchli o'yinchi ham bundan tezroq yuta olmaydi (zaxira bilan) */
function battle_min_time(array $me, array $mons, bool $night): float
{
    $fx = $me['fx'];
    $atk = $me['atk'] * (1 + (($fx['dmg'] ?? 0) + ($night ? ($fx['night'] ?? 0) + 10 : 0)) / 100);
    $t = 0;
    foreach ($mons as $m) {
        $perHit = $atk * (100 / (100 + $m['def'] * 0.7)) * 1.1;
        $dps = $perHit * 4 * (1.5 + ($fx['critx'] ?? 0) / 100) * (1 + ($fx['extra'] ?? 0) / 100) + $me['atk'] * ($fx['burn'] ?? 0) / 100 * 3;
        $dps += $perHit * ($me['skill']['mult'] ?? 2) * 1.5; // skill zarbasi
        $t += $m['hp_max'] / max(1, $dps);
    }
    return max(3.0, $t * 0.8);
}

function battle_act(array $p, string $action): array
{
    $pid = (int)$p['id'];
    $b = battle_get($pid);
    if (!$b) throw new GameError('Faol jang yo\'q.');
    $me = &$b['me'];
    $mon = &$b['mon'];
    $log = [];
    $night = $b['night'];
    $b['round']++;

    if ($action === 'flee') {
        $ok = !$mon['boss'] && chance(55 + ($me['spd'] - $mon['spd']) / 2);
        if ($ok) {
            q('DELETE FROM battles WHERE player_id=?', [$pid]);
            q('UPDATE players SET hp=?, hp_at=? WHERE id=?', [max(1, $me['hp']), time(), $pid]);
            return ['over' => true, 'result' => 'fled', 'log' => ["🏃 Qochib qutuldingiz!"], 'me' => $me, 'mon' => $mon];
        }
        $log[] = $mon['boss'] ? "🚫 Bossdan qochib bo'lmaydi!" : "🚫 Qochib bo'lmadi!";
        do_attack($mon, $me, $log, false, false);
    } else {
        if ($action === 'potion') {
            if ($p['potions'] < 1) throw new GameError('Ichimlik qolmadi. Do\'kondan sotib oling.');
            q('UPDATE players SET potions=potions-1 WHERE id=?', [$pid]);
            $h = (int)round($me['hp_max'] * 0.4);
            $me['hp'] = min($me['hp_max'], $me['hp'] + $h);
            $log[] = "🧪 Ichimlik: +$h jon";
            do_attack($mon, $me, $log, false, false);
        } else {
            $skill = $action === 'skill';
            if ($skill && $me['mana'] < $me['skill']['mana']) throw new GameError('Mana yetarli emas.');
            $meFirst = $me['spd'] >= $mon['spd'];
            if ($meFirst) {
                do_attack($me, $mon, $log, $skill, $night);
                if ($mon['hp'] > 0) do_attack($mon, $me, $log, false, false);
            } else {
                do_attack($mon, $me, $log, false, false);
                if ($me['hp'] <= 0) try_revive($me, $log);
                if ($me['hp'] > 0) do_attack($me, $mon, $log, $skill, $night);
            }
        }
        tick($me, $mon, $log);
    }
    if ($me['hp'] <= 0) try_revive($me, $log);

    $b['log'] = array_slice(array_merge($b['log'], $log), -30);
    $res = ['over' => false, 'log' => $log, 'me' => $me, 'mon' => $mon];

    if ($mon['hp'] <= 0) {
        $res = array_merge($res, battle_win($p, $b), ['over' => true, 'result' => 'win']);
    } elseif ($me['hp'] <= 0) {
        $lost = (int)floor($p['gold'] * 0.1);
        q('DELETE FROM battles WHERE player_id=?', [$pid]);
        q('UPDATE players SET hp=?, hp_at=?, gold=gold-? WHERE id=?', [(int)($me['hp_max'] * 0.3), time(), $lost, $pid]);
        $res = array_merge($res, ['over' => true, 'result' => 'lose', 'gold_lost' => $lost]);
    } else {
        battle_save($pid, $b);
        q('UPDATE players SET hp=? WHERE id=?', [$me['hp'], $pid]);
    }
    return $res;
}

function battle_win(array $p, array $b): array
{
    $pid = (int)$p['id'];
    $mons = $b['mons'] ?? [$b['mon']];
    $fx = $b['me']['fx'];
    $xp = $gold = $gems = $potion = 0;
    $isBoss = false;
    foreach ($mons as $mon) {
        $L = $mon['lvl'];
        $k = $mon['boss'] ? 1 : ($mon['rw'] ?? 1) * 1.1;
        $isBoss = $isBoss || $mon['boss'];
        $xp += (int)round((15 + $L * 6) * ($mon['boss'] ? 5 : $k) * (1 + ($fx['xp'] ?? 0) / 100));
        $gold += (int)round((10 + $L * 4) * ($mon['boss'] ? 6 : $k) * (0.8 + rnd() * 0.4) * (1 + ($fx['gold'] ?? 0) / 100));
        if ($mon['boss'] && chance(40)) $gems += mt_rand(1, 3) + intdiv($L, 15);
        if (chance($mon['boss'] ? 60 : 6)) $potion++;
    }
    q('DELETE FROM battles WHERE player_id=?', [$pid]);
    q('UPDATE players SET hp=?, hp_at=?, gold=gold+?, gems=gems+?, potions=potions+?, kills=kills+?, boss_kills=boss_kills+?, night_kills=night_kills+? WHERE id=?',
        [max(1, $b['me']['hp']), time(), $gold, $gems, $potion, count($mons), $isBoss ? 1 : 0, $b['night'] ? count($mons) : 0, $pid]);
    $lv = player_add_xp($pid, $xp);
    quest_add($pid, 'kill', count($mons));
    quest_add($pid, 'boss', $isBoss ? 1 : 0);
    quest_add($pid, 'gold', $gold);
    // Materiallar har bir maxluqdan; NFT faqat bossdan va juda kam
    $drops = [];
    $luck = player_stats(player_get($pid))['luck'];
    $ml = [];
    foreach ($mons as $mon) $ml = array_merge($ml, mats_from_monster($b['loc'], $mon, $luck));
    if (chance(40)) $ml[] = ['ov_nishoni', 1];
    $mats = mats_add($pid, $ml);
    foreach ($mons as $mon) {
        if (!$mon['boss'] || !chance(7 + $luck / 20)) continue;
        $w = [45, 33, 16, 5, 0.9, 0.1];
        $w[3] *= 1 + $luck / 100; $w[4] *= 1 + $luck / 80; $w[5] *= 1 + $luck / 60;
        $d = nft_public(nft_mint($pid, item_roll_tpl(LOCATIONS[$b['loc']][3]), weighted_pick($w), $mon['boss'] ? 'boss' : 'drop'));
        if ($d['rarity'] >= 4) announce_rare(player_get($pid), $d);
        $drops[] = $d;
    }
    $unlock = ability_check_unlock($pid);
    return ['xp' => $xp, 'gold' => $gold, 'gems' => $gems, 'potion' => $potion, 'drop' => $drops[0] ?? null, 'drops' => $drops, 'mats' => $mats,
        'kills' => count($mons), 'levelup' => $lv['levels'] ? $lv['level'] : 0, 'unlock' => $unlock];
}

function item_roll_tpl(int $tier): string
{
    $w = [];
    foreach (ITEMS as $id => $t) {
        if ($t[2] <= $tier) $w[$id] = $t[2] === $tier ? 3 : 1;
    }
    return weighted_pick($w);
}

function announce_rare(array $p, array $nft): void
{
    $ch = (int)cfg('payment.log_chat_id', 0);
    if ($ch) tg_send($ch, "🌟 <b>" . htmlspecialchars($p['name']) . "</b> " . RARITIES[$nft['rarity']]['emoji'] . " <b>{$nft['rarity_name']}</b> NFT topdi: {$nft['name']} #{$nft['serial']} ({$nft['token']})");
}

// ===================== 🤺 ARENA (PvP) =====================

function arena_fight(array $p): array
{
    $pid = (int)$p['id'];
    mode_check($p, 'arena');
    if ($p['energy'] < 2) throw new GameError('Arena uchun 2 ⚡ energiya kerak.');
    if (battle_get($pid)) throw new GameError('Avval joriy jangni tugating.');
    $opp = row('SELECT * FROM players WHERE id<>? AND ability_id IS NOT NULL AND ABS(rating-?)<250 ORDER BY RANDOM() LIMIT 1', [$pid, $p['rating']])
        ?: row('SELECT * FROM players WHERE id<>? AND ability_id IS NOT NULL ORDER BY ABS(rating-?) LIMIT 1', [$pid, $p['rating']]);
    $me = fighter_from_player($p);
    $me['hp'] = $me['hp_max'];
    if ($opp) {
        $en = fighter_from_player($opp);
        $en['hp'] = $en['hp_max'];
    } else {
        $en = $me;
        $en['name'] = 'Ruh jangchi';
        foreach (['atk', 'def', 'hp_max', 'hp'] as $k) $en[$k] = (int)($en[$k] * 0.9);
    }
    $log = ["🤺 {$me['name']} ⚔️ {$en['name']}"];
    for ($r = 1; $r <= 25 && $me['hp'] > 0 && $en['hp'] > 0; $r++) {
        $order = $me['spd'] >= $en['spd'] ? [['me', 'en'], ['en', 'me']] : [['en', 'me'], ['me', 'en']];
        foreach ($order as [$a, $d]) {
            if ($me['hp'] <= 0 || $en['hp'] <= 0) break;
            $A = &${$a}; $D = &${$d};
            do_attack($A, $D, $log, $A['mana'] >= $A['skill']['mana'], false);
            try_revive($D, $log);
            unset($A, $D);
        }
        tick($me, $en, $log);
        tick($en, $me, $log);
        try_revive($me, $log);
        try_revive($en, $log);
    }
    $win = $me['hp'] / $me['hp_max'] >= $en['hp'] / $en['hp_max'];
    $exp = 1 / (1 + pow(10, ((($opp['rating'] ?? $p['rating'])) - $p['rating']) / 400));
    $delta = (int)round(32 * (($win ? 1 : 0) - $exp));
    $gold = $win ? 60 + $p['level'] * 6 : 15;
    $was = (int)$p['energy'] >= energy_max($p);
    q('UPDATE players SET energy=energy-2, rating=MAX(0,rating+?), gold=gold+?, pvp_wins=pvp_wins+?, pvp_losses=pvp_losses+?' . ($was ? ', energy_at=' . time() : '') . ' WHERE id=?',
        [$delta, $gold, $win ? 1 : 0, $win ? 0 : 1, $pid]);
    if ($opp) q('UPDATE players SET rating=MAX(0,rating-?) WHERE id=?', [(int)round($delta / 2), $opp['id']]);
    player_add_xp($pid, $win ? 20 + $p['level'] * 3 : 5);
    if ($win) quest_add($pid, 'arena', 1);
    quest_add($pid, 'gold', $gold);
    $unlock = ability_check_unlock($pid);
    $mats = $win ? mats_add($pid, array_merge([['arena_medal', 1]], chance(30) ? [['chang0', 1]] : [])) : [];
    return ['win' => $win, 'mats' => $mats, 'delta' => $delta, 'gold' => $gold, 'log' => array_slice($log, -40),
        'opp' => ['name' => $en['name'], 'level' => (int)($opp['level'] ?? $p['level']), 'avatar' => img_url('hero', $opp['element'] ?? 'soya', 0)],
        'me_hp' => max(0, $me['hp']), 'me_max' => $me['hp_max'], 'en_hp' => max(0, $en['hp']), 'en_max' => $en['hp_max'], 'unlock' => $unlock];
}

function leaderboard(string $type): array
{
    $order = $type === 'rating' ? 'rating DESC' : ($type === 'gold' ? 'gold DESC' : 'level DESC, xp DESC');
    $r = rows("SELECT id,name,level,rating,gold,element,ability_stage FROM players WHERE ability_id IS NOT NULL ORDER BY $order LIMIT 50");
    foreach ($r as &$x) $x['avatar'] = img_url('hero', $x['element'], 0);
    return $r;
}
