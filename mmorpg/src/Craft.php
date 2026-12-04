<?php
// ⚒ USTAXONA: materiallar, qayta ishlash, komponentlar va NFT yasash.
// Zanjir: maxluq/boss/rejimlar → xom material → quyma/sharbat/charm/yadro → komponent → NFT.
// NFT endi oddiy maxluqdan tushmaydi: faqat yasaladi, birlashtiriladi yoki juda kam holda bossdan tushadi.

// Har bir joyning o'z materiallari (monster qismlari LOCATIONS dagi maxluqlar tartibida)
const CRAFT_LOC = [
    'orman' => ['metal' => 'Mis', 'el' => 'shamol', 'gem' => 'ametist',
        'ore' => ['mis_ruda', 'Mis ruda', '🪨'], 'plant' => ['shifo_ot', "Shifobaxsh o't", '🌿'],
        'parts' => [['bori_terisi', "Bo'ri terisi", '🐺'], ['goblin_tishi', 'Goblin tishi', '🦷'], ['orgimchak_ipi', "O'rgimchak ipi", '🕸']],
        'relic' => ['jodugar_kozi', "Jodugar ko'zi", '👁'],
        'ingot' => ['mis_quyma', 'Mis quyma', '🟫'], 'extract' => ['ot_sharbati', "O't sharbati", '🧃'],
        'leather' => ['charm', 'Charm', '🟤'], 'core' => ['orman_yuragi', "O'rmon yuragi", '💚']],
    'tog' => ['metal' => 'Temir', 'el' => 'suv', 'gem' => 'sapfir',
        'ore' => ['temir_ruda', 'Temir ruda', '⛰'], 'plant' => ['muz_guli', 'Muz guli', '❄️'],
        'parts' => [['troll_suyagi', 'Troll suyagi', '🦴'], ['yeti_juni', 'Yeti juni', '🧶'], ['qor_panjasi', "Qor bo'risi panjasi", '🐾']],
        'relic' => ['gigant_yuragi', 'Gigant muz yuragi', '💎'],
        'ingot' => ['temir_quyma', 'Temir quyma', '⬜'], 'extract' => ['muz_esensiya', 'Muz esensiyasi', '🧊'],
        'leather' => ['moyna', "Mo'yna", '🧥'], 'core' => ['muz_yadro', 'Muz yadrosi', '🔷']],
    'chol' => ['metal' => 'Oltin', 'el' => 'olov', 'gem' => 'yoqut',
        'ore' => ['oltin_qum', 'Oltin qum', '✨'], 'plant' => ['kaktus', "Cho'l kaktusi", '🌵'],
        'parts' => [['ilon_posti', "Ilon po'sti", '🐍'], ['mumiyo_bint', 'Mumiyo bintii', '🩹'], ['chayon_nayza', 'Chayon nayzasi', '🦂']],
        'relic' => ['qirol_toji', 'Chayon qiroli toji', '👑'],
        'ingot' => ['oltin_quyma', 'Oltin quyma', '🟨'], 'extract' => ['kaktus_moyi', 'Kaktus moyi', '🫙'],
        'leather' => ['ilon_charm', 'Ilon charmi', '🟩'], 'core' => ['qum_yadro', 'Qum yadrosi', '🟠']],
    'botqoq' => ['metal' => 'Qora temir', 'el' => 'soya', 'gem' => 'zumrad',
        'ore' => ['botqoq_temir', 'Botqoq temiri', '🪵'], 'plant' => ['zahar_qoziqorin', "Zahar qo'ziqorini", '🍄'],
        'parts' => [['shilimshiq', "Botqoq shilimshig'i", '🟢'], ['chirik_suyak', 'Chirigan suyak', '💀'], ['gidra_tangacha', 'Gidra tangachasi', '🐉']],
        'relic' => ['gidra_qoni', 'Gidra qoni', '🩸'],
        'ingot' => ['qora_quyma', 'Qora temir quyma', '⬛'], 'extract' => ['zahar_ekstrakt', 'Zahar ekstrakti', '☠️'],
        'leather' => ['tangacha_charm', 'Tangachali charm', '🛡'], 'core' => ['botqoq_yadro', 'Botqoq yadrosi', '🟣']],
    'vulqon' => ['metal' => 'Obsidian', 'el' => 'olov', 'gem' => 'olmos',
        'ore' => ['obsidian', 'Obsidian bo\'lagi', '🌋'], 'plant' => ['lava_gul', 'Lava guli', '🌺'],
        'parts' => [['alanga_zarra', 'Alanga uchquni', '🔥'], ['lava_tosh', 'Lava toshi', '🪨'], ['ajdar_tangacha', 'Ajdar tangachasi', '🐲']],
        'relic' => ['ajdar_yuragi', 'Qadimiy ajdar yuragi', '❤️‍🔥'],
        'ingot' => ['obsidian_quyma', 'Obsidian quyma', '🟥'], 'extract' => ['lava_esensiya', 'Lava esensiyasi', '🌡'],
        'leather' => ['ajdar_charm', 'Ajdar charmi', '🧧'], 'core' => ['olov_yadro', 'Olov yadrosi', '☄️']],
    'soyalar' => ['metal' => "Soya po'lati", 'el' => 'soya', 'gem' => 'qora_olmos',
        'ore' => ['soya_kristal', 'Soya kristali', '🔮'], 'plant' => ['qora_lotus', 'Qora lotus', '🪷'],
        'parts' => [['soya_zirh', "Soya ritsari zirhi", '🗡'], ['qorachiq', "Bo'shliq qorachig'i", '🧿'], ['farishta_pati', 'Farishta pati', '🪶']],
        'relic' => ['hukmdor_toji', 'Hukmdor toji', '🜲'],
        'ingot' => ['soya_quyma', "Soya po'lat quyma", '🌑'], 'extract' => ['bushliq_esensiya', "Bo'shliq esensiyasi", '🌌'],
        'leather' => ['farishta_mato', 'Farishta matosi', '🕊'], 'core' => ['bushliq_yadro', "Bo'shliq yadrosi", '🕳']],
];

