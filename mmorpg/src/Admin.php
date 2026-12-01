<?php
// 👑 Admin panel API (faqat config.php dagi admins uchun)

function admin_api(int $uid, string $a, array $d): array
{
    if (!is_admin($uid)) throw new GameError('Ruxsat yo\'q.');
    switch ($a) {
        case 'adm_stats':
            $day = strtotime('today');
            invoice_expire();
            return [
                'players' => (int)val('SELECT COUNT(*) FROM players'),
                'awakened' => (int)val('SELECT COUNT(*) FROM players WHERE ability_id IS NOT NULL'),
                'active24' => (int)val('SELECT COUNT(*) FROM players WHERE seen_at>?', [time() - 86400]),
                'new_today' => (int)val('SELECT COUNT(*) FROM players WHERE created_at>=?', [$day]),
                'online' => (int)val('SELECT COUNT(*) FROM players WHERE seen_at>?', [time() - 300]),
                'in_world' => (int)val('SELECT COUNT(*) FROM world_pos WHERE at>?', [time() - 15]),
                'banned' => (int)val('SELECT COUNT(*) FROM players WHERE banned=1'),
                'nfts' => (int)val('SELECT COUNT(*) FROM nfts WHERE owner_id>0'),
                'nft_rare' => (int)val('SELECT COUNT(*) FROM nfts WHERE owner_id>0 AND rarity>=4'),
                'market' => (int)val('SELECT COUNT(*) FROM market'),
                'donate_total' => (int)val("SELECT COALESCE(SUM(amount),0) FROM invoices WHERE status='paid' AND method='card'"),
                'donate_today' => (int)val("SELECT COALESCE(SUM(amount),0) FROM invoices WHERE status='paid' AND method='card' AND paid_at>=?", [$day]),
                'stars_total' => (int)val("SELECT COALESCE(SUM(amount),0) FROM invoices WHERE status='paid' AND method='stars'"),
                'pending' => (int)val("SELECT COUNT(*) FROM invoices WHERE status='pending' AND method='card'"),
                'gold_total' => (int)val('SELECT COALESCE(SUM(gold),0) FROM players'),
                'gems_total' => (int)val('SELECT COALESCE(SUM(gems),0) FROM players'),
                'version' => app_version(), 'schema' => (int)meta_get('schema'),
                'updated_at' => (int)meta_get('updated_at', 0),
                'top_levels' => rows('SELECT level, COUNT(*) c FROM players WHERE ability_id IS NOT NULL GROUP BY level ORDER BY level DESC LIMIT 10'),
            ];

        case 'adm_players':
            $qv = trim((string)($d['q'] ?? ''));
            $sort = ['level' => 'level DESC, xp DESC', 'new' => 'created_at DESC', 'gold' => 'gold DESC', 'donate' => 'donated DESC', 'seen' => 'seen_at DESC'][$d['sort'] ?? 'seen'] ?? 'seen_at DESC';
            $where = '1';
            $par = [];
            if ($qv !== '') {
                $where = '(CAST(id AS TEXT)=? OR lower(name) LIKE ? OR lower(username) LIKE ? OR lower(first_name) LIKE ?)';
                $like = '%' . mb_strtolower(ltrim($qv, '@')) . '%';
                $par = [ltrim($qv, '@'), $like, $like, $like];
            }
            $list = rows("SELECT id,name,username,first_name,level,gold,gems,potions,energy,rating,kills,donated,banned,element,ability_id,ability_stage,seen_at,created_at
                FROM players WHERE $where ORDER BY $sort LIMIT 40", $par);
            foreach ($list as &$p) {
                $p['ability'] = $p['ability_id'] ? ABILITIES[$p['ability_id']][0] : null;
                $p['nfts'] = (int)val('SELECT COUNT(*) FROM nfts WHERE owner_id=?', [$p['id']]);
            }
            return ['list' => $list];

        case 'adm_player_edit':
            $id = (int)$d['id'];
            if (!player_get($id)) throw new GameError('O\'yinchi topilmadi.');
            foreach (['gold', 'gems', 'potions', 'energy'] as $k) {
                $v = (int)($d[$k] ?? 0);
                if ($v) q("UPDATE players SET $k=MAX(0,$k+?) WHERE id=?", [$v, $id]);
            }
            if (isset($d['level']) && (int)$d['level'] > 0) q('UPDATE players SET level=?, xp=0 WHERE id=?', [min(100, (int)$d['level']), $id]);
            if (isset($d['banned'])) q('UPDATE players SET banned=? WHERE id=?', [$d['banned'] ? 1 : 0, $id]);
            if (!empty($d['notify'])) tg_send($id, '🎁 ' . htmlspecialchars((string)$d['notify']), kb_webapp());
            return ['player' => row('SELECT id,name,level,gold,gems,potions,energy,banned FROM players WHERE id=?', [$id])];

        case 'adm_give_nft':
            $id = (int)$d['id'];
            if (!player_get($id)) throw new GameError('O\'yinchi topilmadi.');
            if (!isset(ITEMS[$d['tpl'] ?? ''])) throw new GameError('Buyum topilmadi.');
            $n = nft_public(nft_mint($id, (string)$d['tpl'], max(0, min(5, (int)$d['rarity'])), 'admin'));
            tg_send($id, "🎁 Sizga NFT sovg'a qilindi: <b>{$n['name']}</b> · {$n['rarity_name']} ({$n['token']})", kb_webapp('🎒 Inventar'));
            return ['item' => $n];

        case 'adm_items':
            $items = [];
            foreach (ITEMS as $k => $t) $items[] = ['id' => $k, 'name' => $t[1], 'slot' => $t[0]];
            return ['items' => $items];

        case 'adm_invoices':
            invoice_expire();
            $st = (string)($d['status'] ?? 'pending');
            $list = rows('SELECT i.*, p.name FROM invoices i LEFT JOIN players p ON p.id=i.player_id ' .
                ($st === 'all' ? '' : 'WHERE i.status=? ') . 'ORDER BY i.id DESC LIMIT 60', $st === 'all' ? [] : [$st]);
            return ['list' => $list];

        case 'adm_invoice_confirm':
            if (!invoice_complete((int)$d['id'], 'admin:' . $uid)) throw new GameError('Hisob topilmadi yoki to\'langan.');
            return [];

        case 'adm_invoice_cancel':
            q("UPDATE invoices SET status='cancelled' WHERE id=? AND status='pending'", [(int)$d['id']]);
            return [];

        case 'adm_settings':
            $gk = gemini_key();
            return [
                'card_number' => cfg('payment.card_number'), 'card_holder' => cfg('payment.card_holder'),
                'stars' => (bool)cfg('payment.stars_enabled'), 'listen_chat_id' => (int)cfg('payment.listen_chat_id'),
                'pay_url' => rtrim((string)cfg('base_url'), '/') . '/pay.php?secret=' . cfg('payment.secret'),
                'gemini' => $gk ? substr($gk, 0, 6) . '…' . substr($gk, -4) : '',
                'cloudflare' => meta_get('cf_account') ? substr((string)meta_get('cf_account'), 0, 6) . '…' : '',
                'pollinations' => meta_get('poll_key') ? substr((string)meta_get('poll_key'), 0, 5) . '…' . substr((string)meta_get('poll_key'), -4) : '',
                'poll_model' => (string)meta_get('poll_model', 'flux'),
                'provider' => image_provider(), 'update_branch' => (string)meta_get('update_branch', ''),
                'base_url' => cfg('base_url'), 'bot' => cfg('bot_username'),
            ];

        case 'adm_settings_save':
            if (array_key_exists('card_number', $d)) {
                $num = preg_replace('/\D/', '', (string)$d['card_number']);
                if ($num !== '' && strlen($num) !== 16) throw new GameError('Karta raqami 16 xonali bo\'lishi kerak.');
                meta_set('card_number', $num ? trim(chunk_split($num, 4, ' ')) : '');
            }
            if (array_key_exists('card_holder', $d)) meta_set('card_holder', mb_substr(trim((string)$d['card_holder']), 0, 40));
            if (array_key_exists('stars', $d)) meta_set('stars', $d['stars'] ? '1' : '0');
            if (array_key_exists('update_branch', $d)) meta_set('update_branch', trim((string)$d['update_branch']));
            if (!empty($d['gemini'])) {
                if ($d['gemini'] === 'off') meta_set('gemini_key', '');
                else { meta_set('gemini_key', trim((string)$d['gemini'])); meta_set('gemini_saved', trim((string)$d['gemini'])); }
            }
            if (!empty($d['cf_account']) && !empty($d['cf_token'])) {
                meta_set('cf_account', trim((string)$d['cf_account']));
                meta_set('cf_token', trim((string)$d['cf_token']));
            }
            if (!empty($d['poll_key'])) meta_set('poll_key', $d['poll_key'] === 'off' ? '' : trim((string)$d['poll_key']));
            if (!empty($d['poll_model'])) meta_set('poll_model', preg_replace('/[^a-z0-9\-_.]/i', '', (string)$d['poll_model']));
            if (($d['cloudflare'] ?? '') === 'off') { meta_set('cf_account', ''); meta_set('cf_token', ''); }
            return admin_api($uid, 'adm_settings', []);

        case 'adm_test_art':
            $err = null;
            $prov = image_provider();
            $spec = image_spec('item', 'dragon_fang', 5);
            $bin = $prov === 'gemini' ? gemini_image($spec[0], '1:1', $err) : ($prov === 'cloudflare' ? cloudflare_image($spec[0], $err) : pollinations_image($spec[0], 512, 512, mt_rand(1, 99999), $err));
            if (!$bin) throw new GameError('Sinov rasmi chizilmadi: ' . $err);
            return ['provider' => $prov, 'image' => 'data:image/jpeg;base64,' . base64_encode(image_to_jpeg($bin, 512, 512))];

        case 'adm_art':
            return ['list' => art_catalog(), 'job' => json_decode((string)meta_get('art_job', '{}'), true), 'provider' => image_provider()];

        case 'adm_art_upload':
            $data = (string)($d['data'] ?? '');
            if (strpos($data, 'base64,') !== false) $data = substr($data, strpos($data, 'base64,') + 7);
            $bin = base64_decode($data, true);
            if (!$bin || strlen($bin) > 12 * 1024 * 1024) throw new GameError('Rasm juda katta yoki buzilgan (12 MB gacha).');
            $n = custom_art_save((string)$d['k'], (string)$d['id'], (int)($d['r'] ?? -1), $bin);
            return ['saved' => $n, 'url' => img_url((string)$d['k'], (string)$d['id'], max(0, (int)($d['r'] ?? art_default_r((string)$d['k'], (string)$d['id']))))];

        case 'adm_art_reset':
            $rs = (int)($d['r'] ?? -1) < 0 ? [0, 1, 2, 3, 4, 5] : [(int)$d['r']];
            foreach ($rs as $r) @unlink(custom_art_file((string)$d['k'], (string)$d['id'], $r));
            meta_set('art_ver', (string)((int)meta_get('art_ver', '0') + 1));
            return [];

        case 'adm_art_generate':
            if (!empty($d['fresh'])) meta_set('img_ver', (string)((int)meta_get('img_ver', '1') + 1));
            admin_background('gen_art', $uid);
            return ['started' => true];

        case 'adm_broadcast':
            $text = trim((string)($d['text'] ?? ''));
            if ($text === '') throw new GameError('Matn bo\'sh.');
            meta_set('broadcast_text', $text);
            admin_background('broadcast', $uid);
            return ['started' => true];

        case 'adm_update':
            admin_background('update', $uid, (string)($d['branch'] ?? ''));
            return ['started' => true];
    }
    throw new GameError('Noma\'lum admin amal.');
}

/** Uzoq ishlarni fon rejimida boshlash (install.php orqali) */
function admin_background(string $action, int $uid, string $arg = ''): void
{
    $url = rtrim((string)cfg('base_url'), '/') . '/install.php?action=' . $action . '&key=' . rawurlencode((string)cfg('admin_key')) . '&chat=' . $uid . '&arg=' . rawurlencode($arg);
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 3, CURLOPT_NOSIGNAL => 1]);
    curl_exec($ch);
    curl_close($ch);
}
