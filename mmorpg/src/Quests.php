<?php
// 📜 Kunlik vazifalar: har kuni 3 ta tasodifiy vazifa + hammasini bajarganga bonus.

const QUEST_POOL = [
    'kill'    => ['⚔️', '%d ta maxluqni yeng',              [15, 25, 40], 'gold'],
    'elite'   => ['⭐', '%d ta elita maxluqni yeng',         [2, 3, 5],    'gems'],
    'boss'    => ['👑', '%d ta bossni yeng',                 [1, 1, 2],    'gems'],
    'arena'   => ['🤺', 'Arenada %d marta g\'alaba qozon',   [2, 3, 5],    'gems'],
    'chest'   => ['🎁', '%d ta sandiq och',                  [1, 2, 3],    'gold'],
    'wave'    => ['🌊', 'Sarguzashtda %d ta to\'lqinni tozala', [1, 2, 3], 'gems'],
    'upgrade' => ['🔨', 'Buyumni %d marta kuchaytir',        [1, 2, 3],    'gold'],
    'craft'   => ['⚒', 'Ustaxonada %d marta narsa yasa',   [3, 5, 8],    'gold'],
    'gold'    => ['🪙', '%d oltin yig\'',                    [800, 1500, 3000], 'gems'],
];

function quests_today(int $pid): array
{
    $day = date('Y-m-d');
    $raw = val('SELECT data FROM quests WHERE player_id=? AND day=?', [$pid, $day]);
    if ($raw) return json_decode($raw, true);
    $p = player_get($pid);
    // faqat ochilgan rejimlarga oid vazifalar
    $need = ['wave' => 'world', 'elite' => 'world', 'arena' => 'arena', 'boss' => 'boss'];
    $keys = array_values(array_filter(array_keys(QUEST_POOL), fn($k) => !isset($need[$k]) || (int)($p['level'] ?? 1) >= MODE_LEVEL[$need[$k]]));
    shuffle($keys);
    $tier = $p && $p['level'] >= 25 ? 2 : ($p && $p['level'] >= 10 ? 1 : 0);
    $list = [];
    foreach (array_slice($keys, 0, 3) as $k) {
        $need = QUEST_POOL[$k][2][$tier];
        $cur = QUEST_POOL[$k][3];
        $amt = $cur === 'gems' ? 10 + $tier * 8 : 400 + $tier * 500 + (int)($p['level'] ?? 1) * 20;
        $list[] = ['k' => $k, 'need' => $need, 'have' => 0, 'cur' => $cur, 'amt' => $amt, 'claimed' => false];
    }
    $q = ['list' => $list, 'bonus' => false];
    q('INSERT OR REPLACE INTO quests(player_id,day,data) VALUES(?,?,?)', [$pid, $day, json_encode($q)]);
    q('DELETE FROM quests WHERE player_id=? AND day<?', [$pid, date('Y-m-d', strtotime('-3 days'))]);
    return $q;
}

function quests_save(int $pid, array $q): void
{
    q('UPDATE quests SET data=? WHERE player_id=? AND day=?', [json_encode($q), $pid, date('Y-m-d')]);
}

/** Vazifa progressini oshirish (o'yin ichidagi voqealardan chaqiriladi) */
function quest_add(int $pid, string $k, int $n = 1): void
{
    if ($n <= 0) return;
    try {
        $q = quests_today($pid);
        $ch = false;
        foreach ($q['list'] as &$t) {
            if ($t['k'] === $k && $t['have'] < $t['need']) { $t['have'] = min($t['need'], $t['have'] + $n); $ch = true; }
        }
        if ($ch) quests_save($pid, $q);
    } catch (Throwable $e) { error_log('[quest] ' . $e->getMessage()); }
}

function quests_public(int $pid): array
{
    $q = quests_today($pid);
    $out = [];
    foreach ($q['list'] as $i => $t) {
        $d = QUEST_POOL[$t['k']];
        $out[] = ['i' => $i, 'icon' => $d[0], 'title' => sprintf($d[1], $t['need']), 'have' => $t['have'], 'need' => $t['need'],
            'reward' => $t['amt'] . ($t['cur'] === 'gems' ? ' 💎' : ' 🪙'), 'done' => $t['have'] >= $t['need'], 'claimed' => $t['claimed']];
    }
    $all = count(array_filter($q['list'], fn($t) => $t['claimed'])) === count($q['list']);
    return ['list' => $out, 'bonus_ready' => $all && !$q['bonus'], 'bonus_claimed' => $q['bonus'],
        'reset_in' => strtotime('tomorrow') - time()];
}

function quests_ready_count(int $pid): int
{
    $q = quests_today($pid);
    $n = count(array_filter($q['list'], fn($t) => $t['have'] >= $t['need'] && !$t['claimed']));
    $all = count(array_filter($q['list'], fn($t) => $t['claimed'])) === count($q['list']);
    return $n + ($all && !$q['bonus'] ? 1 : 0);
}

function quest_claim(int $pid, int $i): array
{
    return tx(function () use ($pid, $i) {
        $q = quests_today($pid);
        if (!isset($q['list'][$i])) throw new GameError('Vazifa topilmadi.');
        $t = &$q['list'][$i];
        if ($t['claimed']) throw new GameError('Mukofot olingan.');
        if ($t['have'] < $t['need']) throw new GameError('Vazifa hali bajarilmagan.');
        $t['claimed'] = true;
        $col = $t['cur'] === 'gems' ? 'gems' : 'gold';
        q("UPDATE players SET $col=$col+? WHERE id=?", [$t['amt'], $pid]);
        quests_save($pid, $q);
        return ['reward' => $t['amt'], 'cur' => $t['cur']];
    });
}

function quest_bonus(int $pid): array
{
    return tx(function () use ($pid) {
        $q = quests_today($pid);
        if ($q['bonus']) throw new GameError('Bonus olingan.');
        if (count(array_filter($q['list'], fn($t) => $t['claimed'])) !== count($q['list'])) throw new GameError('Avval barcha vazifalarni bajaring.');
        $q['bonus'] = true;
        quests_save($pid, $q);
        q('UPDATE players SET gems=gems+30 WHERE id=?', [$pid]);
        $p = player_get($pid);
        $t = max(1, min(5, (int)ceil($p['level'] / 10)));
        $mats = mats_add($pid, array_merge([['varaq' . $t, 1], ['chang1', 1]], chest_roll('silver', (int)$p['level'])));
        return ['gems' => 30, 'item' => null, 'mats' => $mats];
    });
}
