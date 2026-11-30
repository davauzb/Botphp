<?php
// 🎨 Rasm generatsiyasi: ochiq va bepul pollinations.ai (FLUX modeli).
// Birinchi so'rovda rasm yaratiladi va data/img/ ga keshlanadi, keyin tezkor beriladi.
require __DIR__ . '/src/bootstrap.php';

$k = (string)($_GET['k'] ?? '');
$id = (string)($_GET['id'] ?? '');
$r = max(0, min(5, (int)($_GET['r'] ?? 0)));

$style = 'dark fantasy trading card game art, highly detailed digital painting, dramatic cinematic lighting, centered subject, dark atmospheric background, no text, no letters, no watermark';
$w = 512; $h = 512;
switch ($k) {
    case 'item':
        if (!isset(ITEMS[$id])) { http_response_code(404); exit; }
        $subject = ITEMS[$id][4] . ', game item icon, ' . RARITIES[$r]['art'];
        break;
    case 'abil':
        if (!isset(ABILITIES[$id])) { http_response_code(404); exit; }
        $subject = 'mysterious magic ability: ' . ABILITIES[$id][5] . ', arcane symbol, ' . RARITIES[ABILITIES[$id][2]]['art'];
        break;
    case 'mon':
        if (!isset(MONSTER_ART[$id])) { http_response_code(404); exit; }
        $subject = MONSTER_ART[$id] . ', menacing monster portrait' . ($r >= 3 ? ', epic boss, huge, glowing eyes' : '');
        break;
    case 'loc':
        if (!isset(LOCATIONS[$id])) { http_response_code(404); exit; }
        $subject = LOCATIONS[$id][6] . ', wide landscape, game location';
        $w = 768; $h = 432;
        break;
    case 'hero':
        if (!isset(ELEMENTS[$id])) { http_response_code(404); exit; }
        $subject = 'portrait of a hooded hero, ' . ELEMENTS[$id]['art'] . ', glowing mystical mark on hand';
        break;
    case 'chest':
        if (!isset(CHESTS[$id])) { http_response_code(404); exit; }
        $subject = CHESTS[$id][4] . ', glowing light from inside, ' . RARITIES[$r]['art'];
        break;
    default:
        http_response_code(404); exit;
}

$prompt = "$subject, $style";
$seed = abs(crc32("$k|$id|$r")) % 1000000;
$remote = 'https://image.pollinations.ai/prompt/' . rawurlencode($prompt) .
    "?width=$w&height=$h&seed=$seed&nologo=true&model=" . rawurlencode((string)cfg('images.model', 'flux'));

$dir = ROOT . '/data/img';
$file = $dir . '/' . md5("$k|$id|$r|$w") . '.jpg';
if (!cfg('images.cache', true)) { header('Location: ' . $remote, true, 302); exit; }

if (!is_file($file)) {
    if (!is_dir($dir)) @mkdir($dir, 0775, true);
    $ch = curl_init($remote);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 60, CURLOPT_USERAGENT => 'botphp-mmorpg']);
    $bin = curl_exec($ch);
    $type = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code === 200 && $bin && strlen($bin) > 2000 && strpos($type, 'image/') === 0) {
        file_put_contents($file . '.tmp', $bin);
        rename($file . '.tmp', $file);
    } else {
        header('Location: ' . $remote, true, 302); // server yuklay olmasa — brauzer to'g'ridan-to'g'ri oladi
        exit;
    }
}
header('Content-Type: image/jpeg');
header('Cache-Control: public, max-age=2592000, immutable');
header('Content-Length: ' . filesize($file));
readfile($file);
