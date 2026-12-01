<?php
// 🚀 Shu manzilni brauzerda bir marta oching — bot o'zini o'zi sozlaydi.
require __DIR__ . '/src/bootstrap.php';
header('Content-Type: text/html; charset=utf-8');
$done = (bool)meta_get('installed');
$force = isset($_GET['key']) && hash_equals((string)cfg('admin_key'), (string)$_GET['key']);
$r = (!$done || $force) ? auto_install() : ['ok' => true, 'already' => true, 'bot' => cfg('bot_username'), 'base' => cfg('base_url')];
?><!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Soyalar Dunyosi</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0a12;color:#ece8ff;font:16px/1.5 system-ui,sans-serif;padding:16px}
.b{max-width:460px;background:#1a1729;border:1px solid #2f2948;border-radius:18px;padding:24px;text-align:center}a{color:#c79bff}.e{color:#ff6b81}</style></head><body><div class="b">
<?php if ($r['ok']): ?>
<div style="font-size:54px">🌑</div><h2>Bot ishlayapti!</h2>
<p><?= !empty($r['already']) ? 'Bot allaqachon sozlangan.' : 'Webhook, baza va menyular avtomatik sozlandi.' ?></p>
<p><a href="https://t.me/<?= htmlspecialchars((string)$r['bot']) ?>">@<?= htmlspecialchars((string)$r['bot']) ?></a> ga o'tib /start bosing.</p>
<p style="color:#9a93b8;font-size:14px">Qolgan sozlamalar (karta, to'lov kanali) botning o'zida: admin sifatida /admin yozing.</p>
<?php else: ?>
<div style="font-size:54px">⚠️</div><h2>Sozlab bo'lmadi</h2><p class="e"><?= htmlspecialchars($r['error']) ?></p>
<p style="color:#9a93b8;font-size:14px">config.php dagi tokenni tekshiring va sahifani yangilang.</p>
<?php endif; ?>
</div></body></html>