const CRAFT_GEMS = [
    'ametist' => ['Ametist', '💜', 'orman'], 'sapfir' => ['Sapfir', '💙', 'tog'], 'yoqut' => ['Yoqut', '❤️', 'chol'],
    'zumrad' => ['Zumrad', '💚', 'botqoq'], 'olmos' => ['Olmos', '🤍', 'vulqon'], 'qora_olmos' => ['Qora olmos', '🖤', 'soyalar'],
];
const CRAFT_TOKENS = [
    'ov_nishoni' => ['Ov nishoni', '🎯', 'Ovda g\'alaba (40%)', 1],
    'xarita_parcha' => ['Xarita parchasi', '🗺', 'Sarguzashtda to\'lqinni tozalash', 1],
    'arena_medal' => ['Arena medali', '🏅', 'Arenada g\'alaba', 2],
    'boss_muhri' => ['Boss muhri', '🔱', 'Har qanday bossni yengish', 3],
    'jang_bayroq' => ["Jang bayrog'i", '🚩', '5v5 jangda g\'alaba', 3],
];
const CRAFT_COMP = [ // komponent turi => [nom, emoji]
    'tig' => ["tig'", '🗡'], 'dasta' => ['dasta', '🪓'], 'plastina' => ['plastina', '🔲'], 'astar' => ['astar', '🧵'],
    'gumbaz' => ['gumbaz', '🪖'], 'taglik' => ['taglik', '🥾'], 'gardish' => ['gardish', '⭕'], 'halqa' => ['halqa', '💍'],
];
const CRAFT_ROMAN = [1 => 'I', 2 => 'II', 3 => 'III', 4 => 'IV', 5 => 'V'];
// Kamyoblik bo'yicha yasash muvaffaqiyati (%). Omad har 10 ga +1%
const CRAFT_CHANCE = [100, 85, 70, 50, 30, 15];
// Birlashtirish: 3 ta bir xil NFT → 1 ta keyingi kamyoblik (faqat Afsonaviygacha)
const FUSE_MAX = 3;
// Har bir buyum uchun qo'shimcha (o'ziga xos) materiallar; 'base' => false bo'lsa slot komponentlari o'rniga faqat shular
const ITEM_RECIPE_EXTRA = [
    'rusty_sword'    => [],
    'hunter_bow'     => ['base' => false, 'dasta1' => 1, 'orgimchak_ipi' => 4, 'yogoch' => 3],
    'frost_blade'    => ['muz_esensiya' => 2, 'kr_suv' => 1],
    'storm_spear'    => ['kr_shamol' => 2, 'chayon_nayza' => 3],
    'blood_axe'      => ['kr_olov' => 1, 'qum_yadro' => 1, 'mumiyo_bint' => 4],
    'shadow_scythe'  => ['kr_soya' => 2, 'gidra_qoni' => 1],
    'dragon_fang'    => ['ajdar_yuragi' => 1, 'ajdar_tangacha' => 5, 'kr_olov' => 2],
    'void_staff'     => ['base' => false, 'dasta5' => 2, 'bushliq_yadro' => 2, 'kr_soya' => 2, 'qora_olmos' => 1],
    'leather_vest'   => ['base' => false, 'astar1' => 2, 'charm' => 2],
    'chain_mail'     => ['temir_quyma' => 2],
    'frost_plate'    => ['muz_yadro' => 2, 'kr_suv' => 1, 'gigant_yuragi' => 1],
    'shadow_cloak'   => ['base' => false, 'astar4' => 3, 'kr_soya' => 2, 'gidra_tangacha' => 4],
    'dragon_scale'   => ['ajdar_tangacha' => 8, 'ajdar_charm' => 2, 'ajdar_yuragi' => 1],
    'iron_cap'       => [],
    'horned_helm'    => ['troll_suyagi' => 4, 'ilon_charm' => 1],
    'crown_of_ash'   => ['lava_tosh' => 5, 'oltin_quyma' => 3, 'olmos' => 1, 'hukmdor_toji' => 1],
    'wanderer_boots' => [],
    'wind_boots'     => ['kr_shamol' => 2, 'yeti_juni' => 3],
    'phantom_steps'  => ['farishta_pati' => 5, 'bushliq_esensiya' => 2],
    'wolf_tooth'     => ['base' => false, 'halqa1' => 1, 'goblin_tishi' => 3, 'bori_terisi' => 1],
    'moon_amulet'    => ['kr_suv' => 1, 'sapfir' => 2, 'gigant_yuragi' => 1],
    'eye_of_abyss'   => ['qorachiq' => 6, 'bushliq_yadro' => 1, 'qora_olmos' => 1],
    'copper_ring'    => [],
    'ruby_ring'      => ['yoqut' => 1],
    'ring_of_fate'   => ['zumrad' => 2, 'arena_medal' => 3, 'jang_bayroq' => 2],
];

