<?php
// Ichki: /yangilash dan keyingi bosqich (kalit bilan himoyalangan).
require __DIR__ . '/src/bootstrap.php';
if (!hash_equals((string)cfg('admin_key'), (string)($_GET['key'] ?? ''))) {
    http_response_code(403);
    exit('forbidden');
}
$act = (string)($_GET['action'] ?? '');
$chat = (int)($_GET['chat'] ?? 0);
if ($act === 'gen_art') { respond_early('started'); image_generate_all($chat); exit; }
if ($act === 'broadcast') {
    respond_early('started');
    $r = broadcast((string)meta_get('broadcast_text', ''), kb_webapp());
    if ($chat) tg_send($chat, "📣 Xabar yuborildi: ✅ {$r['ok']} · 🚫 {$r['fail']}");
    exit;
}
if ($act === 'update') {
    respond_early('started');
    try { $r = updater_run($chat, (string)($_GET['arg'] ?? '')); if ($chat) tg_send($chat, "📦 {$r['written']} ta fayl yangilandi. ⚙️ Menyular va baza yangilanmoqda..."); }
    catch (Throwable $e) { if ($chat) tg_send($chat, '❌ Yangilash xatosi: ' . htmlspecialchars($e->getMessage())); }
    exit;
}
if ($act === 'post_update') {
    respond_early('started');
    post_update((int)($_GET['chat'] ?? 0));
    exit;
}
header('Content-Type: application/json; charset=utf-8');
echo json_encode(auto_install(), JSON_UNESCAPED_UNICODE);
