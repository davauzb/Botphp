<?php
// 🎨 Rasm generatsiyasi.
//  • Google Gemini kaliti berilgan bo'lsa (admin: /gemini KALIT) — pro sifatli rasmlar Google orqali chiziladi
//  • aks holda — bepul pollinations.ai (FLUX)
// Har bir rasm bir marta yaratiladi va data/img/ ga saqlanadi. /rasmlar — hammasini qaytadan chizish.

const IMG_STYLE = 'premium dark fantasy mobile RPG trading card art, painterly digital illustration in the style of high-end gacha games, rich saturated colors, dramatic rim lighting, volumetric glow, crisp details, single centered subject, clean dark atmospheric background with subtle magical particles, no text, no letters, no logo, no watermark, no frame, no border';

/** [prompt, width, height, aspect] yoki null */
function image_spec(string $k, string $id, int $r): ?array
{
    $w = 512; $h = 512; $ar = '1:1';
    switch ($k) {
        case 'item':
            if (!isset(ITEMS[$id])) return null;
            $s = 'a single ' . ITEMS[$id][4] . ', game equipment item shown at a dynamic three-quarter angle, ' . RARITIES[$r]['art'];
            break;
        case 'abil':
            if (!isset(ABILITIES[$id])) return null;
            $s = 'mysterious magic ability emblem: ' . ABILITIES[$id][5] . ', glowing arcane sigil, ' . RARITIES[ABILITIES[$id][2]]['art'];
            $w = 768; $h = 432; $ar = '16:9';
            break;
        case 'mon':
            if (!isset(MONSTER_ART[$id])) return null;
            $s = MONSTER_ART[$id] . ', full body creature portrait, menacing pose facing the viewer' . ($r >= 3 ? ', colossal epic boss, glowing eyes, aura of power' : '');
            break;
        case 'loc':
            if (!isset(LOCATIONS[$id])) return null;
            $s = LOCATIONS[$id][6] . ', wide cinematic side-scrolling game background, flat ground in the lower third, depth and parallax layers, no characters';
            $w = 768; $h = 432; $ar = '16:9';
            break;
        case 'hero':
            if (!isset(ELEMENTS[$id])) return null;
            $s = 'heroic portrait of a young hooded adventurer, ' . ELEMENTS[$id]['art'] . ', glowing mystical mark on the hand, confident expression';
            break;
        case 'chest':
            if (!isset(CHESTS[$id])) return null;
            $s = CHESTS[$id][4] . ', lid slightly open with magical light pouring out, ' . RARITIES[$r]['art'];
            break;
        default:
            return null;
    }
    return ["$s, " . IMG_STYLE, $w, $h, $ar];
}

function image_ver(): string
{
    static $v = null;
    if ($v === null) $v = (string)meta_get('img_ver', '1');
    return $v;
}

function image_provider(): string
{
    return (string)(cfg('gemini_key') ?: meta_get('gemini_key', '')) !== '' ? 'gemini' : 'pollinations';
}

function image_file(string $k, string $id, int $r): string
{
    return ROOT . '/data/img/' . md5("$k|$id|$r|" . image_ver() . '|' . image_provider()) . '.jpg';
}

/** Rasmni yaratib keshga yozadi. Muvaffaqiyatli bo'lsa fayl yo'lini, aks holda null qaytaradi. $err ga sabab yoziladi. */
function image_make(string $k, string $id, int $r, ?string &$err = null): ?string
{
    $spec = image_spec($k, $id, $r);
    if (!$spec) { $err = 'not found'; return null; }
    $file = image_file($k, $id, $r);
    if (is_file($file)) return $file;
    if (!is_dir(dirname($file))) @mkdir(dirname($file), 0775, true);
    [$prompt, $w, $h, $ar] = $spec;
    $bin = image_provider() === 'gemini' ? gemini_image($prompt, $ar, $err) : null;
    if ($bin === null && image_provider() !== 'gemini') $bin = pollinations_image($prompt, $w, $h, abs(crc32("$k|$id|$r")) % 1000000, $err);
    if ($bin === null) return null;
    $bin = image_to_jpeg($bin, $w, $h);
    file_put_contents($file . '.tmp', $bin);
    rename($file . '.tmp', $file);
    return $file;
}

function gemini_key(): string
{
    return (string)(cfg('gemini_key') ?: meta_get('gemini_key', ''));
}

function gemini_image(string $prompt, string $aspect, ?string &$err = null): ?string
{
    // Avval ishlagan model, keyin boshqalari
    $models = array_unique(array_filter([(string)meta_get('gemini_model', ''), 'gemini-2.5-flash-image', 'gemini-3.1-flash-image', 'gemini-3-pro-image']));
    foreach ($models as $m) {
        $bin = gemini_image_model($m, $prompt, $aspect, $err);
        if ($bin !== null) { meta_set('gemini_model', $m); return $bin; }
        if (strpos((string)$err, 'HTTP 400') !== false && strpos((string)$err, 'API key') !== false) break;
    }
    return null;
}

