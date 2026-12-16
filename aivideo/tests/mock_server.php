<?php
// Soxta Telegram + fal.ai server (faqat test uchun)
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$body = json_decode(file_get_contents('php://input'), true) ?? [];
$log = getenv('MOCK_LOG');
file_put_contents($log, json_encode(['m' => $_SERVER['REQUEST_METHOD'], 'uri' => $uri, 'auth' => $_SERVER['HTTP_AUTHORIZATION'] ?? '', 'body' => $body], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND);
header('Content-Type: application/json');
if (preg_match('~^/file/bot[^/]+/(.+)$~', $uri)) { header('Content-Type: image/jpeg'); echo "\xFF\xD8FAKEJPEG"; exit; }
if (preg_match('~^/bot[^/]+/(\w+)$~', $uri, $m)) {
    $res = match ($m[1]) {
        'getFile' => ['file_path' => 'photos/file_1.jpg'],
        'sendMessage' => ['message_id' => rand(100, 999)],
        default => true,
    };
    echo json_encode(['ok' => true, 'result' => $res]); exit;
}
$failMode = is_file(sys_get_temp_dir() . '/mock_fail');
if ($_SERVER['REQUEST_METHOD'] === 'POST' && str_starts_with($uri, '/fal-ai/')) {
    $id = 'req_' . substr(md5($uri . microtime()), 0, 6);
    $base = 'http://127.0.0.1:8099' . $uri . '/requests/' . $id;
    echo json_encode(['request_id' => $id, 'status_url' => $base . '/status', 'response_url' => $base]); exit;
}
if (str_ends_with($uri, '/status')) { echo json_encode(['status' => 'COMPLETED']); exit; }
if (str_contains($uri, '/requests/')) {
    if ($failMode) { http_response_code(422); echo json_encode(['detail' => 'content policy']); exit; }
    echo json_encode(['video' => ['url' => 'https://cdn.example/out.mp4']]); exit;
}
http_response_code(404); echo '{}';
