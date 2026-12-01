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

    // 🔗 Bot kanal/guruhga admin qilib qo'shilsa — to'lov kanali sifatida avtomatik ulanadi
    if (isset($u['my_chat_member'])) { on_my_chat_member($u['my_chat_member']); return; }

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
    $GLOBALS['MSG_ID'] = $m['message_id'] ?? 0;

    if (isset($m['successful_payment'])) { stars_success($m['successful_payment']); return; }

    // Admin Humobot xabarini forward qilsa — to'lov sifatida tekshiriladi
    if (is_admin($uid) && (isset($m['forward_origin']) || isset($m['forward_date'])) && $text !== '') {
        $r = pay_ingest('forward', $text, null, $m['chat']['id'] . ':' . $m['message_id']);
        tg_send($uid, $r['ok'] ? "✅ Hisob #{$r['invoice']} to'landi ({$r['amount']} so'm)" : "ℹ️ {$r['msg']}" . ($r['amount'] ? " ({$r['amount']} so'm)" : ''));
        return;
    }

    // 🖼 Admin rasm yuborsa: izohda "/art item dragon_fang 5" (kamyoblik yozilmasa — hammasiga)
    if (is_admin($uid) && (isset($m['photo']) || isset($m['document']))) {
        admin_art_from_message($uid, $m);
        return;
    }
    $cmd = strtolower(explode(' ', explode('@', $text)[0])[0]);
    $arg = trim(substr($text, strlen(explode(' ', $text)[0])));

    if (is_admin($uid) && admin_command($uid, $cmd, $arg)) return;

    $p = player_touch($m['from'] + ['start_param' => $cmd === '/start' ? $arg : '']);
    if (!empty($p['banned'])) { tg_send($uid, '⛔ Hisobingiz bloklangan.'); return; }
    if (is_admin($uid) && $cmd === '/start' && (!cfg('payment.card_number') || !cfg('payment.listen_chat_id'))) {
        tg_send($uid, "👑 Siz adminsiz.\n\n" . admin_setup_hint());
    }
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
                $r = updater_run($uid, trim($arg));
                tg_send($uid, "📦 {$r['written']} ta fayl yangilandi" . ($r['changed'] ? ":\n<code>" . htmlspecialchars(implode("\n", $r['changed'])) . '</code>' : ' (o\'zgarish yo\'q)') . "\n⚙️ Menyular va baza yangilanmoqda...");
            } catch (Throwable $e) {
                tg_send($uid, '❌ Xato: ' . htmlspecialchars($e->getMessage()));
            }
            return true;
        case '/karta': // /karta 9860123412341234 Ism Familiya
            if (!preg_match('/^([\d\s]{16,23})\s*(.*)$/u', $arg, $mm)) { tg_send($uid, "Format: <code>/karta 9860123412341234 Ism Familiya</code>"); return true; }
            $num = trim(chunk_split(preg_replace('/\D/', '', $mm[1]), 4, ' '));
            meta_set('card_number', $num);
            meta_set('card_holder', trim($mm[2]));
            tg_send($uid, "✅ Karta saqlandi: <code>$num</code> " . htmlspecialchars(trim($mm[2])) . "\n\n" . admin_setup_hint());
            return true;
        case '/stars':
            meta_set('stars', cfg('payment.stars_enabled') ? '0' : '1');
            tg_send($uid, '⭐ Telegram Stars: ' . (cfg('payment.stars_enabled') ? '✅ yoqildi' : '❌ o\'chirildi'));
            return true;
        case '/kanaluzish':
            meta_set('listen_chat_id', 0);
            tg_send($uid, "To'lov kanali uzildi. Yangisini ulash uchun botni kanalga admin qilib qo'shing.");
            return true;
        case '/sozlamalar':
            $pay = rtrim((string)cfg('base_url'), '/') . '/pay.php?secret=' . cfg('payment.secret');
            tg_send($uid, admin_setup_hint() . "\n\n🔗 <b>HTTP to'lov manzili</b> (boshqa botlaringiz uchun):\n<code>$pay</code>\nPOST <code>text</code>=Humobot xabari yoki <code>amount</code>=summa\n\n🌐 " . cfg('base_url') . "\n📦 Versiya: " . app_version());
            return true;
        case '/gemini': // /gemini AIza...  — Google kalitini saqlash
            if (!empty($GLOBALS['MSG_ID'])) tg('deleteMessage', ['chat_id' => $uid, 'message_id' => $GLOBALS['MSG_ID']]); // kalit chatda qolmasin
            if ($arg === 'off') { meta_set('gemini_key', ''); tg_send($uid, '🎨 Google o\'chirildi, bepul manba ishlatiladi.'); return true; }
            if ($arg === '' && meta_get('gemini_saved')) $arg = (string)meta_get('gemini_saved'); // /gemini — saqlangan kalitni qayta yoqish
            if (!preg_match('/^(AIza[\w\-]{20,}|AQ\.[\w\-\.]{20,})$/', $arg)) { tg_send($uid, "Format: <code>/gemini AIza...</code>\nKalitni aistudio.google.com/apikey dan oling."); return true; }
            $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1');
            curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_HTTPHEADER => ['x-goog-api-key: ' . $arg]]);
            curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
            if ($code !== 200) { tg_send($uid, "❌ Google kalitni qabul qilmadi (HTTP $code). Kalitni tekshiring."); return true; }
            meta_set('gemini_key', $arg);
            meta_set('gemini_saved', $arg);
            tg_send($uid, "✅ Google kaliti saqlandi (xabaringiz xavfsizlik uchun o'chirildi).\n🎨 Namuna chizilmoqda, ~30 soniya...");
            respond_early();
            $err = null;
            $f = image_make('item', 'dragon_fang', 5, $err);
            if ($f) tg_photo_file($uid, $f, "⚫ <b>Ajdar tishi</b> · Taqiqlangan\n\nYoqdimi? Barcha ~215 rasmni chizish uchun /rasmlar yuboring.");
            else tg_send($uid, "⚠️ Namuna chizilmadi: <code>" . htmlspecialchars((string)$err) . "</code>\n\n" . (strpos((string)$err, 'HTTP 429') !== false
                ? "💳 Google bepul tarifda rasm chizishni yopgan (limit 0). aistudio.google.com → <b>Billing</b> → karta ulang (213 rasm ≈ $5–9, bir marta). Keyin /rasmlar yuboring.\nHozircha bepul manba ishlatiladi."
                : "Kalitni tekshiring yoki /gemini off."));
            if (!$f && strpos((string)$err, 'HTTP 429') !== false) meta_set('gemini_key', ''); // billing yoqilguncha bepul manbada qolamiz
            return true;
        case '/pollinations': // /pollinations KALIT [model]
            if (!empty($GLOBALS['MSG_ID'])) tg('deleteMessage', ['chat_id' => $uid, 'message_id' => $GLOBALS['MSG_ID']]);
            if ($arg === 'off') { meta_set('poll_key', ''); tg_send($uid, '🌸 Pollinations kaliti o\'chirildi (bepul rejim).'); return true; }
            $pp = preg_split('/\s+/', $arg);
            if ($pp[0] === '' ) { tg_send($uid, "Format: <code>/pollinations KALIT</code> yoki <code>/pollinations KALIT model</code>\nModellar: flux, turbo, kontext, gptimage, seedream, nanobanana\nKalit: enter.pollinations.ai"); return true; }
            if (!preg_match('/^[\w\-\.]{8,}$/', $pp[0])) {
                // faqat model almashtirish: /pollinations model gptimage
                tg_send($uid, '❌ Kalit formati noto\'g\'ri.'); return true;
            }
            meta_set('poll_key', $pp[0]);
            if (!empty($pp[1])) meta_set('poll_model', preg_replace('/[^a-z0-9\-_.]/i', '', $pp[1]));
            if (gemini_key() || meta_get('cf_account')) tg_send($uid, 'ℹ️ Gemini yoki Cloudflare ham yoqilgan — ular ustun turadi. Pollinations ishlashi uchun: /gemini off va /cloudflare off');
            tg_send($uid, "✅ Pollinations saqlandi (xabaringiz o'chirildi). Model: <b>" . htmlspecialchars((string)meta_get('poll_model', 'flux')) . "</b>\n🎨 Namuna chizilmoqda...");
            respond_early();
            $err = null;
            $bin = pollinations_image(image_spec('item', 'dragon_fang', 5)[0], 512, 512, mt_rand(1, 99999), $err);
            if ($bin) {
                $tmp = ROOT . '/data/tmp_sample.jpg';
                file_put_contents($tmp, image_to_jpeg($bin, 512, 512));
                tg_photo_file($uid, $tmp, "🌸 Pollinations namunasi (" . htmlspecialchars((string)meta_get('poll_model', 'flux')) . ")\n\nYoqsa: /rasmlar yangi — barcha rasmlarni chizish\nBoshqa model: <code>/pollinations KALIT gptimage</code>");
                @unlink($tmp);
            } else {
                tg_send($uid, '⚠️ Pollinations xatosi: <code>' . htmlspecialchars((string)$err) . '</code>');
            }
            return true;
        case '/cloudflare': // /cloudflare ACCOUNT_ID API_TOKEN
            if (!empty($GLOBALS['MSG_ID'])) tg('deleteMessage', ['chat_id' => $uid, 'message_id' => $GLOBALS['MSG_ID']]);
            if ($arg === 'off') { meta_set('cf_account', ''); meta_set('cf_token', ''); tg_send($uid, '☁️ Cloudflare o\'chirildi.'); return true; }
            $pp = preg_split('/\s+/', $arg);
            if (count($pp) < 2) { tg_send($uid, "Format: <code>/cloudflare ACCOUNT_ID API_TOKEN</code>\n\ndash.cloudflare.com → AI → Workers AI → «Use REST API» bo'limidan oling."); return true; }
            meta_set('cf_account', $pp[0]); meta_set('cf_token', $pp[1]);
            if (gemini_key()) tg_send($uid, 'ℹ️ Google kaliti ham bor — u ustun turadi. Cloudflare ishlashi uchun: /gemini off');
            tg_send($uid, "✅ Cloudflare saqlandi (xabaringiz o'chirildi).\n🎨 Namuna chizilmoqda...");
            respond_early();
            $err = null;
            $bin = cloudflare_image(image_spec('item', 'dragon_fang', 5)[0], $err);
            if ($bin) {
                $tmp = ROOT . '/data/tmp_sample.jpg';
                file_put_contents($tmp, image_to_jpeg($bin, 512, 512));
                tg_photo_file($uid, $tmp, "☁️ Cloudflare namunasi\n\nYoqsa: /rasmlar — barcha rasmlarni chizish (limit tugasa ertaga davom etadi).");
                @unlink($tmp);
            } else {
                tg_send($uid, '⚠️ Cloudflare xatosi: <code>' . htmlspecialchars((string)$err) . '</code>');
            }
            return true;
        case '/rasmlar': // barcha rasmlarni qayta chizish
            if ($arg === 'yangi') meta_set('img_ver', (string)((int)meta_get('img_ver', '1') + 1));
            tg_send($uid, "🎨 Boshlandi. Tayyor rasmlar saqlanib qoladi.\n(Hammasini noldan chizish: <code>/rasmlar yangi</code>)");
            respond_early();
            image_generate_all($uid);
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
            tg_send($uid, "🛠 <b>Admin komandalari</b>\n/karta RAQAM ISM — donat kartasi\n/gemini KALIT — Google bilan pro rasmlar\n/pollinations KALIT [model] — Pollinations Pro rasmlar\n/cloudflare ID TOKEN — bepul AI rasmlar\n📷 Rasm + izoh <code>/art item dragon_fang 5</code> — rasmni almashtirish\n👑 To'liq boshqaruv: WebApp → Uy → «Admin panel»\n/rasmlar — barcha rasmlarni chizish\n/sozlamalar — holat va to'lov havolasi\n/stars — Telegram Stars yoqish/o'chirish\n/kanaluzish — to'lov kanalini uzish\n/yangilash — kodni GitHub'dan yangilash + menyular + xabar\n/menyu — menyularni qayta o'rnatish\n/stat — statistika\n/kutilayotgan — kutilayotgan to'lovlar\n/tasdiq ID — to'lovni qo'lda tasdiqlash\n/berish ID MIQDOR [gold|gems]\n/xabar matn — hammaga xabar\n\n💡 Humobot xabarini botga forward qilsangiz ham to'lov avtomatik tekshiriladi.");
            return true;
    }
    return false;
}

