<?php
// 🤖 Telegram webhook. O'yinning o'zi WebApp ichida, bot esa kirish, to'lov va admin komandalari uchun.
require __DIR__ . '/src/bootstrap.php';

if (($_SERVER['HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN'] ?? '') !== webhook_secret()) {
    http_response_code(403);
    exit('forbidden');
}
$u = json_decode(file_get_contents('php://input'), true);
if (!$u) exit('ok');

try {
    handle_update($u);
} catch (Throwable $e) {
    error_log('[bot] ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine());
}
echo 'ok';

function handle_update(array $u): void
{
    // ⭐ Stars to'lovlari
    if (isset($u['pre_checkout_query'])) { stars_precheckout($u['pre_checkout_query']); return; }

    // 💳 Humobot xabarlari keladigan kanal/guruh
    $listen = (int)cfg('payment.listen_chat_id', 0);
    $post = $u['channel_post'] ?? $u['message'] ?? $u['edited_channel_post'] ?? null;
    if ($post && $listen && (int)$post['chat']['id'] === $listen) {
        $text = $post['text'] ?? $post['caption'] ?? '';
        if ($text !== '') pay_ingest('chat', $text, null, $post['chat']['id'] . ':' . $post['message_id']);
        return;
    }

    $m = $u['message'] ?? null;
    if (!$m || ($m['chat']['type'] ?? '') !== 'private') return;
    $uid = (int)$m['from']['id'];
    $text = trim($m['text'] ?? '');

    if (isset($m['successful_payment'])) { stars_success($m['successful_payment']); return; }

    // Admin Humobot xabarini forward qilsa — to'lov sifatida tekshiriladi
    if (is_admin($uid) && (isset($m['forward_origin']) || isset($m['forward_date'])) && $text !== '') {
        $r = pay_ingest('forward', $text, null, $m['chat']['id'] . ':' . $m['message_id']);
        tg_send($uid, $r['ok'] ? "✅ Hisob #{$r['invoice']} to'landi ({$r['amount']} so'm)" : "ℹ️ {$r['msg']}" . ($r['amount'] ? " ({$r['amount']} so'm)" : ''));
        return;
    }

    $cmd = strtolower(explode(' ', explode('@', $text)[0])[0]);
    $arg = trim(substr($text, strlen(explode(' ', $text)[0])));

    if (is_admin($uid) && admin_command($uid, $cmd, $arg)) return;

    $p = player_touch($m['from'] + ['start_param' => $cmd === '/start' ? $arg : '']);
    if ($cmd === '/yordam') {
        tg_send($uid, help_text(), kb_webapp());
        return;
    }
    // /start, /oyin va boshqa har qanday xabar — WebApp'ni ochish tugmasi
    if (!$p['ability_id']) {
        $msg = "🌑 <b>Soyalar Dunyosi</b>ga xush kelibsan, " . htmlspecialchars($m['from']['first_name'] ?? 'sayyoh') . "!\n\n" .
            "Sen qorong'u o'rmonda uyg'onding... Qo'lingda noma'lum belgi porlayapti. 🔮\n\n" .
            "Uyg'onish marosimidan o't — senga <b>sirli qobiliyat</b> beriladi. Uning to'liq kuchi hali yopiq...";
        tg_send($uid, $msg, kb_webapp("🔮 Uyg'onish marosimi"));
    } else {
        $pp = player_public($p);
        tg_send($uid, "🌑 <b>{$pp['name']}</b> · Lv {$pp['level']}\n🔮 {$pp['ability']['name']} ({$pp['ability']['stage']}/4)\n🪙 {$pp['gold']} · 💎 {$pp['gems']} · ⚡ {$pp['energy']}/{$pp['energy_max']}", kb_webapp());
    }
}

function help_text(): string
{
    return "📖 <b>Qo'llanma</b>\n\n" .
        "🔮 Birinchi kirishda sirli qobiliyat olasan. U 4 bosqichli — har bosqich maxfiy shart bajarilganda ochiladi.\n" .
        "⚔️ <b>Jang</b> — maxluqlarni yeng, XP, oltin va NFT buyumlar ol.\n" .
        "🤺 <b>Arena</b> — boshqa o'yinchilar bilan PvP, reyting.\n" .
        "🎒 <b>Inventar</b> — har bir buyum noyob NFT (token, seriya raqami, tarix).\n" .
        "🔨 <b>Temirchi</b> — buyumni +15 gacha kuchaytir.\n" .
        "🏪 <b>Bozor</b> — NFT'larni boshqa o'yinchilarga sot.\n" .
        "💎 <b>Donat</b> — karta yoki Telegram Stars orqali avtomatik.\n\n" .
        "Kamyobliklar: ⚪ Oddiy · 🔵 Noyob · 🟣 Epik · 🟡 Afsonaviy · 🔴 Mifik · ⚫ Taqiqlangan";
}

function admin_command(int $uid, string $cmd, string $arg): bool
{
    switch ($cmd) {
        case '/yangilash':
            tg_send($uid, "⏳ GitHub'dan yangi kod yuklanmoqda...");
            respond_early();
            try {
                $r = updater_run($uid);
                tg_send($uid, "📦 {$r['written']} ta fayl yangilandi" . ($r['changed'] ? ":\n<code>" . htmlspecialchars(implode("\n", $r['changed'])) . '</code>' : ' (o\'zgarish yo\'q)') . "\n⚙️ Menyular va baza yangilanmoqda...");
            } catch (Throwable $e) {
                tg_send($uid, '❌ Xato: ' . htmlspecialchars($e->getMessage()));
            }
            return true;
        case '/menyu': // faqat menyularni qayta o'rnatish (kod yuklamasdan)
            $r = tg_sync_menus();
            tg_send($uid, 'Menyu: ' . (!empty($r['menu']['ok']) ? '✅' : '❌') . ' · Komandalar: ' . (!empty($r['commands']['ok']) ? '✅' : '❌'));
            return true;
        case '/stat':
            $s = row("SELECT COUNT(*) c, SUM(ability_id IS NOT NULL) a, SUM(seen_at>?) d, SUM(donated) don FROM players", [time() - 86400]);
            $n = val('SELECT COUNT(*) FROM nfts WHERE owner_id>0');
            $rare = val('SELECT COUNT(*) FROM nfts WHERE owner_id>0 AND rarity>=4');
            tg_send($uid, "📊 <b>Statistika</b> (v" . app_version() . ")\n👥 O'yinchilar: {$s['c']}\n🔮 Uyg'ongan: {$s['a']}\n🟢 24 soatda faol: {$s['d']}\n💠 NFT: $n (🔴⚫ $rare)\n💰 Donat: " . number_format((int)$s['don'], 0, '.', ' ') . " so'm");
            return true;
        case '/berish': // /berish ID MIQDOR [gold]
            $a = preg_split('/\s+/', $arg);
            if (count($a) < 2) { tg_send($uid, 'Format: /berish ID MIQDOR [gold|gems]'); return true; }
            $col = ($a[2] ?? 'gems') === 'gold' ? 'gold' : 'gems';
            q("UPDATE players SET $col=$col+? WHERE id=?", [(int)$a[1], (int)$a[0]]);
            tg_send($uid, "✅ {$a[0]} ga {$a[1]} $col berildi");
            return true;
        case '/tasdiq': // hisobni qo'lda tasdiqlash: /tasdiq INVOICE_ID
            $ok = invoice_complete((int)$arg, 'manual:' . $uid);
            tg_send($uid, $ok ? "✅ Hisob #$arg tasdiqlandi" : '❌ Hisob topilmadi yoki allaqachon to\'langan');
            return true;
        case '/kutilayotgan':
            invoice_expire();
            $l = rows("SELECT i.id,i.amount,i.gems,p.name FROM invoices i JOIN players p ON p.id=i.player_id WHERE status='pending' AND method='card' ORDER BY i.id DESC LIMIT 20");
            $t = $l ? implode("\n", array_map(fn($i) => "#{$i['id']} · {$i['name']} · <b>{$i['amount']}</b> so'm → {$i['gems']}💎", $l)) : "Kutilayotgan to'lov yo'q";
            tg_send($uid, "⏳ <b>Kutilayotgan to'lovlar</b>\n$t");
            return true;
        case '/xabar': // barcha o'yinchilarga xabar
            if ($arg === '') { tg_send($uid, 'Format: /xabar matn'); return true; }
            tg_send($uid, '📣 Yuborilmoqda...');
            respond_early();
            $r = broadcast($arg, kb_webapp());
            tg_send($uid, "📣 Yuborildi: ✅ {$r['ok']} · 🚫 {$r['fail']}");
            return true;
        case '/admin':
            tg_send($uid, "🛠 <b>Admin komandalari</b>\n/yangilash — kodni GitHub'dan yangilash + menyular + xabar\n/menyu — menyularni qayta o'rnatish\n/stat — statistika\n/kutilayotgan — kutilayotgan to'lovlar\n/tasdiq ID — to'lovni qo'lda tasdiqlash\n/berish ID MIQDOR [gold|gems]\n/xabar matn — hammaga xabar\n\n💡 Humobot xabarini botga forward qilsangiz ham to'lov avtomatik tekshiriladi.");
            return true;
    }
    return false;
}
