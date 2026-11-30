<?php
// 🔄 /yangilash — kodni GitHub'dan yuklab olib, o'zini yangilaydi.
//  1. Repo zip arxivi yuklanadi (cfg update.repo / branch / subdir)
//  2. Fayllar ustidan yoziladi (config.php va data/ papkasi HECH QACHON tegilmaydi)
//  3. Yangi kod bilan install.php?action=post_update chaqiriladi:
//     migratsiyalar, komandalar, WebApp menyu tugmasi yangilanadi va barcha o'yinchilarga xabar yuboriladi.

const UPDATE_PROTECTED = ['config.php', 'data/'];

function updater_run(int $chatId): array
{
    $repo = cfg('update.repo');
    $branch = cfg('update.branch', 'main');
    $subdir = trim((string)cfg('update.subdir', ''), '/');
    if (!class_exists('ZipArchive')) throw new RuntimeException('PHP zip kengaytmasi o\'rnatilmagan.');

    $tmp = ROOT . '/data/tmp';
    if (!is_dir($tmp)) mkdir($tmp, 0775, true);
    $zipFile = $tmp . '/update.zip';

    $headers = ['User-Agent: botphp-updater', 'Accept: application/vnd.github+json'];
    if ($tok = cfg('update.github_token')) $headers[] = 'Authorization: Bearer ' . $tok;
    $ch = curl_init("https://api.github.com/repos/$repo/zipball/" . rawurlencode($branch));
    $fp = fopen($zipFile, 'wb');
    curl_setopt_array($ch, [CURLOPT_FILE => $fp, CURLOPT_FOLLOWLOCATION => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 120]);
    curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    fclose($fp);
    if ($code !== 200) throw new RuntimeException("GitHub'dan yuklab bo'lmadi (HTTP $code $err). Repo private bo'lsa github_token kiriting.");

    $res = updater_apply_zip($zipFile, $subdir);
    @unlink($zipFile);
    if (function_exists('opcache_reset')) @opcache_reset();

    // Yangi kod bilan post-update bosqichi (fon rejimida)
    $url = rtrim((string)cfg('base_url'), '/') . '/install.php?action=post_update&key=' . rawurlencode((string)cfg('admin_key')) . '&chat=' . $chatId . '&changed=' . $res['written'];
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 4, CURLOPT_NOSIGNAL => 1]);
    curl_exec($ch);
    curl_close($ch);
    return $res;
}

/** Arxivdan fayllarni o'rnatish (config.php va data/ himoyalangan) */
function updater_apply_zip(string $zipFile, string $subdir): array
{
    $zip = new ZipArchive();
    if ($zip->open($zipFile) !== true) throw new RuntimeException('Arxiv ochilmadi.');
    $root = explode('/', $zip->getNameIndex(0))[0] . '/';
    $prefix = $root . ($subdir !== '' ? $subdir . '/' : '');
    $found = false;
    $changed = [];
    for ($i = 0; $i < $zip->numFiles; $i++) {
        $name = $zip->getNameIndex($i);
        if (strpos($name, $prefix) !== 0 || substr($name, -1) === '/') continue;
        $rel = substr($name, strlen($prefix));
        if ($rel === '' || strpos($rel, '..') !== false) continue;
        $found = true;
        foreach (UPDATE_PROTECTED as $prot) {
            if ($rel === $prot || (substr($prot, -1) === '/' && strpos($rel, $prot) === 0)) continue 2;
        }
        $content = $zip->getFromIndex($i);
        $dest = ROOT . '/' . $rel;
        if (is_file($dest) && md5_file($dest) === md5($content)) continue;
        if (!is_dir(dirname($dest))) mkdir(dirname($dest), 0775, true);
        file_put_contents($dest . '.new', $content); // atomik yozish
        rename($dest . '.new', $dest);
        $changed[] = $rel;
    }
    $zip->close();
    if (!$found) throw new RuntimeException("Arxivda '$subdir' papkasi topilmadi.");
    return ['written' => count($changed), 'changed' => array_slice($changed, 0, 15)];
}

/** Yangilanishdan keyin YANGI kod bilan bajariladi */
function post_update(int $chatId, bool $broadcast = true): void
{
    db(); // migratsiyalar avtomatik
    $sync = tg_sync_menus();
    $ver = app_version();
    $prev = meta_get('version', '—');
    meta_set('version', $ver);
    meta_set('updated_at', time());
    $okMenu = !empty($sync['menu']['ok']) ? '✅' : '❌';
    if ($chatId) tg_send($chatId, "✅ <b>Kod yangilandi</b>\nVersiya: <b>$prev → $ver</b>\nBaza sxemasi: v" . meta_get('schema') . "\nMenyu/komandalar: $okMenu\n\n📣 O'yinchilarga xabar yuborilmoqda...");
    if (!$broadcast) return;
    $text = "🔄 <b>Soyalar Dunyosi yangilandi!</b> (v$ver)\n\n" . changelog_latest() . "\n\n👇 Yangi menyu bilan o'yinni oching:";
    $res = broadcast($text, kb_webapp("🎮 O'yinni ochish"));
    if ($chatId) tg_send($chatId, "📣 Xabar yuborildi: ✅ {$res['ok']} · 🚫 {$res['fail']}");
}

function changelog_latest(): string
{
    $c = @file_get_contents(ROOT . '/changelog.txt');
    if (!$c) return '✨ Yangi imkoniyatlar va tuzatishlar.';
    $blocks = preg_split("/\n\s*\n/", trim($c));
    return trim($blocks[0]);
}

/** Barcha o'yinchilarga xabar (Telegram limiti: ~25 xabar/soniya) */
function broadcast(string $text, array $extra = []): array
{
    $ok = 0;
    $fail = 0;
    $last = 0;
    while (true) {
        $ids = array_column(rows('SELECT id FROM players WHERE blocked=0 AND id>? ORDER BY id LIMIT 500', [$last]), 'id');
        if (!$ids) break;
        foreach ($ids as $id) {
            $last = (int)$id;
            $r = tg_send($id, $text, $extra);
            if (!empty($r['ok'])) $ok++;
            else {
                $fail++;
                if (($r['error_code'] ?? 0) === 403) q('UPDATE players SET blocked=1 WHERE id=?', [$id]);
                if (($r['error_code'] ?? 0) === 429) sleep((int)($r['parameters']['retry_after'] ?? 3));
            }
            usleep(40000);
        }
    }
    return ['ok' => $ok, 'fail' => $fail];
}
