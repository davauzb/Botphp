<?php
declare(strict_types=1);

/**
 * Videoni Mini App ichida ko'rsatish uchun uzatadi (Range so'rovlari bilan — oldinga/orqaga o'tkazish ishlaydi).
 * Faqat api.php bergan imzolangan, muddati o'tmagan havola bilan ochiladi.
 */
require_once dirname(__DIR__) . '/src/bootstrap.php';
require_once dirname(__DIR__) . '/src/VideoLink.php';

$cfg = app_config();
$ep = (int)($_GET['e'] ?? 0);
$uid = (int)($_GET['u'] ?? 0);
$exp = (int)($_GET['x'] ?? 0);
$sig = (string)($_GET['s'] ?? '');
if (!VideoLink::verify($ep, $uid, $exp, $sig, (string)$cfg['stream_secret'])) {
    http_response_code(403);
    exit('Havola eskirgan. Ilovani qaytadan oching.');
}
$row = app_store()->episode($ep);
if (!$row || !VideoLink::safeName((string)$row['video_path'])) {
    http_response_code(404);
    exit;
}
$path = rtrim((string)$cfg['video_dir'], '/') . '/' . $row['video_path'];
if (!is_file($path)) {
    http_response_code(404);
    exit;
}

$size = filesize($path);
$start = 0;
$end = $size - 1;
if (isset($_SERVER['HTTP_RANGE']) && preg_match('/bytes=(\d*)-(\d*)/', $_SERVER['HTTP_RANGE'], $m)) {
    if ($m[1] === '' && $m[2] !== '') {          // oxirgi N bayt
        $start = max(0, $size - (int)$m[2]);
    } else {
        $start = (int)$m[1];
        if ($m[2] !== '') {
            $end = min((int)$m[2], $size - 1);
        }
    }
    if ($start > $end || $start >= $size) {
        http_response_code(416);
        header("Content-Range: bytes */{$size}");
        exit;
    }
    http_response_code(206);
    header("Content-Range: bytes {$start}-{$end}/{$size}");
}
$ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
header('Content-Type: ' . ($ext === 'webm' ? 'video/webm' : 'video/mp4'));
header('Accept-Ranges: bytes');
header('Content-Length: ' . ($end - $start + 1));
header('Content-Disposition: inline');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');

$fh = fopen($path, 'rb');
fseek($fh, $start);
$left = $end - $start + 1;
while ($left > 0 && !feof($fh) && !connection_aborted()) {
    $chunk = fread($fh, min(1 << 16, $left));
    if ($chunk === false) {
        break;
    }
    echo $chunk;
    $left -= strlen($chunk);
    flush();
}
fclose($fh);