function craft_loc_by_tier(int $t): string { return ['orman', 'tog', 'chol', 'botqoq', 'vulqon', 'soyalar'][max(1, min(6, $t)) - 1]; }

/** Barcha materiallar: id => [name, emoji, r (0-5 ramka), cat, src (qayerdan), loc] */
function mats_all(): array
{
    static $M = null;
    if ($M) return $M;
    $M = [];
    $locs = array_keys(CRAFT_LOC);
    foreach ($locs as $i => $lid) {
        $L = CRAFT_LOC[$lid]; $ln = LOCATIONS[$lid][0]; $rb = intdiv($i, 2);
        $mons = LOCATIONS[$lid][4];
        $M[$L['ore'][0]] = [$L['ore'][1], $L['ore'][2], $rb, 'ore', "$ln — barcha maxluqlar", $lid];
        $M[$L['plant'][0]] = [$L['plant'][1], $L['plant'][2], $rb, 'plant', "$ln — barcha maxluqlar", $lid];
        foreach ($L['parts'] as $k => $pp) $M[$pp[0]] = [$pp[1], $pp[2], $rb, 'part', "$ln — {$mons[$k]}", $lid];
        $M[$L['relic'][0]] = [$L['relic'][1], $L['relic'][2], min(5, 2 + $rb + ($i >= 4 ? 1 : 0)), 'relic', "$ln — 👑 " . LOCATIONS[$lid][5] . ' (kam)', $lid];
        foreach (['ingot', 'extract', 'leather', 'core'] as $c) $M[$L[$c][0]] = [$L[$c][1], $L[$c][2], min(5, $rb + 1), $c, '⚒ Qayta ishlash', $lid];
    }
    $M['komir'] = ["Ko'mir", '⚫', 0, 'fuel', 'Barcha joylar', ''];
    $M['yogoch'] = ["Yog'och", '🪵', 0, 'fuel', "O'rmon va tog'lar (boshqa joyda kam)", ''];
    foreach (ELEMENTS as $e => $E) {
        $M["zarra_$e"] = [$E['name'] . ' zarrasi', $E['emoji'], 1, 'shard', 'Maxluqlar (stixiyali joylarda ko\'proq)', ''];
        $M["kr_$e"] = [$E['name'] . ' kristali', $E['emoji'], 2, 'crystal', '⚒ Qayta ishlash', ''];
    }
    foreach (CRAFT_GEMS as $g => $G) {
        $M["xom_$g"] = ['Xom ' . mb_strtolower($G[0]), '🪨', min(5, 1 + intdiv(array_search($g, array_keys(CRAFT_GEMS)), 2)), 'gemraw', LOCATIONS[$G[2]][0] . ' (kam), boss', $G[2]];
        $M[$g] = [$G[0], $G[1], min(5, 2 + intdiv(array_search($g, array_keys(CRAFT_GEMS)), 2)), 'gem', '⚒ Qirqish', $G[2]];
    }
    foreach (RARITIES as $r => $R) {
        $M["chang$r"] = [$R['name'] . ' chang', '✨', $r, 'dust', $r === 0 ? 'NFT eritish, maxluqlar' : 'NFT eritish, bosslar, sandiqlar, birlashtirish', ''];
        if ($r) $M["uchqun$r"] = [$R['name'] . ' uchqun', '🌟', $r, 'spark', '⚒ Qayta ishlash — NFT kamyobligini belgilaydi', ''];
    }
    foreach (CRAFT_TOKENS as $k => $T) $M[$k] = [$T[0], $T[1], $T[3], 'token', $T[2], ''];
    for ($t = 1; $t <= 5; $t++) {
        $M["varaq$t"] = ["Chizma varag'i " . CRAFT_ROMAN[$t], '📜', min(5, $t), 'page', $t === 1 ? 'Maxluqlar, sandiqlar' : 'Elita/bosslar, sandiqlar (' . LOCATIONS[craft_loc_by_tier($t)][0] . ')', craft_loc_by_tier($t)];
        $metal = CRAFT_LOC[craft_loc_by_tier($t)]['metal'];
        foreach (CRAFT_COMP as $c => $C) if (isset(comps_used()["$c$t"])) $M["$c$t"] = ["$metal {$C[0]}", $C[1], $t - 1, 'comp', '⚒ Komponent', ''];
    }
    return $M;
}

