<?php
// 🗺 Ochiq dunyo: xaritada erkin yurish, aylanib yurgan maxluqlar, boshqa o'yinchilarni ko'rish.
// Jang brauzerda real vaqtda bo'ladi; server har bir o'ldirishni tekshiradi va mukofotni o'zi beradi.

const WORLD_W = 1800;
const WORLD_H = 1800;
const WORLD_ENTER_COST = 2;
const WORLD_WAVE_COST = 1;

function world_get(int $pid): ?array
{
    $s = val('SELECT state FROM world_sessions WHERE player_id=?', [$pid]);
    return $s ? json_decode($s, true) : null;
}

function world_save(int $pid, array $w): void
{
    q('INSERT INTO world_sessions(player_id,loc,state,started,updated_at) VALUES(?,?,?,?,?)
       ON CONFLICT(player_id) DO UPDATE SET loc=excluded.loc, state=excluded.state, updated_at=excluded.updated_at',
        [$pid, $w['loc'], json_encode($w, JSON_UNESCAPED_UNICODE), $w['started'], time()]);
}

function world_spawn(string $loc, int $level, int $wave): array
{
    $n = 7 + min(5, $wave);
    $mons = [];
    for ($i = 0; $i < $n; $i++) {
        $elite = chance(12 + $wave * 2);
        $m = monster_make($loc, $level + ($elite ? 2 : 0), false);
        if ($elite) {
            $m['hp'] = $m['hp_max'] = (int)($m['hp_max'] * 2.2);
            $m['atk'] = (int)($m['atk'] * 1.25);
            $m['elite'] = true;
            $m['rw'] = 2.5;
        } else {
            $m['elite'] = false;
            $m['rw'] = 1.0;
        }
        // markazdan uzoqroqda paydo bo'ladi
        do {
            $x = mt_rand(120, WORLD_W - 120);
            $y = mt_rand(120, WORLD_H - 120);
        } while (hypot($x - WORLD_W / 2, $y - WORLD_H / 2) < 380);
        $m['id'] = 'w' . $wave . '_' . $i;
        $m['x'] = $x;
        $m['y'] = $y;
        $m['dead'] = false;
        $mons[] = $m;
    }
    // 👑 Har 3-to'lqinda — boss
    if ($wave % 3 === 0) {
        $b = monster_make($loc, $level + 1, true);
        $b['hp'] = $b['hp_max'] = (int)($b['hp_max'] * (1.6 + $wave * 0.1));
        $b['elite'] = true; $b['rw'] = 6.0; $b['id'] = 'b' . $wave;
        $b['x'] = WORLD_W / 2 + mt_rand(-200, 200); $b['y'] = mt_rand(150, 300); $b['dead'] = false;
        $mons[] = $b;
    }
    return $mons;
}

function world_public(array $w): array
{
    return [
        'loc' => $w['loc'], 'loc_name' => LOCATIONS[$w['loc']][0], 'wave' => $w['wave'], 'me' => $w['me'],
        'mons' => array_values(array_filter($w['mons'], fn($m) => !$m['dead'])), 'kills' => $w['kills'],
        'size' => [WORLD_W, WORLD_H], 'seed' => $w['seed'], 'night' => $w['night'], 'bg' => img_url('loc', $w['loc'], 0),
        'potions' => $w['potions'] ?? 0,
    ];
}

function world_enter(array $p, string $loc): array
{
    $pid = (int)$p['id'];
    if ($w = world_get($pid)) return world_public($w);
    if (!isset(LOCATIONS[$loc])) throw new GameError('Joy topilmadi.');
    mode_check($p, 'world');
    $L = LOCATIONS[$loc];
    if ($p['level'] < $L[1] && !($loc === 'soyalar' && $p['ability_stage'] >= 4)) throw new GameError("Bu joyga {$L[1]}-darajadan kirish mumkin.");
    if (battle_get($pid)) throw new GameError('Avval joriy jangni tugating.');
    if ($p['energy'] < WORLD_ENTER_COST) throw new GameError('Sarguzasht uchun ' . WORLD_ENTER_COST . ' ⚡ kerak.');
    $me = fighter_from_player($p);
    if ($me['hp'] < $me['hp_max'] * 0.1) throw new GameError('Jonning juda kam. Dam ol yoki ichimlik ich 🧪');
    $was = (int)$p['energy'] >= energy_max($p);
    q('UPDATE players SET energy=energy-?' . ($was ? ', energy_at=' . time() : '') . ' WHERE id=?', [WORLD_ENTER_COST, $pid]);
    $w = ['loc' => $loc, 'wave' => 1, 'me' => $me, 'mons' => world_spawn($loc, (int)$p['level'], 1), 'kills' => 0,
        'started' => microtime(true), 'min_sum' => 0.0, 'seed' => mt_rand(1, 999999), 'night' => is_night(), 'potions' => (int)$p['potions']];
    world_save($pid, $w);
    return world_public($w);
}

