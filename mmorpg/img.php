<?php
// 🎨 Rasm beruvchi: keshdan beradi, bo'lmasa yaratadi (src/Images.php).
require __DIR__ . '/src/bootstrap.php';

$k = (string)($_GET['k'] ?? '');
$id = (string)($_GET['id'] ?? '');
$r = max(0, min(5, (int)($_GET['r'] ?? 0)));

$spec = image_spec($k, $id, $r);
if (!$spec) { http_response_code(404); exit; }

$custom = custom_art_file($k, $id, $r);
$file = is_file($custom) ? $custom : image_file($k, $id, $r);
if (!is_file($file)) {
    @set_time_limit(120);
    $err = null;
    $file = image_make($k, $id, $r, $err);
    if (!$file) {
        // Google xato bersa yoki limit tugasa — vaqtincha bepul manbadan
        [$prompt, $w, $h] = $spec;
        header('Cache-Control: no-store');
        header('Location: https://image.pollinations.ai/prompt/' . rawurlencode($prompt) . "?width=$w&height=$h&seed=" . (abs(crc32("$k|$id|$r")) % 1000000) . '&nologo=true&model=flux', true, 302);
        exit;
    }
}
header('Content-Type: image/jpeg');
header('Cache-Control: public, max-age=2592000, immutable');
header('Content-Length: ' . filesize($file));
readfile($file);
