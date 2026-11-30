<?php
// Ichki: /yangilash dan keyingi bosqich (kalit bilan himoyalangan).
require __DIR__ . '/src/bootstrap.php';
if (!hash_equals((string)cfg('admin_key'), (string)($_GET['key'] ?? ''))) {
    http_response_code(403);
    exit('forbidden');
}
if (($_GET['action'] ?? '') === 'post_update') {
    respond_early('started');
    post_update((int)($_GET['chat'] ?? 0));
    exit;
}
header('Content-Type: application/json; charset=utf-8');
echo json_encode(auto_install(), JSON_UNESCAPED_UNICODE);