function gemini_image_model(string $model, string $prompt, string $aspect, ?string &$err = null): ?string
{
    $ch = curl_init("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent");
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true, CURLOPT_POST => true, CURLOPT_TIMEOUT => 90,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'x-goog-api-key: ' . gemini_key()],
        CURLOPT_POSTFIELDS => json_encode([
            'contents' => [['parts' => [['text' => 'Generate an image: ' . $prompt]]]],
            'generationConfig' => ['responseModalities' => ['IMAGE'], 'imageConfig' => ['aspectRatio' => $aspect]],
        ]),
    ]);
    $res = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $cerr = curl_error($ch);
    curl_close($ch);
    $j = json_decode((string)$res, true);
    if ($code !== 200) {
        $err = "Google HTTP $code: " . ($j['error']['message'] ?? $cerr ?: 'javob yo\'q');
        return null;
    }
    foreach ($j['candidates'][0]['content']['parts'] ?? [] as $part) {
        $d = $part['inlineData']['data'] ?? $part['inline_data']['data'] ?? null;
        if ($d) return base64_decode($d);
    }
    $err = 'Google rasm qaytarmadi: ' . ($j['candidates'][0]['finishReason'] ?? json_encode($j['promptFeedback'] ?? ''));
    return null;
}

function pollinations_image(string $prompt, int $w, int $h, int $seed, ?string &$err = null): ?string
{
    $url = 'https://image.pollinations.ai/prompt/' . rawurlencode($prompt) . "?width=$w&height=$h&seed=$seed&nologo=true&model=flux";
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 60, CURLOPT_USERAGENT => 'botphp-mmorpg']);
    $bin = curl_exec($ch);
    $type = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code === 200 && $bin && strlen($bin) > 2000 && strpos($type, 'image/') === 0) return $bin;
    $err = "pollinations HTTP $code";
    return null;
}

/** Katta PNG'ni kichik JPEG'ga aylantirish (GD bo'lsa) — WebApp tez ochiladi */
function image_to_jpeg(string $bin, int $w, int $h): string
{
    if (!function_exists('imagecreatefromstring')) return $bin;
    $im = @imagecreatefromstring($bin);
    if (!$im) return $bin;
    $sw = imagesx($im); $sh = imagesy($im);
    $scale = max($w / $sw, $h / $sh);
    $cw = (int)round($w / $scale); $chh = (int)round($h / $scale);
    $out = imagecreatetruecolor($w, $h);
    imagecopyresampled($out, $im, 0, 0, (int)(($sw - $cw) / 2), (int)(($sh - $chh) / 2), $w, $h, $cw, $chh);
    ob_start();
    imagejpeg($out, null, 86);
    $jpg = ob_get_clean();
    imagedestroy($im); imagedestroy($out);
    return $jpg ?: $bin;
}

/** O'yindagi barcha rasmlar ro'yxati */
function image_all(): array
{
    $list = [];
    foreach (ELEMENTS as $id => $_) $list[] = ['hero', $id, 0];
    foreach (LOCATIONS as $id => $_) $list[] = ['loc', $id, 0];
    foreach (LOCATIONS as $l) { foreach ($l[4] as $m) $list[] = ['mon', $m, 0]; $list[] = ['mon', $l[5], 3]; }
    foreach (ABILITIES as $id => $a) $list[] = ['abil', $id, $a[2]];
    foreach (CHESTS as $id => $_) $list[] = ['chest', $id, $id === 'royal' ? 3 : ($id === 'crystal' ? 2 : 0)];
    foreach (ITEMS as $id => $_) for ($r = 0; $r <= 5; $r++) $list[] = ['item', $id, $r];
    return $list;
}

/** /rasmlar — barcha rasmlarni fon rejimida yaratish, admin'ga jarayon haqida xabar */
function image_generate_all(int $chatId): void
{
    $all = image_all();
    $total = count($all);
    $ok = $fail = $skip = 0;
    $lastErr = '';
    $t0 = time();
    $msg = tg_send($chatId, "🎨 Rasmlar chizilmoqda: 0 / $total\nManba: " . (image_provider() === 'gemini' ? 'Google Gemini' : 'pollinations.ai'));
    $mid = $msg['result']['message_id'] ?? 0;
    foreach ($all as $i => [$k, $id, $r]) {
        if (is_file(image_file($k, $id, $r))) { $skip++; continue; }
        $err = null;
        if (image_make($k, $id, $r, $err)) $ok++;
        else {
            $fail++;
            $lastErr = (string)$err;
            // Kvota tugagan bo'lsa to'xtatamiz
            if (preg_match('/HTTP (429|403|400)/', $lastErr) && $fail >= 3 && $ok === 0) break;
            if (strpos($lastErr, 'HTTP 429') !== false) sleep(20);
        }
        if ($mid && ($i % 10 === 9)) {
            tg('editMessageText', ['chat_id' => $chatId, 'message_id' => $mid,
                'text' => "🎨 Rasmlar chizilmoqda: " . ($i + 1) . " / $total\n✅ $ok · ⏭ $skip · ❌ $fail"]);
        }
        usleep(300000);
    }
    $min = max(1, (int)round((time() - $t0) / 60));
    $text = "🎨 <b>Tayyor!</b> ($min daq)\n✅ Yangi: $ok\n⏭ Avvaldan bor: $skip\n❌ Xato: $fail";
    if ($lastErr) $text .= "\n\nOxirgi xato: <code>" . htmlspecialchars(mb_substr($lastErr, 0, 300)) . '</code>';
    if ($fail && strpos($lastErr, '429') !== false) $text .= "\n\n⏳ Google limiti tugadi. Ertaga yana /rasmlar yuboring — tayyor rasmlar saqlanadi, faqat qolganlari chiziladi.";
    tg_send($chatId, $text, kb_webapp('🎮 O\'yinda ko\'rish'));
}