/** Qaysi komponentlar haqiqatan buyumlarda ishlatiladi */
function comps_used(): array
{
    static $U = null;
    if ($U) return $U;
    $U = [];
    foreach (ITEMS as $id => $_) foreach (item_recipe($id) as $k => $v) if (preg_match('/^[a-z]+[1-5]$/', $k) && strpos($k, 'varaq') !== 0 && strpos($k, 'chang') !== 0 && strpos($k, 'uchqun') !== 0) $U[$k] = 1;
    return $U;
}

/** Qayta ishlash retseptlari: out => ['in'=>[mid=>qty], 'gold'=>int, 'n'=>chiqish soni, 'grp'=>guruh] */
function refine_recipes(): array
{
    static $R = null;
    if ($R) return $R;
    $R = [];
    $locs = array_keys(CRAFT_LOC);
    foreach ($locs as $i => $lid) {
        $L = CRAFT_LOC[$lid]; $prev = $i ? CRAFT_LOC[$locs[$i - 1]] : null; $g = 20 * ($i + 1) ** 2;
        $R[$L['ingot'][0]] = ['in' => [$L['ore'][0] => 4, 'komir' => 1] + ($prev ? [$prev['ingot'][0] => 1] : []), 'gold' => $g, 'grp' => 'base'];
        $R[$L['extract'][0]] = ['in' => [$L['plant'][0] => 4] + ($prev ? [$prev['extract'][0] => 1] : []), 'gold' => $g, 'grp' => 'base'];
        $R[$L['leather'][0]] = ['in' => [$L['parts'][0][0] => 3, $L['parts'][2][0] => 1], 'gold' => $g, 'grp' => 'base'];
        $R[$L['core'][0]] = ['in' => [$L['parts'][1][0] => 4, $L['extract'][0] => 1, 'zarra_' . $L['el'] => 1], 'gold' => $g * 2, 'grp' => 'base'];
    }
    foreach (ELEMENTS as $e => $E) $R["kr_$e"] = ['in' => ["zarra_$e" => 6, 'komir' => 2], 'gold' => 300, 'grp' => 'magic'];
    $gi = 0;
    foreach (CRAFT_GEMS as $g => $G) $R[$g] = ['in' => ["xom_$g" => 3], 'gold' => 150 * (++$gi) ** 2, 'grp' => 'magic'];
    for ($r = 1; $r <= 5; $r++) $R["chang$r"] = ['in' => ['chang' . ($r - 1) => 5], 'gold' => 100 * $r * $r, 'grp' => 'magic'];
    $R['uchqun1'] = ['in' => ['chang1' => 3, 'ametist' => 1], 'gold' => 500, 'grp' => 'magic'];
    $R['uchqun2'] = ['in' => ['chang2' => 3, 'sapfir' => 1, 'uchqun1' => 1, 'jodugar_kozi' => 1], 'gold' => 1500, 'grp' => 'magic'];
    $R['uchqun3'] = ['in' => ['chang3' => 3, 'yoqut' => 1, 'zumrad' => 1, 'uchqun2' => 2, 'boss_muhri' => 1, 'qirol_toji' => 1], 'gold' => 5000, 'grp' => 'magic'];
    $R['uchqun4'] = ['in' => ['chang4' => 3, 'olmos' => 1, 'uchqun3' => 2, 'ajdar_yuragi' => 1, 'jang_bayroq' => 1], 'gold' => 15000, 'grp' => 'magic'];
    $R['uchqun5'] = ['in' => ['chang5' => 2, 'qora_olmos' => 1, 'uchqun4' => 2, 'hukmdor_toji' => 1, 'gidra_qoni' => 1], 'gold' => 50000, 'grp' => 'magic'];
    // Komponentlar
    for ($t = 1; $t <= 5; $t++) {
        $L = CRAFT_LOC[craft_loc_by_tier($t)];
        $P = $t > 1 ? CRAFT_LOC[craft_loc_by_tier($t - 1)] : null;
        $S = $t === 5 ? CRAFT_LOC['soyalar'] : null;
        $gem = $L['gem'];
        $ing = $L['ingot'][0]; $lea = $L['leather'][0]; $ext = $L['extract'][0]; $core = $L['core'][0];
        $g = 60 * $t * $t;
        $R["tig$t"] = ['in' => [$ing => 3, 'komir' => 2] + ($P ? [$P['ingot'][0] => 1] : []) + ($t >= 3 ? ['ov_nishoni' => $t - 2] : []) + ($S ? [$S['ingot'][0] => 1] : []), 'gold' => $g, 'grp' => 'comp'];
        $R["dasta$t"] = ['in' => ['yogoch' => 2, $lea => 1, $ing => 1] + ($t >= 4 ? ['arena_medal' => 1] : []), 'gold' => $g, 'grp' => 'comp'];
        $R["plastina$t"] = ['in' => [$ing => 3, $lea => 1] + ($t >= 3 ? ['xarita_parcha' => $t - 2] : []) + ($S ? [$S['leather'][0] => 1] : []), 'gold' => $g, 'grp' => 'comp'];
        $R["astar$t"] = ['in' => [$lea => 2, $ext => 1] + ($P ? [$P['leather'][0] => 1] : []), 'gold' => $g, 'grp' => 'comp'];
        $R["gumbaz$t"] = ['in' => [$ing => 2, $core => 1] + ($t >= 4 ? ['arena_medal' => 1] : []) + ($S ? [$S['core'][0] => 1] : []), 'gold' => $g, 'grp' => 'comp'];
        $R["taglik$t"] = ['in' => [$lea => 2, $ing => 1, $ext => 1] + ($t >= 3 ? ['xarita_parcha' => 1] : []), 'gold' => $g, 'grp' => 'comp'];
        $R["gardish$t"] = ['in' => [$ing => 2] + ($P ? [$P['ingot'][0] => 1] : []) + ($t >= 2 ? [$gem => 1] : ["xom_$gem" => 1]), 'gold' => $g, 'grp' => 'comp'];
        $R["halqa$t"] = ['in' => [$ing => 1, $core => 1] + ($t >= 2 ? [$gem => 1] : ['zarra_' . $L['el'] => 1]) + ($S ? ['qorachiq' => 2] : []), 'gold' => $g, 'grp' => 'comp'];
    }
    foreach ($R as $k => $r) if ($r['grp'] === 'comp' && !isset(comps_used()[$k])) unset($R[$k]);
    return $R;
}

