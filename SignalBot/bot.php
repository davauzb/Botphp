<?php
/** Telegram webhook: https://.../SignalBot/bot.php */
require __DIR__ . '/bootstrap.php';
$cfg = app_config(); $tg = new Telegram($cfg['bot_token']);
$u = json_decode(file_get_contents('php://input'), true) ?: [];
$msg = $u['message'] ?? null;
if (!$msg) exit;
$chat = (int)$msg['chat']['id']; $from = (int)($msg['from']['id'] ?? 0); $text = trim($msg['text'] ?? '');

if ($from !== (int)$cfg['owner_id']) { $tg->send($chat, "Bu shaxsiy bot. Sizning ID: <code>$from</code>"); exit; }

$kb = Telegram::webAppButton('📈 Signal paneli', $cfg['webapp_url']);
$e = new Engine($cfg);
switch (strtok($text, ' ')) {
    case '/start':
        $tg->send($chat, "Salom! Bu sizning shaxsiy signal botingiz.\n\n"
            . "• Har bir signalda tarixiy (haqiqiy) natija ko'rsatiladi — yutuq ham, zarar ham.\n"
            . "• /scan — hozir tekshirish\n• /stats — haqiqiy natijalar\n• /open — ochiq signallar\n\n"
            . "⚠️ Hech qanday strategiya 100% emas. Riskni nazorat qiling.", $kb);
        break;
    case '/scan':
        $r = $e->scan();
        foreach ($r['new'] as $s) $tg->send($chat, signal_message($e, $s), $kb);
        if (!$r['new']) $tg->send($chat, "Hozir shartlarga to'liq mos signal yo'q. Kutish ham — strategiyaning bir qismi.", $kb);
        foreach ($r['errors'] as $k => $v) $tg->send($chat, "⚠️ $k: " . htmlspecialchars($v));
        break;
    case '/stats':
        $st = $e->liveStats();
        $tg->send($chat, ($st['trades'] ?? 0) ? "📒 <b>Haqiqiy natijalar</b> (yopilgan {$st['trades']} ta)\n"
            . "Foyda: {$st['wins']} · Zarar: {$st['losses']} · Zararsiz: {$st['breakeven']}\n"
            . "Yutuq: {$st['win_rate']}% · Jami: " . sprintf('%+.2f', $st['total_r']) . "R\n"
            . "Max pasayish: {$st['max_dd_r']}R · Ketma-ket zarar: {$st['max_loss_streak']}"
            : "Hali yopilgan signal yo'q.", $kb);
        break;
    case '/open':
        $o = $e->db->signals('open');
        $tg->send($chat, $o ? implode("\n", array_map(fn($s) => "#{$s['id']} {$s['symbol']} " . strtoupper($s['dir']) . ' · ' . sprintf('%+.2fR', $s['r'] ?? 0), $o)) : "Ochiq signal yo'q.", $kb);
        break;
    default:
        $tg->send($chat, 'Panelni oching 👇', $kb);
}
