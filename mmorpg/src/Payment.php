<?php
// 💳 Donat: karta orqali avtomatik to'lov (Humobot xabarlari) + Telegram Stars.
//
// Qanday ishlaydi:
//  1. O'yinchi paket tanlaydi -> unga NOYOB summa beriladi (masalan 10 000 emas, 10 037 so'm).
//  2. U kartaga aynan shu summani o'tkazadi.
//  3. Humobot "+10 037.00 UZS" xabarini yuboradi. Bu xabar bizga 2 yo'l bilan yetadi:
//       a) Humobot/forward bot xabarni kanal/guruhga tashlaydi (bot u yerda admin) — payment.listen_chat_id
//       b) Boshqa botingiz/skriptingiz pay.php ga POST qiladi (text yoki amount bilan)
//     Admin xabarni botga shunchaki forward qilsa ham ishlaydi.
//  4. Summa bo'yicha kutilayotgan hisob topiladi va kristallar avtomatik qo'shiladi.

/** To'lov xabaridan KIRIM summasini ajratib olish (balansni emas) */
function pay_parse_amount(string $text): ?int
{
    $t = str_replace(["\xc2\xa0", "\u{202F}"], ' ', $text);
    // chiqim xabarlarini o'tkazib yuboramiz
    if (preg_match('/(➖|списан|spisan|chiqim|oplata|оплата|pokupka|покупка|snyat|снят)/iu', $t) && !preg_match('/(➕|пополн|popoln|kirim|to.?ldir|зачисл|zachisl|perevod na kartu|p2p.*➕)/iu', $t)) return null;
    $num = '(\d{1,3}(?:[ ,.]\d{3})+|\d+)(?:[.,](\d{1,2}))?';
    $pats = [
        '/(?:➕|\+)\s*' . $num . '/u',
        '/(?:пополнение|popolnenie|kirim|to.?ldirish|зачисление|zachislenie|поступление|tushum|o.?tkazma|perevod)[^\d]{0,40}' . $num . '/iu',
        '/' . $num . '\s*(?:UZS|so.?m|сум|sum)\b/iu',
    ];
    foreach ($pats as $re) {
        if (preg_match($re, $t, $m)) {
            $int = (int)preg_replace('/\D/', '', $m[1]);
            if ($int > 0) return $int;
        }
    }
    return null;
}

function invoice_expire(): void
{
    q("UPDATE invoices SET status='expired' WHERE status='pending' AND method='card' AND created_at<?", [time() - (int)cfg('payment.invoice_ttl', 900)]);
}

function invoice_create(int $pid, string $pkg): array
{
    if (!isset(GEM_PACKS[$pkg])) throw new GameError('Paket topilmadi.');
    if (!cfg('payment.card_number')) throw new GameError('Karta orqali to\'lov hali sozlanmagan.');
    invoice_expire();
    return tx(function () use ($pid, $pkg) {
        q("UPDATE invoices SET status='cancelled' WHERE player_id=? AND status='pending' AND method='card'", [$pid]);
        $base = GEM_PACKS[$pkg]['sum'];
        $used = array_map('intval', array_column(rows("SELECT amount FROM invoices WHERE status='pending' AND method='card' AND base=?", [$base]), 'amount'));
        $amount = 0;
        for ($i = 0; $i < 200; $i++) {
            $try = $base + mt_rand(1, 999);
            if (!in_array($try, $used, true)) { $amount = $try; break; }
        }
        if (!$amount) throw new GameError('Hozir navbat ko\'p, 1 daqiqadan keyin urinib ko\'ring.');
        q('INSERT INTO invoices(player_id,pkg,method,base,amount,gems,created_at) VALUES(?,?,?,?,?,?,?)',
            [$pid, $pkg, 'card', $base, $amount, GEM_PACKS[$pkg]['gems'], time()]);
        return invoice_public(row('SELECT * FROM invoices WHERE id=?', [db()->lastInsertId()]));
    });
}

function invoice_public(?array $i): ?array
{
    if (!$i) return null;
    $ttl = (int)cfg('payment.invoice_ttl', 900);
    return ['id' => (int)$i['id'], 'amount' => (int)$i['amount'], 'gems' => (int)$i['gems'], 'status' => $i['status'],
        'expires_in' => max(0, (int)$i['created_at'] + $ttl - time()),
        'card' => cfg('payment.card_number'), 'holder' => cfg('payment.card_holder')];
}

function invoice_current(int $pid): ?array
{
    invoice_expire();
    return invoice_public(row("SELECT * FROM invoices WHERE player_id=? AND method='card' AND status IN('pending','paid') AND created_at>? ORDER BY id DESC LIMIT 1",
        [$pid, time() - (int)cfg('payment.invoice_ttl', 900) - 600]));
}