/** NFT retsepti (kamyobliksiz): [mid=>qty] */
function item_recipe(string $tpl): array
{
    $it = ITEMS[$tpl];
    $t = (int)$it[2];
    $x = ITEM_RECIPE_EXTRA[$tpl] ?? [];
    $base = $x['base'] ?? true;
    unset($x['base']);
    $slot = [
        'weapon' => ["tig$t" => 1, "dasta$t" => 1], 'armor' => ["plastina$t" => 2, "astar$t" => 1],
        'helmet' => ["gumbaz$t" => 1, "astar$t" => 1], 'boots' => ["taglik$t" => 2],
        'amulet' => ["gardish$t" => 1, "halqa$t" => 1], 'ring' => ["halqa$t" => 2],
    ][$it[0]];
    return ($base ? $slot : []) + $x;
}

function item_craft_gold(string $tpl, int $r): int { $t = ITEMS[$tpl][2]; return (int)(120 * $t * $t * (1 + $r * 0.8)); }
function item_learn_cost(string $tpl): array { $t = ITEMS[$tpl][2]; return $t <= 1 ? [] : ["varaq$t" => $t + 1, 'varaq' . ($t - 1) => 2]; }

/* ---------------- ombor ---------------- */
function mats_get(int $pid): array
{
    $o = [];
    foreach (rows('SELECT mid, qty FROM mats WHERE player_id=? AND qty>0', [$pid]) as $r) $o[$r['mid']] = (int)$r['qty'];
    return $o;
}

/** Material qo'shish. $list = [[mid, qty], ...] yoki [mid=>qty]. Natija: [[mid, qty]] (birlashtirilgan) */
function mats_add(int $pid, array $list): array
{
    $sum = [];
    foreach ($list as $k => $v) {
        [$mid, $n] = is_array($v) ? $v : [$k, $v];
        if ($n > 0 && isset(mats_all()[$mid])) $sum[$mid] = ($sum[$mid] ?? 0) + (int)$n;
    }
    foreach ($sum as $mid => $n)
        q('INSERT INTO mats(player_id, mid, qty) VALUES(?,?,?) ON CONFLICT(player_id, mid) DO UPDATE SET qty=qty+excluded.qty', [$pid, $mid, $n]);
    return mats_pub($sum);
}

function mats_pub(array $sum): array
{
    $o = [];
    $M = mats_all();
    foreach ($sum as $mid => $n) $o[] = ['id' => $mid, 'n' => $n, 'name' => $M[$mid][0], 'e' => $M[$mid][1], 'r' => $M[$mid][2]];
    usort($o, fn($a, $b) => $b['r'] <=> $a['r']);
    return $o;
}

/** Sarflash (tranzaksiya ichida chaqiring) */
function mats_take(int $pid, array $need, int $times = 1): void
{
    $have = mats_get($pid);
    $M = mats_all();
    foreach ($need as $mid => $n) {
        if (($have[$mid] ?? 0) < $n * $times) throw new GameError('Yetishmaydi: ' . $M[$mid][1] . ' ' . $M[$mid][0] . ' (' . ($have[$mid] ?? 0) . '/' . $n * $times . ')');
    }
    foreach ($need as $mid => $n) q('UPDATE mats SET qty=qty-? WHERE player_id=? AND mid=?', [$n * $times, $pid, $mid]);
}