/** Bitta maxluqni o'ldirish: vaqt tekshiruvi + mukofot */
function world_kill(array $p, string $mid, int $hp): array
{
    $pid = (int)$p['id'];
    $w = world_get($pid);
    if (!$w) throw new GameError('Sarguzasht tugagan.');
    $idx = null;
    foreach ($w['mons'] as $i => $m) if ($m['id'] === $mid) $idx = $i;
    if ($idx === null || $w['mons'][$idx]['dead']) throw new GameError('Maxluq topilmadi.');
    $mon = $w['mons'][$idx];
    $need = $w['min_sum'] + battle_min_time($w['me'], [$mon], (bool)$w['night']) * 0.5;
    if (microtime(true) - $w['started'] < $need) throw new GameError('Natija tasdiqlanmadi.');
    $w['min_sum'] = $need;
    $w['mons'][$idx]['dead'] = true;
    $w['kills']++;
    $w['me']['hp'] = max(1, min($w['me']['hp_max'], $hp));
    world_save($pid, $w);
    q('UPDATE players SET hp=? WHERE id=?', [$w['me']['hp'], $pid]);
    $r = world_reward($pid, [$mon], $w['me']['fx'], $w['loc'], (bool)$w['night']);
    $r['left'] = count(array_filter($w['mons'], fn($m) => !$m['dead']));
    if ($r['left'] === 0) { quest_add($pid, 'wave', 1); $r['mats'] = array_merge($r['mats'] ?? [], mats_add($pid, [['xarita_parcha', 1]])); }
    return $r;
}

/** Mukofot (bir yoki bir nechta maxluq uchun) — o'yinchini yangilaydi */
function world_reward(int $pid, array $mons, array $fx, string $loc, bool $night): array
{
    $xp = $gold = $gems = $potion = 0;
    foreach ($mons as $mon) {
        $L = $mon['lvl'];
        $k = $mon['rw'] ?? 1;
        $xp += (int)round((15 + $L * 6) * $k * (1 + ($fx['xp'] ?? 0) / 100));
        $gold += (int)round((10 + $L * 4) * $k * (0.8 + rnd() * 0.4) * (1 + ($fx['gold'] ?? 0) / 100));
        if (!empty($mon['boss'])) { $gems += mt_rand(2, 4) + intdiv($L, 15); $potion++; }
        elseif (!empty($mon['elite']) && chance(25)) $gems += mt_rand(1, 2);
        if (chance(!empty($mon['elite']) ? 25 : 5)) $potion++;
    }
    $bosses = count(array_filter($mons, fn($m) => !empty($m['boss'])));
    q('UPDATE players SET gold=gold+?, gems=gems+?, potions=potions+?, kills=kills+?, night_kills=night_kills+?, boss_kills=boss_kills+? WHERE id=?',
        [$gold, $gems, $potion, count($mons), $night ? count($mons) : 0, $bosses, $pid]);
    $lv = player_add_xp($pid, $xp);
    quest_add($pid, 'kill', count($mons));
    quest_add($pid, 'elite', count(array_filter($mons, fn($m) => !empty($m['elite']) && empty($m['boss']))));
    quest_add($pid, 'boss', $bosses);
    quest_add($pid, 'gold', $gold);
    $drops = [];
    $luck = player_stats(player_get($pid))['luck'];
    $ml = [];
    foreach ($mons as $mon) $ml = array_merge($ml, mats_from_monster($loc, $mon, $luck));
    $mats = mats_add($pid, $ml);
    foreach ($mons as $mon) {
        $isBoss = !empty($mon['boss']);
        if (!$isBoss || !chance(9 + $luck / 20)) continue;
        $wts = [35, 35, 22, 6.5, 1.3, 0.2];
        $wts[3] *= 1 + $luck / 100; $wts[4] *= 1 + $luck / 80; $wts[5] *= 1 + $luck / 60;
        $d = nft_public(nft_mint($pid, item_roll_tpl(LOCATIONS[$loc][3]), weighted_pick($wts), 'world'));
        if ($d['rarity'] >= 4) announce_rare(player_get($pid), $d);
        $drops[] = $d;
    }
    return ['xp' => $xp, 'gold' => $gold, 'gems' => $gems, 'potion' => $potion, 'drops' => $drops, 'mats' => $mats,
        'levelup' => $lv['levels'] ? $lv['level'] : 0, 'unlock' => ability_check_unlock($pid)];
}

