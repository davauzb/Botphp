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
    if ((string)(cfg('gemini_key') ?: meta_get('gemini_key', '')) !== '') return 'gemini';
    if (meta_get('cf_account') && meta_get('cf_token')) return 'cloudflare';
    if (meta_get('poll_key')) return 'pollinations_pro';
    return 'pollinations';
}

/** ☁️ Cloudflare Workers AI (bepul kunlik limit, FLUX modeli) */
function cloudflare_image(string $prompt, ?string &$err = null): ?string
{
    $acc = (string)meta_get('cf_account');
    $model = (string)meta_get('cf_model', '@cf/black-forest-labs/flux-1-schnell');
    $ch = curl_init("https://api.cloudflare.com/client/v4/accounts/$acc/ai/run/$model");
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_POST => true, CURLOPT_TIMEOUT => 90,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . meta_get('cf_token')],
        CURLOPT_POSTFIELDS => json_encode(['prompt' => mb_substr($prompt, 0, 2000), 'steps' => 8])]);
    $res = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $type = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
    curl_close($ch);
    if ($code === 200 && strpos($type, 'image/') === 0) return $res;
    $j = json_decode((string)$res, true);
    if ($code === 200 && !empty($j['result']['image'])) return base64_decode($j['result']['image']);
    $err = "Cloudflare HTTP $code: " . ($j['errors'][0]['message'] ?? 'javob yo\'q');
    return null;
}

// ---------- 🖼 Admin yuklagan rasmlar (eng yuqori ustuvorlik) ----------
function art_slug(string $s): string
{
    return trim(preg_replace('/[^a-z0-9]+/', '_', str_replace(["'", 'ʻ', 'ʼ', '`', '’'], '', mb_strtolower($s))), '_');
}
function custom_art_file(string $k, string $id, int $r): string
{
    return ROOT . '/data/art/' . $k . '_' . art_slug($id) . '_' . $r . '.jpg';
}
/** $r = -1 bo'lsa barcha kamyobliklarga (0..5) qo'yiladi */
function custom_art_save(string $k, string $id, int $r, string $bin): int
{
    if (!image_spec($k, $id, max(0, $r))) throw new GameError('Bunday rasm turi yo\'q.');
    [, $w, $h] = image_spec($k, $id, max(0, $r));
    $jpg = image_to_jpeg($bin, $w, $h);
    if (strlen($jpg) < 500) throw new GameError('Rasm o\'qilmadi.');
    if (!is_dir(ROOT . '/data/art')) @mkdir(ROOT . '/data/art', 0775, true);
    $rs = $r < 0 ? ($k === 'item' ? [0, 1, 2, 3, 4, 5] : [art_default_r($k, $id)]) : [$r];
    foreach ($rs as $rr) file_put_contents(custom_art_file($k, $id, $rr), $jpg);
    meta_set('art_ver', (string)((int)meta_get('art_ver', '0') + 1));
    return count($rs);
}
function art_default_r(string $k, string $id): int
{
    if ($k === 'abil') return ABILITIES[$id][2] ?? 0;
    if ($k === 'chest') return $id === 'royal' ? 3 : ($id === 'crystal' ? 2 : 0);
    if ($k === 'mon') { foreach (LOCATIONS as $l) if ($l[5] === $id) return 3; }
    return 0;
}