/* ---------------- tushishlar ---------------- */
/** Maxluqdan material tushishi. $mon: ['name','boss','elite','rw'] */
function mats_from_monster(string $loc, array $mon, float $luck): array
{
    if (!isset(CRAFT_LOC[$loc])) return [];
    $L = CRAFT_LOC[$loc];
    $boss = !empty($mon['boss']); $elite = !empty($mon['elite']);
    $k = $boss ? 4 : ($elite ? 2 : 1);
    $lb = 1 + $luck / 100;
    $tier = array_search($loc, array_keys(CRAFT_LOC)) + 1;
    $o = [];
    $idx = array_search($mon['name'] ?? '', LOCATIONS[$loc][4], true);
    if ($idx === false) $idx = mt_rand(0, 2);
    if ($boss) {
        foreach ($L['parts'] as $pp) $o[] = [$pp[0], mt_rand(1, 3)];
        $o[] = [$L['ore'][0], mt_rand(3, 6)]; $o[] = [$L['plant'][0], mt_rand(2, 4)];
        $o[] = ['zarra_' . $L['el'], mt_rand(1, 3)];
        if (chance(30 * $lb)) $o[] = [$L['relic'][0], 1];
        if (chance(45 * $lb)) $o[] = ['xom_' . $L['gem'], 1];
        if (chance(35 * $lb)) $o[] = ['varaq' . min(5, $tier), 1];
        if (chance(40)) $o[] = ['chang' . min(5, weighted_pick([1 => 70, 2 => 25, 3 => 5 * $lb])), 1];
        $o[] = ['boss_muhri', 1];
        return $o;
    }
    if (chance(55 * $k)) $o[] = [$L['parts'][$idx][0], mt_rand(1, $k)];
    if (chance(45 * $k)) $o[] = [$L['ore'][0], mt_rand(1, 2 * $k)];
    if (chance(30 * $k)) $o[] = [$L['plant'][0], mt_rand(1, $k)];
    if (chance(22 * $k)) $o[] = ['komir', mt_rand(1, $k)];
    if (chance(($tier <= 2 ? 18 : 7) * $k)) $o[] = ['yogoch', mt_rand(1, $k)];
    if (chance(6 * $k * $lb)) $o[] = ['zarra_' . (chance(70) ? $L['el'] : array_rand(ELEMENTS)), 1];
    if (chance(1.5 * $k * $lb)) $o[] = ['xom_' . $L['gem'], 1];
    if (chance(3 * $k)) $o[] = ['chang0', 1];
    if (chance(($elite ? 4 : 0.8) * $lb)) $o[] = ['varaq' . min(5, $elite ? $tier : max(1, $tier - 1)), 1];
    return $o;
}

/** Sandiq: NFT o'rniga material to'plami */
function chest_roll(string $id, int $level): array
{
    $open = array_values(array_filter(array_keys(CRAFT_LOC), fn($l) => LOCATIONS[$l][1] <= max(1, $level)));
    $pick = fn() => CRAFT_LOC[$open[array_rand($open)]];
    $raw = function ($n, $q1, $q2) use ($pick) {
        $o = [];
        for ($i = 0; $i < $n; $i++) {
            $L = $pick();
            $c = weighted_pick(['ore' => 30, 'plant' => 22, 'part' => 30, 'komir' => 10, 'yogoch' => 8]);
            $mid = $c === 'part' ? $L['parts'][mt_rand(0, 2)][0] : ($c === 'komir' || $c === 'yogoch' ? $c : $L[$c][0]);
            $o[] = [$mid, mt_rand($q1, $q2)];
        }
        return $o;
    };
    $ref = function ($n) use ($pick) {
        $o = [];
        for ($i = 0; $i < $n; $i++) { $L = $pick(); $o[] = [$L[['ingot', 'extract', 'leather', 'core'][mt_rand(0, 3)]][0], 1]; }
        return $o;
    };
    $tier = count($open);
    $o = [];
    switch ($id) {
        case 'wood':
            $o = $raw(4, 1, 3);
            if (chance(6)) $o[] = ['chang0', 2];
            break;
        case 'silver':
            $o = array_merge($raw(6, 2, 4), chance(40) ? $ref(1) : []);
            if (chance(15)) $o[] = ['chang1', 1];
            if (chance(8)) $o[] = ['varaq' . min(5, $tier), 1];
            if (chance(10)) $o[] = ['zarra_' . array_rand(ELEMENTS), 2];
            break;
        case 'crystal':
            $o = array_merge($raw(6, 2, 5), $ref(2));
            $o[] = ['zarra_' . array_rand(ELEMENTS), mt_rand(1, 3)];
            if (chance(50)) $o[] = ['xom_' . $pick()['gem'], 1];
            if (chance(25)) $o[] = ['varaq' . min(5, $tier), 1];
            if (chance(20)) $o[] = ['chang2', 1];
            if (chance(10)) $o[] = ['uchqun1', 1];
            break;
        case 'royal':
            $o = array_merge($raw(8, 3, 6), $ref(3));
            $o[] = ['zarra_' . array_rand(ELEMENTS), mt_rand(2, 4)];
            $o[] = ['xom_' . $pick()['gem'], mt_rand(1, 2)];
            if (chance(60)) $o[] = ['varaq' . min(5, max(2, $tier)), 1];
            if (chance(15)) $o[] = ['chang3', 1];
            if (chance(10)) $o[] = [$pick()['relic'][0], 1];
            if (chance(15)) $o[] = ['uchqun2', 1];
            if (chance(2)) $o[] = ['uchqun3', 1];
            break;
    }
    return $o;
}

