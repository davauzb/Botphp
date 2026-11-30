<?php
// 💳 Avtomatik to'lov webhook'i — Humobot yoki boshqa botlaringiz shu manzilga yuboradi.
//
//  POST https://sayt.uz/mmorpg/pay.php?secret=PAY_SECRET
//    text=<Humobot xabarining to'liq matni>        (summa o'zi ajratib olinadi)
//    yoki amount=10037                              (so'mda, butun son)
//    ixtiyoriy: id=<to'lovning noyob ID si>         (takroriy hisoblashning oldini oladi)
//  JSON body ham qabul qilinadi: {"secret":"...","text":"..."} yoki {"amount":10037,"id":"..."}
//  Sarlavha orqali ham bo'ladi: X-Pay-Secret: PAY_SECRET
require __DIR__ . '/src/bootstrap.php';
header('Content-Type: application/json; charset=utf-8');

$body = file_get_contents('php://input');
$json = json_decode($body, true);
$in = array_merge($_GET, $_POST, is_array($json) ? $json : []);
$secret = $_SERVER['HTTP_X_PAY_SECRET'] ?? ($in['secret'] ?? '');

if (!hash_equals((string)cfg('payment.secret'), (string)$secret)) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'error' => 'bad secret']);
    exit;
}
$text = (string)($in['text'] ?? $in['message'] ?? ($json ? '' : $body));
$amount = isset($in['amount']) ? (int)preg_replace('/\D/', '', explode('.', (string)$in['amount'])[0]) : null;
$res = pay_ingest('http', $text, $amount ?: null, (string)($in['id'] ?? ''));
echo json_encode($res, JSON_UNESCAPED_UNICODE);