/** Admin panel uchun barcha rasmlar ro'yxati: joriy manba va tayyor prompt bilan */
function art_catalog(): array
{
    $out = [];
    foreach (image_all() as [$k, $id, $r]) {
        $src = is_file(custom_art_file($k, $id, $r)) ? 'custom' : (is_file(image_file($k, $id, $r)) ? 'ai' : (isset(art_manifest()["$k|$id|$r"]) ? 'svg' : 'auto'));
        $name = $k === 'item' ? ITEMS[$id][1] . ' · ' . RARITIES[$r]['name'] : ($k === 'abil' ? ABILITIES[$id][0] : ($k === 'loc' ? LOCATIONS[$id][0] : ($k === 'chest' ? CHESTS[$id][0] : ($k === 'hero' ? ELEMENTS[$id]['name'] . ' qahramon' : $id))));
        $out[] = ['k' => $k, 'id' => $id, 'r' => $r, 'name' => $name, 'src' => $src, 'url' => img_url($k, $id, $r), 'prompt' => image_spec($k, $id, $r)[0]];
    }
    return $out;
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
    $prov = image_provider();
    $bin = $prov === 'gemini' ? gemini_image($prompt, $ar, $err) : ($prov === 'cloudflare' ? cloudflare_image($prompt, $err) : null);
    if ($bin === null && ($prov === 'pollinations' || $prov === 'pollinations_pro')) $bin = pollinations_image($prompt, $w, $h, abs(crc32("$k|$id|$r")) % 1000000, $err);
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

/**
 * 🌸 Pollinations. Kalit bo'lsa (enter.pollinations.ai) — logosiz, limitsiz, barcha modellar.
 * Avval yangi gen.pollinations.ai API, ishlamasa — klassik image.pollinations.ai.
 * Kalit Authorization: Bearer sarlavhasida yuboriladi (URL'ga yozilmaydi).
 */
function pollinations_image(string $prompt, int $w, int $h, int $seed, ?string &$err = null): ?string
{
    $key = (string)meta_get('poll_key', '');
    $model = (string)meta_get('poll_model', 'flux');
    $q = http_build_query(['width' => $w, 'height' => $h, 'seed' => $seed, 'model' => $model, 'nologo' => 'true', 'enhance' => 'false', 'safe' => 'false']);
    $p = rawurlencode(mb_substr($prompt, 0, 1500));
    $urls = $key ? ["https://gen.pollinations.ai/image/$p?$q", "https://image.pollinations.ai/prompt/$p?$q"] : ["https://image.pollinations.ai/prompt/$p?$q"];
    $errs = [];
    foreach ($urls as $url) {
        $ch = curl_init($url);
        $hdr = ['User-Agent: botphp-mmorpg', 'Accept: image/*'];
        if ($key) $hdr[] = 'Authorization: Bearer ' . $key;
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 120, CURLOPT_HTTPHEADER => $hdr]);
        $bin = curl_exec($ch);
        $type = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($code === 200 && $bin && strlen($bin) > 2000 && strpos($type, 'image/') === 0) return $bin;
        $msg = '';
        if ($bin && strpos($type, 'json') !== false) { $j = json_decode($bin, true); $msg = $j['error']['message'] ?? $j['error'] ?? $j['message'] ?? ''; if (is_array($msg)) $msg = json_encode($msg); }
        elseif ($bin && strlen($bin) < 400) $msg = trim(strip_tags($bin));
        $errs[] = parse_url($url, PHP_URL_HOST) . " HTTP $code" . ($msg ? ": $msg" : '');
    }
    $err = 'Pollinations — ' . implode(' | ', $errs);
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
    $msg = $chatId ? tg_send($chatId, "🎨 Rasmlar chizilmoqda: 0 / $total\nManba: " . ['gemini' => 'Google Gemini', 'cloudflare' => 'Cloudflare FLUX', 'pollinations_pro' => 'Pollinations Pro (' . meta_get('poll_model', 'flux') . ')', 'pollinations' => 'pollinations.ai'][image_provider()]) : null;
    meta_set('art_job', json_encode(['total' => $total, 'done' => 0, 'ok' => 0, 'fail' => 0, 'at' => time(), 'running' => true]));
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
        if ($i % 5 === 4) meta_set('art_job', json_encode(['total' => $total, 'done' => $i + 1, 'ok' => $ok, 'fail' => $fail, 'at' => time(), 'running' => true, 'err' => $lastErr]));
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
    meta_set('art_job', json_encode(['total' => $total, 'done' => $total, 'ok' => $ok, 'fail' => $fail, 'at' => time(), 'running' => false, 'err' => $lastErr]));
    if ($chatId) tg_send($chatId, $text, kb_webapp('🎮 O\'yinda ko\'rish'));
}