function on_my_chat_member(array $cm): void
{
    $chat = $cm['chat'];
    $by = (int)($cm['from']['id'] ?? 0);
    $status = $cm['new_chat_member']['status'] ?? '';
    if (!in_array($chat['type'], ['channel', 'supergroup', 'group'], true) || !is_admin($by)) return;
    $title = htmlspecialchars($chat['title'] ?? (string)$chat['id']);
    if (in_array($status, ['administrator', 'member'], true)) {
        meta_set('listen_chat_id', (int)$chat['id']);
        tg_send($by, "✅ <b>$title</b> to'lov kanali sifatida ulandi.\nEndi shu yerga tushgan Humobot xabarlari avtomatik tekshiriladi.\n\n" . admin_setup_hint());
    } elseif ((int)cfg('payment.listen_chat_id') === (int)$chat['id']) {
        meta_set('listen_chat_id', 0);
        tg_send($by, "⚠️ Bot <b>$title</b> dan chiqarildi — to'lov kanali uzildi.");
    }
}

/** Admin yuborgan rasmni o'yindagi rasm o'rniga qo'yish */
function admin_art_from_message(int $uid, array $m): void
{
    $cap = trim($m['caption'] ?? '');
    if (!preg_match('~^/art\s+(item|mon|loc|hero|chest|abil)\s+(.+?)(?:\s+([0-5]))?$~u', $cap, $mm)) {
        tg_send($uid, "📷 Rasmni o'yinga qo'yish uchun izoh yozing:\n<code>/art item dragon_fang 5</code> — qurol (kamyoblik 0–5, yozilmasa hammasiga)\n<code>/art mon Bo'ri</code> — maxluq\n<code>/art loc orman</code> — jang foni\n<code>/art hero olov</code> · <code>/art chest royal</code> · <code>/art abil feniks</code>\n\n💡 Barcha nomlar va tayyor promptlar: WebApp → Admin panel → 🎨 Rasmlar");
        return;
    }
    $fileId = isset($m['photo']) ? end($m['photo'])['file_id'] : $m['document']['file_id'];
    $f = tg('getFile', ['file_id' => $fileId]);
    $path = $f['result']['file_path'] ?? null;
    if (!$path) { tg_send($uid, '❌ Faylni olib bo\'lmadi.'); return; }
    $bin = @file_get_contents('https://api.telegram.org/file/bot' . cfg('bot_token') . '/' . $path);
    try {
        $n = custom_art_save($mm[1], trim($mm[2]), isset($mm[3]) && $mm[3] !== '' ? (int)$mm[3] : -1, (string)$bin);
        tg_send($uid, "✅ Rasm saqlandi ($n ta variant). O'yinchilar darhol yangi rasmni ko'radi.", kb_webapp());
    } catch (GameError $e) {
        tg_send($uid, '❌ ' . $e->getMessage() . "\nNomni tekshiring: <code>{$mm[1]} {$mm[2]}</code>");
    }
}