const CHEST_INFO = [
    'wood' => ['4 ta xom material', "Oddiy chang (6%)"],
    'silver' => ['6 ta xom material', 'Quyma/charm (40%)', 'Chizma varag\'i (8%)', 'Noyob chang (15%)'],
    'crystal' => ['6 xom + 2 qayta ishlangan', 'Stixiya zarralari', 'Xom qimmatbaho tosh (50%)', 'Chizma varag\'i (25%)', 'Noyob uchqun (10%)'],
    'royal' => ['8 xom + 3 qayta ishlangan', 'Qimmatbaho toshlar', 'Chizma varag\'i (60%)', 'Boss qoldig\'i (10%)', 'Epik uchqun (15%)', 'Afsonaviy uchqun (2%)'],
];

/* ---------------- ustaxona amallari ---------------- */
function craft_known(int $pid): array
{
    $k = array_column(rows('SELECT tpl FROM recipes_known WHERE player_id=?', [$pid]), 'tpl');
    foreach (ITEMS as $id => $it) if ($it[2] <= 1) $k[] = $id;
    return array_values(array_unique($k));
}

function craft_info(int $pid): array
{
    $M = mats_all();
    $mats = [];
    foreach ($M as $id => $m) $mats[$id] = ['name' => $m[0], 'e' => $m[1], 'r' => $m[2], 'cat' => $m[3], 'src' => $m[4]];
    $ref = [];
    foreach (refine_recipes() as $out => $r) $ref[] = ['out' => $out, 'in' => $r['in'], 'gold' => $r['gold'], 'grp' => $r['grp']];
    $items = [];
    $known = craft_known($pid);
    foreach (ITEMS as $id => $it) {
        $items[] = ['tpl' => $id, 'name' => $it[1], 'slot' => $it[0], 'slot_emoji' => SLOTS[$it[0]]['emoji'], 'tier' => $it[2], 'stats' => $it[3],
            'in' => item_recipe($id), 'known' => in_array($id, $known, true), 'learn' => item_learn_cost($id),
            'gold' => array_map(fn($r) => item_craft_gold($id, $r), array_keys(RARITIES)), 'img' => img_url('item', $id, 0), 'imgs' => array_map(fn($r) => img_url('item', $id, $r), array_keys(RARITIES))];
    }
    $rar = [];
    foreach (RARITIES as $r => $R) $rar[] = ['r' => $r, 'name' => $R['name'], 'color' => $R['color'], 'chance' => CRAFT_CHANCE[$r], 'spark' => $r ? "uchqun$r" : null];
    return ['mats' => $mats, 'have' => (object)mats_get($pid), 'refine' => $ref, 'items' => $items, 'rarities' => $rar,
        'luck' => (int)player_stats(player_get($pid))['luck'], 'fuse_max' => FUSE_MAX];
}

function craft_refine(int $pid, string $out, int $times): array
{
    $R = refine_recipes()[$out] ?? null;
    if (!$R) throw new GameError('Retsept topilmadi.');
    $times = max(1, min(50, $times));
    return tx(function () use ($pid, $out, $R, $times) {
        $p = player_get($pid);
        $g = $R['gold'] * $times;
        if ($p['gold'] < $g) throw new GameError("Oltin yetarli emas ($g 🪙 kerak).");
        mats_take($pid, $R['in'], $times);
        q('UPDATE players SET gold=gold-? WHERE id=?', [$g, $pid]);
        quest_add($pid, 'craft', $times);
        return ['got' => mats_add($pid, [[$out, $times]]), 'have' => (object)mats_get($pid)];
    });
}

function craft_learn(int $pid, string $tpl): array
{
    if (!isset(ITEMS[$tpl])) throw new GameError('Buyum topilmadi.');
    return tx(function () use ($pid, $tpl) {
        if (in_array($tpl, craft_known($pid), true)) throw new GameError('Bu chizma allaqachon o\'rganilgan.');
        mats_take($pid, item_learn_cost($tpl));
        q('INSERT OR IGNORE INTO recipes_known(player_id, tpl) VALUES(?,?)', [$pid, $tpl]);
        return ['ok' => true, 'have' => (object)mats_get($pid)];
    });
}

