<?php
// O'yinchi: yaratish, uyg'onish marosimi, statlar, daraja, energiya, kunlik bonus.

function player_get(int $id): ?array
{
    return row('SELECT * FROM players WHERE id=?', [$id]);
}

function player_touch(array $tgUser): array
{
    $id = (int)$tgUser['id'];
    $p = player_get($id);
    $now = time();
    if (!$p) {
        $ref = null;
        $sp = (string)($tgUser['start_param'] ?? '');
        if (preg_match('/^ref(\d+)$/', $sp, $m) && (int)$m[1] !== $id && player_get((int)$m[1])) $ref = (int)$m[1];
        q('INSERT OR IGNORE INTO players(id,username,first_name,energy,energy_at,hp_at,created_at,seen_at,ref_by) VALUES(?,?,?,?,?,?,?,?,?)',
            [$id, $tgUser['username'] ?? '', $tgUser['first_name'] ?? '', ENERGY_MAX, $now, $now, $now, $now, $ref]);
    } else {
        q('UPDATE players SET username=?, first_name=?, seen_at=?, blocked=0 WHERE id=?',
            [$tgUser['username'] ?? '', $tgUser['first_name'] ?? '', $now, $id]);
    }
    return player_refresh($id);
}

/** Vaqt o'tishi bilan energiya va jonni tiklash */
function player_refresh(int $id): array
{
    $p = player_get($id);
    $now = time();
    $upd = [];
    $emax = energy_max($p);
    if ($p['energy'] < $emax) {
        $gain = intdiv($now - (int)$p['energy_at'], ENERGY_REGEN_SEC);
        if ($gain > 0) {
            $upd['energy'] = min($emax, $p['energy'] + $gain);
            $upd['energy_at'] = $upd['energy'] >= $emax ? $now : (int)$p['energy_at'] + $gain * ENERGY_REGEN_SEC;
        }
    } else {
        $upd['energy_at'] = $now;
    }
    if ($p['ability_id']) {
        $st = player_stats($p);
        $inBattle = (bool)val('SELECT 1 FROM battles WHERE player_id=?', [$id]);
        if (!$inBattle && $p['hp'] < $st['hp_max']) {
            $mins = ($now - (int)$p['hp_at']) / 60;
            $heal = (int)floor($mins * $st['hp_max'] * 0.04);
            if ($heal > 0) {
                $upd['hp'] = min($st['hp_max'], $p['hp'] + $heal);
                $upd['hp_at'] = $now;
            }
        } elseif (!$inBattle) {
            $upd['hp_at'] = $now;
            if ($p['hp'] > $st['hp_max']) $upd['hp'] = $st['hp_max'];
        }
    }
    if ($upd) {
        $set = implode(',', array_map(fn($k) => "$k=?", array_keys($upd)));
        q("UPDATE players SET $set WHERE id=?", array_merge(array_values($upd), [$id]));
        $p = array_merge($p, $upd);
    }
    return $p;
}

function energy_max(array $p): int
{
    return ENERGY_MAX + ((int)$p['ability_stage'] >= 4 ? 10 : 0);
}

function xp_need(int $level): int
{
    return (int)round(100 * pow($level, 1.5));
}

/** Qobiliyat + xarakter + eshik effektlarini yig'ish */
function player_fx(array $p): array
{
    $fx = [];
    $add = function (array $e) use (&$fx) {
        foreach ($e as $k => $v) $fx[$k] = ($fx[$k] ?? 0) + $v;
    };
    if ($p['ability_id'] && isset(ABILITIES[$p['ability_id']])) {
        $stages = ABILITIES[$p['ability_id']][4];
        for ($i = 0; $i < (int)$p['ability_stage']; $i++) $add($stages[$i]);
    }
    if ($p['trait'] && isset(TRAITS[$p['trait']])) $add(TRAITS[$p['trait']]['fx']);
    if ($p['door'] && isset(DOORS[$p['door']])) $add(DOORS[$p['door']]['fx']);
    return $fx;
}

