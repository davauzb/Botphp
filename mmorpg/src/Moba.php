<?php
// 🏰 Soyalar Jangi — 5v5 MOBA rejimi (botlar bilan). Jang brauzerda, natija va mukofot serverda.

const MOBA_COST = 3;
const MOBA_BOT_NAMES = ['Qora Shamol', 'Zulmat', 'Olovqalb', 'Muzbek', 'Ruhshona', "Bo'ron", 'Kumush Tig\'', 'Qonli Oy', 'Yulduz', 'Temir Panja',
    'Sokin Soya', 'Alanga', 'Shiddat', 'Qahraton', 'Ilon Ko\'z', 'Tunqora', 'Kamalak', 'Momaqaldiroq', 'Sirli Yo\'lchi', 'Oq Bo\'ri'];

function moba_start(array $p): array
{
    $pid = (int)$p['id'];
    if (battle_get($pid) || world_get($pid)) throw new GameError('Avval joriy jangni tugating.');
    mode_check($p, 'moba');
    if ($p['energy'] < MOBA_COST) throw new GameError('5v5 jang uchun ' . MOBA_COST . ' ⚡ kerak.');
    $was = (int)$p['energy'] >= energy_max($p);
    q('UPDATE players SET energy=energy-?' . ($was ? ', energy_at=' . time() : '') . ' WHERE id=?', [MOBA_COST, $pid]);
    // Botlar: haqiqiy o'yinchilar nomi va stixiyasi (bo'lsa), aks holda tayyor nomlar
    $real = rows('SELECT name, element, level FROM players WHERE id<>? AND ability_id IS NOT NULL ORDER BY RANDOM() LIMIT 9', [$pid]);
    $names = MOBA_BOT_NAMES;
    shuffle($names);
    $els = ['olov', 'suv', 'shamol', 'soya'];
    $roster = [];
    for ($i = 0; $i < 9; $i++) {
        $r = $real[$i] ?? null;
        $lv = max(1, (int)$p['level'] + mt_rand(-2, 2));
        $roster[] = ['name' => $r ? $r['name'] : $names[$i], 'element' => $r['element'] ?? $els[mt_rand(0, 3)], 'level' => $r ? max(1, min((int)$r['level'], $lv + 3)) : $lv];
    }
    $me = fighter_from_player($p);
    $seed = mt_rand(1, 999999);
    q('INSERT OR REPLACE INTO moba_matches(player_id,started,seed,roster) VALUES(?,?,?,?)', [$pid, microtime(true), $seed, json_encode($roster, JSON_UNESCAPED_UNICODE)]);
    return ['me' => $me + ['level' => (int)$p['level'], 'element' => $p['element']], 'allies' => array_slice($roster, 0, 4), 'enemies' => array_slice($roster, 4, 5),
        'seed' => $seed, 'bg' => img_url('loc', 'orman', 0), 'night' => is_night(),
        'sprites' => ["Bo'ri" => img_url('mon', "Bo'ri", 0), 'Lava golem' => img_url('mon', 'Lava golem', 0), 'Muz troll' => img_url('mon', 'Muz troll', 0),
            'Yeti' => img_url('mon', 'Yeti', 0), 'Muz giganti' => img_url('mon', 'Muz giganti', 3), 'Qadimiy ajdar' => img_url('mon', 'Qadimiy ajdar', 3)]];
}

function moba_finish(array $p, bool $win, int $k, int $d, int $a, bool $mvp): array
{
    $pid = (int)$p['id'];
    $m = row('SELECT * FROM moba_matches WHERE player_id=?', [$pid]);
    if (!$m) throw new GameError('Jang topilmadi.');
    q('DELETE FROM moba_matches WHERE player_id=?', [$pid]);
    $dur = microtime(true) - (float)$m['started'];
    // G'alaba uchun kamida 2.5 daqiqa, natijalar mantiqiy chegarada
    if ($win && $dur < 150) $win = false;
    $k = max(0, min($k, (int)($dur / 8)));
    $a = max(0, min($a, (int)($dur / 6)));
    $d = max(0, min($d, 60));
    $L = (int)$p['level'];
    $mult = $win ? 1.0 : 0.35;
    $gold = (int)((250 + $L * 25 + $k * 40 + $a * 15) * $mult);
    $xp = (int)((140 + $L * 18 + $k * 20) * $mult);
    $gems = $win ? 4 + ($mvp ? 4 : 0) + min(6, $k) : 0;
    q('UPDATE players SET gold=gold+?, gems=gems+?, moba_played=moba_played+1, moba_wins=moba_wins+?, moba_kills=moba_kills+?, rating=MAX(0, rating+?) WHERE id=?',
        [$gold, $gems, $win ? 1 : 0, $k, $win ? 18 : -10, $pid]);
    $lv = player_add_xp($pid, $xp);
    quest_add($pid, 'gold', $gold);
    if ($win) quest_add($pid, 'arena', 1);
    quest_add($pid, 'kill', $k);
    $drop = null;
    if ($win && chance($mvp ? 12 : 6)) {
        $drop = nft_public(nft_mint($pid, item_roll_tpl(max(1, min(5, (int)ceil($L / 10)))), weighted_pick([45, 35, 16, 3.5, 0.45, 0.05]), 'moba'));
    }
    return ['win' => $win, 'gold' => $gold, 'xp' => $xp, 'gems' => $gems, 'drop' => $drop, 'levelup' => $lv['levels'] ? $lv['level'] : 0,
        'duration' => (int)$dur, 'unlock' => ability_check_unlock($pid)];
}
