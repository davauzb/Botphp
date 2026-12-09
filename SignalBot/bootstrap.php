<?php
require_once __DIR__ . '/lib/Engine.php';
require_once __DIR__ . '/lib/Telegram.php';

function app_config(): array
{
    $f = __DIR__ . '/config.php';
    if (!is_file($f)) $f = __DIR__ . '/config.example.php';
    return require $f;
}

/** Signal xabari (Telegram HTML). */
function signal_message(Engine $e, array $s): string
{
    $sym = $s['symbol']; $L = $s['dir'] === 'long'; $p = $s['prob'] ?? [];
    $pips = fn($a, $b) => round(abs($a - $b) / $e->sym($sym)['pip'], 1);
    $f = fn($v) => $e->fmt($sym, (float)$v);
    $t = ($L ? '🟢 <b>BUY</b>' : '🔴 <b>SELL</b>') . " <b>$sym</b> · {$s['tf']} · ball <b>{$s['score']}</b>/100 · #{$s['id']}\n\n"
       . "Kirish: <code>{$f($s['entry'])}</code>\n"
       . "SL: <code>{$f($s['sl'])}</code> ({$pips($s['entry'], $s['sl'])} pips)\n"
       . "TP1: <code>{$f($s['tp1'])}</code> · TP2: <code>{$f($s['tp2'])}</code> · TP3: <code>{$f($s['tp3'])}</code>\n\n";
    if (!empty($p['n'])) {
        $t .= "📊 <b>Tarixiy test</b> (strategiya ko'rmagan davr, n={$p['n']}):\n"
            . "• Foydada yopilgan: <b>{$p['win_rate']}%</b> (95% ishonch bilan kamida {$p['win_rate_low']}%)\n"
            . "• TP1 ga yetgan: {$p['tp1_rate']}%\n"
            . "• O'rtacha natija: " . sprintf('%+.2f', $p['avg_r']) . "R" . ($p['pf'] ? " · PF {$p['pf']}" : '') . "\n";
        if (!empty($p['note'])) $t .= "• ⚠️ " . htmlspecialchars($p["note"]) . "\n";
    }
    $t .= "\nTP1 dan keyin SL ni kirish narxiga ko'chiring.\n"
        . "⚠️ <i>Kafolat yo'q. Bu moliyaviy maslahat emas. Bitta savdoda balansning 1–2% dan ortig'ini xavfga qo'ymang.</i>";
    return $t;
}

function update_message(Engine $e, array $s): string
{
    $sym = $s['symbol']; $id = $s['id']; $r = sprintf('%+.2fR', $s['r']);
    return match ($s['status']) {
        'sl' => "❌ <b>$sym #$id — SL urildi.</b> Natija: $r. Zarar — savdoning bir qismi.",
        'tp1_be' => "➖ <b>$sym #$id — zararsizlikda yopildi</b> (TP1 olingan edi). Natija: $r",
        'tp2_trail' => "✅ <b>$sym #$id — TP2 dan keyin TP1 da yopildi.</b> Natija: $r",
        'tp3' => "🏆 <b>$sym #$id — TP3 urildi!</b> Natija: $r",
        'expired' => "⏱ <b>$sym #$id — muddat tugadi</b>, bozor narxida yopildi. Natija: $r",
        default => match ((int)$s['hit']) {
            1 => "✅ <b>$sym #$id — TP1 urildi.</b> 50% yoping, SL ni kirish narxiga ({$e->fmt($sym, $s['entry'])}) ko'chiring.",
            2 => "✅✅ <b>$sym #$id — TP2 urildi.</b> 30% yoping, SL ni TP1 ga ko'chiring.",
            default => "ℹ️ $sym #$id yangilandi",
        },
    };
}