function player_stats(array $p, ?array $equipped = null): array
{
    $L = (int)$p['level'];
    $s = ['atk' => 12 + $L * 3, 'def' => 5 + $L * 2, 'hp' => 100 + $L * 20, 'spd' => 10 + $L, 'luck' => 5, 'mana' => 50 + $L * 3];
    if ($equipped === null) $equipped = rows('SELECT * FROM nfts WHERE owner_id=? AND equipped=1', [$p['id']]);
    foreach ($equipped as $n) {
        foreach (nft_stats($n) as $k => $v) $s[$k] = ($s[$k] ?? 0) + $v;
    }
    $fx = player_fx($p);
    $all = $fx['all'] ?? 0;
    $atk = $s['atk'] * (1 + $all / 100);
    $def = $s['def'] * (1 + (($fx['def'] ?? 0) + $all) / 100);
    $hp  = $s['hp'] * (1 + (($fx['hp'] ?? 0) + $all) / 100);
    $spd = $s['spd'] * (1 + (($fx['spd'] ?? 0) + $all) / 100);
    $power = (int)round($atk * 2 + $def * 1.5 + $hp / 5 + $spd + $s['luck'] * 2 + (int)$p['ability_stage'] * 25);
    return [
        'atk' => (int)round($atk), 'def' => (int)round($def), 'hp_max' => (int)round($hp),
        'spd' => (int)round($spd), 'luck' => (int)$s['luck'], 'mana_max' => (int)round($s['mana'] * (1 + $all / 200)),
        'fx' => $fx, 'power' => $power,
    ];
}

/** 🔮 Uyg'onish marosimi: birinchi kirishda sirli qobiliyat berish */
function player_awaken(array $p, string $name, string $element, string $trait, string $door): array
{
    if ($p['ability_id']) throw new GameError('Sen allaqachon uyg\'ongansan.');
    $name = trim(preg_replace('/\s+/u', ' ', $name));
    if (mb_strlen($name) < 3 || mb_strlen($name) > 16 || !preg_match('/^[\p{L}\p{N} _\-\']+$/u', $name))
        throw new GameError('Ism 3–16 belgidan iborat bo\'lishi kerak (harf, raqam).');
    if (val('SELECT 1 FROM players WHERE lower(name)=lower(?)', [$name])) throw new GameError('Bu ism band. Boshqasini tanla.');
    if (!isset(ELEMENTS[$element], TRAITS[$trait], DOORS[$door])) throw new GameError('Noto\'g\'ri tanlov.');

    $abilityId = ability_roll($element, $door === 'qora' ? 1.35 : 1.0);
    return tx(function () use ($p, $name, $element, $trait, $door, $abilityId) {
        q('UPDATE players SET name=?, element=?, trait=?, door=?, ability_id=?, ability_stage=1, gold=gold+800, gems=gems+30, potions=potions+5 WHERE id=?',
            [$name, $element, $trait, $door, $abilityId, $p['id']]);
        // Boshlang'ich NFT qurol va zirh
        $w = nft_mint((int)$p['id'], ['rusty_sword', 'hunter_bow'][mt_rand(0, 1)], chance(20) ? 1 : 0, 'awakening');
        $a = nft_mint((int)$p['id'], 'leather_vest', 0, 'awakening');
        q('UPDATE nfts SET equipped=1 WHERE id IN (?,?)', [$w['id'], $a['id']]);
        $pp = player_get((int)$p['id']);
        $st = player_stats($pp);
        q('UPDATE players SET hp=? WHERE id=?', [$st['hp_max'], $p['id']]);
        // Referal bonus
        if ($pp['ref_by']) {
            q('UPDATE players SET gems=gems+25 WHERE id=?', [$pp['ref_by']]);
            tg_send($pp['ref_by'], "👥 Do'stingiz <b>" . htmlspecialchars($name) . "</b> uyg'ondi! Sizga <b>+25 💎</b> berildi.");
        }
        return ['ability' => ability_public($abilityId, 1, $pp), 'items' => [nft_public(nft_get($w['id'])), nft_public(nft_get($a['id']))]];
    });
}

function ability_roll(string $element, float $luckBoost = 1.0, ?string $exclude = null): string
{
    $weights = [0 => 45, 1 => 28, 2 => 16, 3 => 8 * $luckBoost, 4 => 2.5 * $luckBoost, 5 => 0.5 * $luckBoost];
    $rarity = weighted_pick($weights);
    $pool = [];
    foreach (ABILITIES as $id => $a) {
        if ($a[2] === $rarity && ($a[1] === $element || $a[1] === 'any') && $id !== $exclude) $pool[] = $id;
    }
    if (!$pool) foreach (ABILITIES as $id => $a) if ($a[2] === $rarity && $id !== $exclude) $pool[] = $id;
    return $pool[array_rand($pool)];
}