function world_potion(array $p): array
{
    $pid = (int)$p['id'];
    if (!world_get($pid)) throw new GameError('Sarguzasht tugagan.');
    if ($p['potions'] < 1) throw new GameError('Ichimlik qolmadi.');
    q('UPDATE players SET potions=potions-1 WHERE id=?', [$pid]);
    return ['potions' => (int)$p['potions'] - 1];
}

function world_wave(array $p): array
{
    $pid = (int)$p['id'];
    $w = world_get($pid);
    if (!$w) throw new GameError('Sarguzasht tugagan.');
    if (array_filter($w['mons'], fn($m) => !$m['dead'])) throw new GameError('Avval barcha maxluqlarni yenging.');
    if ($p['energy'] < WORLD_WAVE_COST) throw new GameError('Yangi to\'lqin uchun ' . WORLD_WAVE_COST . ' ⚡ kerak.');
    q('UPDATE players SET energy=energy-? WHERE id=?', [WORLD_WAVE_COST, $pid]);
    $w['wave']++;
    $w['mons'] = world_spawn($w['loc'], (int)$p['level'], $w['wave']);
    $w['me'] = array_merge(fighter_from_player(player_get($pid)), ['hp' => $w['me']['hp']]);
    world_save($pid, $w);
    return world_public($w);
}

function world_leave(array $p, string $result, int $hp): array
{
    $pid = (int)$p['id'];
    $w = world_get($pid);
    q('DELETE FROM world_sessions WHERE player_id=?', [$pid]);
    q('DELETE FROM world_pos WHERE player_id=?', [$pid]);
    if (!$w) return ['result' => 'left'];
    if ($result === 'dead') {
        $lost = (int)floor($p['gold'] * 0.1);
        q('UPDATE players SET hp=?, hp_at=?, gold=gold-? WHERE id=?', [(int)($w['me']['hp_max'] * 0.3), time(), $lost, $pid]);
        return ['result' => 'dead', 'gold_lost' => $lost, 'kills' => $w['kills']];
    }
    q('UPDATE players SET hp=?, hp_at=? WHERE id=?', [max(1, min($w['me']['hp_max'], $hp)), time(), $pid]);
    return ['result' => 'left', 'kills' => $w['kills']];
}

/** Joylashuvni yuborish va shu joydagi boshqa o'yinchilarni olish */
function world_sync(array $p, array $d): array
{
    $pid = (int)$p['id'];
    $w = world_get($pid);
    if (!$w) return ['players' => [], 'ended' => true];
    $emote = isset($d['emote']) ? mb_substr((string)$d['emote'], 0, 8) : null;
    q('INSERT INTO world_pos(player_id,loc,x,y,dir,hp,hp_max,emote,at) VALUES(?,?,?,?,?,?,?,?,?)
       ON CONFLICT(player_id) DO UPDATE SET loc=excluded.loc,x=excluded.x,y=excluded.y,dir=excluded.dir,hp=excluded.hp,hp_max=excluded.hp_max,
       emote=COALESCE(excluded.emote, CASE WHEN world_pos.at > ? THEN world_pos.emote END),at=excluded.at',
        [$pid, $w['loc'], max(0, min(WORLD_W, (float)$d['x'])), max(0, min(WORLD_H, (float)$d['y'])), (int)($d['dir'] ?? 1),
            (int)($d['hp'] ?? 0), (int)$w['me']['hp_max'], $emote, time(), time() - 4]);
    $rows = rows('SELECT w.player_id id, w.x, w.y, w.dir, w.hp, w.hp_max, w.emote, w.at, p.name, p.level, p.element
        FROM world_pos w JOIN players p ON p.id=w.player_id WHERE w.loc=? AND w.player_id<>? AND w.at>? LIMIT 30', [$w['loc'], $pid, time() - 10]);
    foreach ($rows as &$r) { $r['x'] = (float)$r['x']; $r['y'] = (float)$r['y']; $r['id'] = (int)$r['id']; }
    return ['players' => $rows, 'online' => (int)val('SELECT COUNT(*) FROM world_pos WHERE at>?', [time() - 10])];
}