/** Kristallarni hisobga qo'shish (barcha to'lov usullari uchun yagona joy) */
function invoice_complete(int $invoiceId, string $ref = ''): bool
{
    $done = tx(function () use ($invoiceId, $ref) {
        $i = row('SELECT * FROM invoices WHERE id=?', [$invoiceId]);
        if (!$i || $i['status'] === 'paid') return null;
        q("UPDATE invoices SET status='paid', paid_at=?, ref=? WHERE id=?", [time(), $ref, $invoiceId]);
        q('UPDATE players SET gems=gems+?, donated=donated+? WHERE id=?', [$i['gems'], $i['method'] === 'card' ? $i['amount'] : 0, $i['player_id']]);
        return $i;
    });
    if (!$done) return false;
    $unit = $done['method'] === 'stars' ? ' ⭐' : " so'm";
    tg_send($done['player_id'], "✅ <b>To'lov qabul qilindi!</b>\n\n💎 +{$done['gems']} kristall hisobingizga qo'shildi.\nRahmat! 🌑", kb_webapp('🛒 Do\'konga o\'tish'));
    $p = player_get((int)$done['player_id']);
    $msg = "💳 <b>Yangi donat</b>\n👤 " . htmlspecialchars((string)$p['name']) . " (<code>{$p['id']}</code>)\n💰 " . number_format((int)$done['amount'], 0, '.', ' ') . "$unit → 💎 {$done['gems']}";
    foreach ((array)cfg('admins', []) as $a) tg_send($a, $msg);
    $log = (int)cfg('payment.log_chat_id', 0);
    if ($log) tg_send($log, $msg);
    return true;
}

/**
 * Har qanday manbadan kelgan to'lov xabarini qayta ishlash.
 * @return array ['ok'=>bool, 'amount'=>int|null, 'invoice'=>int|null, 'msg'=>string]
 */
function pay_ingest(string $source, string $text, ?int $amount = null, string $uniq = ''): array
{
    if ($amount === null) $amount = pay_parse_amount($text);
    if (!$amount) return ['ok' => false, 'amount' => null, 'invoice' => null, 'msg' => 'Summa topilmadi'];
    $uniq = $uniq !== '' ? $source . ':' . $uniq : $source . ':' . sha1($text . '|' . $amount);
    try {
        q('INSERT INTO payments_raw(source,uniq,text,amount,at) VALUES(?,?,?,?,?)', [$source, $uniq, mb_substr($text, 0, 2000), $amount, time()]);
    } catch (PDOException $e) {
        return ['ok' => false, 'amount' => $amount, 'invoice' => null, 'msg' => 'Bu to\'lov avval qayta ishlangan'];
    }
    $rawId = (int)db()->lastInsertId();
    $inv = row("SELECT * FROM invoices WHERE status='pending' AND method='card' AND amount=? AND created_at>? ORDER BY id LIMIT 1",
        [$amount, time() - (int)cfg('payment.invoice_ttl', 900) - 300]);
    if (!$inv) {
        foreach ((array)cfg('admins', []) as $a)
            tg_send($a, "⚠️ To'lov keldi, lekin mos hisob topilmadi: <b>" . number_format($amount, 0, '.', ' ') . " so'm</b>\nQo'lda tasdiqlash: <code>/tasdiq ID_RAQAM</code>");
        return ['ok' => false, 'amount' => $amount, 'invoice' => null, 'msg' => 'Mos hisob topilmadi'];
    }
    q('UPDATE payments_raw SET invoice_id=? WHERE id=?', [$inv['id'], $rawId]);
    invoice_complete((int)$inv['id'], 'raw:' . $rawId);
    return ['ok' => true, 'amount' => $amount, 'invoice' => (int)$inv['id'], 'msg' => 'To\'landi'];
}

// ===================== ⭐ Telegram Stars =====================

function stars_link(int $pid, string $pkg): string
{
    if (!cfg('payment.stars_enabled', true)) throw new GameError('Stars o\'chirilgan.');
    if (!isset(GEM_PACKS[$pkg])) throw new GameError('Paket topilmadi.');
    $pk = GEM_PACKS[$pkg];
    q('INSERT INTO invoices(player_id,pkg,method,base,amount,gems,created_at) VALUES(?,?,?,?,?,?,?)',
        [$pid, $pkg, 'stars', $pk['stars'], $pk['stars'], $pk['gems'], time()]);
    $id = (int)db()->lastInsertId();
    $r = tg('createInvoiceLink', [
        'title' => "💎 {$pk['gems']} kristall",
        'description' => "Soyalar Dunyosi uchun {$pk['gems']} kristall",
        'payload' => 'inv:' . $id,
        'currency' => 'XTR',
        'prices' => [['label' => "{$pk['gems']} kristall", 'amount' => $pk['stars']]],
    ]);
    if (empty($r['ok'])) throw new GameError('To\'lov havolasini yaratib bo\'lmadi.');
    return $r['result'];
}

function stars_precheckout(array $pq): void
{
    $ok = false;
    if (preg_match('/^inv:(\d+)$/', $pq['invoice_payload'] ?? '', $m)) {
        $i = row('SELECT * FROM invoices WHERE id=?', [(int)$m[1]]);
        $ok = $i && $i['status'] === 'pending' && (int)$i['amount'] === (int)$pq['total_amount'] && (int)$i['player_id'] === (int)$pq['from']['id'];
    }
    tg('answerPreCheckoutQuery', ['pre_checkout_query_id' => $pq['id'], 'ok' => $ok, 'error_message' => $ok ? null : 'Hisob eskirgan, qaytadan urinib ko\'ring.']);
}

function stars_success(array $sp): void
{
    if (preg_match('/^inv:(\d+)$/', $sp['invoice_payload'] ?? '', $m)) {
        invoice_complete((int)$m[1], 'tg:' . ($sp['telegram_payment_charge_id'] ?? ''));
    }
}