function rarity_cap_left(string $tpl, int $r): ?int
{
    $cap = RARITIES[$r]['cap'];
    if (!$cap) return null;
    return max(0, $cap - (int)val('SELECT COUNT(*) FROM nfts WHERE tpl=? AND rarity=?', [$tpl, $r]));
}

function craft_item(int $pid, string $tpl, int $r): array
{
    if (!isset(ITEMS[$tpl]) || !isset(RARITIES[$r])) throw new GameError('Noto\'g\'ri retsept.');
    return tx(function () use ($pid, $tpl, $r) {
        if (!in_array($tpl, craft_known($pid), true)) throw new GameError('Avval chizmani o\'rganing 📜');
        if (rarity_cap_left($tpl, $r) === 0) throw new GameError('Bu kamyoblikdagi nusxalar tugagan — boshqa buyum tanlang.');
        $p = player_get($pid);
        $g = item_craft_gold($tpl, $r);
        if ($p['gold'] < $g) throw new GameError("Oltin yetarli emas ($g 🪙 kerak).");
        $need = item_recipe($tpl) + ($r ? ["uchqun$r" => 1] : []);
        mats_take($pid, $need);
        q('UPDATE players SET gold=gold-? WHERE id=?', [$g, $pid]);
        $luck = player_stats($p)['luck'];
        $ch = min(100, CRAFT_CHANCE[$r] + $luck / 10);
        $ok = chance($ch);
        $got = $ok ? $r : max(0, $r - 1);
        $n = nft_public(nft_mint($pid, $tpl, $got, 'craft'));
        quest_add($pid, 'craft', 1);
        if ($n['rarity'] >= 3) announce_rare($p, $n);
        return ['success' => $ok, 'item' => $n, 'unlock' => ability_check_unlock($pid), 'have' => (object)mats_get($pid)];
    });
}

/** 🔀 Birlashtirish: 3 ta bir xil (shablon + kamyoblik) NFT → 1 ta keyingi kamyoblik */
function craft_fuse(int $pid, array $ids): array
{
    $ids = array_values(array_unique(array_map('intval', $ids)));
    if (count($ids) !== 3) throw new GameError('Aynan 3 ta bir xil NFT tanlang.');
    return tx(function () use ($pid, $ids) {
        $ns = array_map(fn($id) => nft_own($pid, $id), $ids);
        $tpl = $ns[0]['tpl']; $r = (int)$ns[0]['rarity'];
        foreach ($ns as $n) {
            if ($n['tpl'] !== $tpl || (int)$n['rarity'] !== $r) throw new GameError('Uchala NFT bir xil buyum va bir xil kamyoblikda bo\'lishi kerak.');
            if ($n['equipped'] || $n['locked']) throw new GameError('Kiyilgan yoki bozordagi NFT\'ni birlashtirib bo\'lmaydi.');
        }
        if ($r >= FUSE_MAX) throw new GameError(RARITIES[$r]['name'] . ' NFT\'larni birlashtirib bo\'lmaydi — yuqoriroq kamyoblik faqat yasash orqali.');
        if (rarity_cap_left($tpl, $r + 1) === 0) throw new GameError('Keyingi kamyoblikdagi nusxalar tugagan.');
        $g = (int)(300 * ITEMS[$tpl][2] * ($r + 1) ** 2);
        $p = player_get($pid);
        if ($p['gold'] < $g) throw new GameError("Oltin yetarli emas ($g 🪙 kerak).");
        q('UPDATE players SET gold=gold-? WHERE id=?', [$g, $pid]);
        $plus = max(array_map(fn($n) => (int)$n['plus'], $ns));
        foreach ($ns as $n) {
            q('UPDATE nfts SET owner_id=0, equipped=0 WHERE id=?', [$n['id']]);
            q('INSERT INTO nft_log(nft_id,from_id,to_id,action,at) VALUES(?,?,?,?,?)', [$n['id'], $pid, 0, 'fuse', time()]);
        }
        $new = nft_mint($pid, $tpl, $r + 1, 'fuse');
        if ($plus) q('UPDATE nfts SET plus=? WHERE id=?', [intdiv($plus, 2), $new['id']]);
        $pub = nft_public(nft_get((int)$new['id']));
        if ($pub['rarity'] >= 3) announce_rare($p, $pub);
        return ['item' => $pub, 'gold' => $g];
    });
}

/** 🔥 Eritishdan chiqadigan materiallar */
function melt_mats(array $n): array
{
    $r = (int)$n['rarity']; $t = (int)ITEMS[$n['tpl']][2];
    $L = CRAFT_LOC[craft_loc_by_tier($t)];
    $o = [["chang$r", 2 + intdiv((int)$n['plus'], 3)], [$L['ingot'][0], max(1, intdiv($t + 1, 2))]];
    if ($r >= 2) $o[] = ['chang' . ($r - 1), 3];
    if (chance(10 + $r * 5)) $o[] = ['varaq' . $t, 1];
    return $o;
}