/** Qobiliyat kartasi: ochilmagan bosqichlar sir bo'lib qoladi */
function ability_public(string $id, int $stage, array $p): array
{
    $a = ABILITIES[$id];
    $elementKey = $a[1] === 'any' ? 'any' : $a[1];
    $stages = [];
    for ($i = 1; $i <= 4; $i++) {
        $open = $i <= $stage;
        $s = ['n' => $i, 'title' => STAGE_NAMES[$i], 'open' => $open];
        if ($open) {
            $s['fx'] = fx_describe($a[4][$i - 1]);
        } else {
            [$counter, $need, $lvl] = UNLOCKS[$elementKey][$i];
            $have = (int)($p[$counter] ?? 0);
            $prog = min(1, $have / $need) * 0.7 + min(1, $p['level'] / $lvl) * 0.3;
            $s['hint'] = UNLOCK_HINTS[$counter];
            $s['lvl'] = $lvl;
            $s['progress'] = (int)floor($prog * 100);
        }
        $stages[] = $s;
    }
    return [
        'id' => $id, 'name' => $a[0], 'element' => $a[1], 'rarity' => $a[2],
        'rarity_name' => RARITIES[$a[2]]['name'], 'color' => RARITIES[$a[2]]['color'],
        'skill' => ['name' => $a[3][0], 'mult' => $a[3][1], 'mana' => $a[3][2]],
        'stage' => $stage, 'stages' => $stages,
        'img' => img_url('abil', $id, $a[2]),
    ];
}

function fx_describe(array $fx): array
{
    $out = [];
    foreach ($fx as $k => $v) {
        $n = FX_NAMES[$k] ?? [$k, ''];
        $out[] = '+' . $v . $n[1] . ' ' . $n[0];
    }
    return $out;
}

/** Sir shartlari bajarilganini tekshirib, keyingi bosqichni ochish */
function ability_check_unlock(int $pid): ?array
{
    $p = player_get($pid);
    if (!$p['ability_id'] || $p['ability_stage'] >= 4) return null;
    $a = ABILITIES[$p['ability_id']];
    $next = (int)$p['ability_stage'] + 1;
    [$counter, $need, $lvl] = UNLOCKS[$a[1]][$next];
    if ((int)$p[$counter] >= $need && (int)$p['level'] >= $lvl) {
        q('UPDATE players SET ability_stage=? WHERE id=?', [$next, $pid]);
        $msg = "🌌 <b>Belgi yonib ketdi!</b>\n\n«{$a[0]}» qobiliyatingizning <b>{$next}-bosqichi</b> (" . STAGE_NAMES[$next] . ") ochildi:\n• " .
            implode("\n• ", fx_describe($a[4][$next - 1]));
        tg_send($pid, $msg, kb_webapp('🔮 Qobiliyatni ko\'rish'));
        return ['stage' => $next, 'fx' => fx_describe($a[4][$next - 1])];
    }
    return null;
}

/** XP qo'shish va daraja oshirish */
function player_add_xp(int $pid, int $xp): array
{
    $p = player_get($pid);
    $level = (int)$p['level'];
    $cur = (int)$p['xp'] + $xp;
    $ups = 0;
    while ($cur >= xp_need($level) && $level < 100) {
        $cur -= xp_need($level);
        $level++;
        $ups++;
    }
    q('UPDATE players SET xp=?, level=? WHERE id=?', [$cur, $level, $pid]);
    if ($ups) {
        q('UPDATE players SET gems=gems+? WHERE id=?', [$ups * 5, $pid]);
        $pp = player_get($pid);
        q('UPDATE players SET hp=? WHERE id=?', [player_stats($pp)['hp_max'], $pid]);
    }
    return ['levels' => $ups, 'level' => $level];
}

function player_daily(array $p): array
{
    $today = date('Y-m-d');
    if ($p['last_daily'] === $today) throw new GameError('Bugungi sovg\'ani oldingiz. Ertaga qayting!');
    $streak = $p['last_daily'] === date('Y-m-d', strtotime('-1 day')) ? (int)$p['streak'] + 1 : 1;
    $gold = 200 + min($streak, 30) * 60;
    $gems = $streak % 7 === 0 ? 40 : 3;
    $potions = $streak % 3 === 0 ? 2 : 0;
    q('UPDATE players SET last_daily=?, streak=?, gold=gold+?, gems=gems+?, potions=potions+? WHERE id=?',
        [$today, $streak, $gold, $gems, $potions, $p['id']]);
    $unlock = ability_check_unlock((int)$p['id']);
    return ['streak' => $streak, 'gold' => $gold, 'gems' => $gems, 'potions' => $potions, 'unlock' => $unlock];
}

function player_public(array $p): array
{
    $equipped = rows('SELECT * FROM nfts WHERE owner_id=? AND equipped=1', [$p['id']]);
    $st = player_stats($p, $equipped);
    $eq = [];
    foreach ($equipped as $n) $eq[ITEMS[$n['tpl']][0]] = nft_public($n);
    $emax = energy_max($p);
    return [
        'id' => (int)$p['id'], 'name' => $p['name'], 'awakened' => (bool)$p['ability_id'],
        'element' => $p['element'], 'trait' => $p['trait'], 'door' => $p['door'],
        'level' => (int)$p['level'], 'xp' => (int)$p['xp'], 'xp_need' => xp_need((int)$p['level']),
        'hp' => min((int)$p['hp'], $st['hp_max']), 'stats' => $st,
        'energy' => (int)$p['energy'], 'energy_max' => $emax,
        'energy_next' => $p['energy'] < $emax ? max(0, ENERGY_REGEN_SEC - (time() - (int)$p['energy_at'])) : 0,
        'gold' => (int)$p['gold'], 'gems' => (int)$p['gems'], 'potions' => (int)$p['potions'],
        'rating' => (int)$p['rating'], 'streak' => (int)$p['streak'],
        'daily_ready' => $p['last_daily'] !== date('Y-m-d'),
        'counters' => ['kills' => (int)$p['kills'], 'boss_kills' => (int)$p['boss_kills'], 'pvp_wins' => (int)$p['pvp_wins'], 'chests' => (int)$p['chests']],
        'ability' => $p['ability_id'] ? ability_public($p['ability_id'], (int)$p['ability_stage'], $p) : null,
        'equipped' => $eq,
        'avatar' => $p['element'] ? img_url('hero', $p['element'], 0) : null,
        'night' => is_night(),
        'is_admin' => is_admin($p['id']),
        'quests_ready' => $p['ability_id'] ? quests_ready_count((int)$p['id']) : 0,
        'ref_link' => 'https://t.me/' . cfg('bot_username') . '?startapp=ref' . $p['id'],
    ];
}

/** Rasm URL (img.php orqali keshlanadi) */
function img_url(string $kind, string $id, int $rarity = 0): string
{
    $base = rtrim((string)cfg('base_url'), '/');
    // 0) Admin o'zi yuklagan rasm (Leonardo / Bing / Higgsfield ...)
    if (is_file(custom_art_file($kind, $id, $rarity))) {
        return $base . '/img.php?k=' . rawurlencode($kind) . '&id=' . rawurlencode($id) . '&r=' . $rarity . '&c=' . meta_get('art_ver', '0');
    }
    // 1) AI (Google / Cloudflare) bilan chizilgan rasm tayyor bo'lsa — o'sha
    if (image_provider() !== 'pollinations' && is_file(image_file($kind, $id, $rarity))) { // gemini / cloudflare / pollinations_pro
        return $base . '/img.php?k=' . rawurlencode($kind) . '&id=' . rawurlencode($id) . '&r=' . $rarity . '&v=' . image_ver() . 'g';
    }
    // 2) Qo'lda chizilgan vektor san'at (assets/art)
    $man = art_manifest();
    $key = "$kind|$id|$rarity";
    if (isset($man[$key])) return $base . '/assets/art/' . $man[$key] . '?v=' . rawurlencode(app_version());
    // 3) Zaxira — avtomatik generatsiya
    return $base . '/img.php?k=' . rawurlencode($kind) . '&id=' . rawurlencode($id) . '&r=' . $rarity . '&v=' . image_ver() . substr(image_provider(), 0, 1);
}

function art_manifest(): array
{
    static $m = null;
    if ($m === null) {
        $j = @file_get_contents(ROOT . '/assets/art/manifest.json');
        $m = $j ? (json_decode($j, true) ?: []) : [];
    }
    return $m;
}
