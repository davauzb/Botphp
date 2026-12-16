<?php
declare(strict_types=1);

/**
 * AI video Telegram bot: rasm/matn -> fal.ai -> video.
 */
final class App
{
    private array $c;
    private PDO $db;

    public function __construct(array $config)
    {
        $this->c = $config;
        $dir = dirname($config['db_path']);
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $this->db = new PDO('sqlite:' . $config['db_path']);
        $this->db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $this->db->exec('PRAGMA busy_timeout = 5000');
        $this->db->exec('CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY, name TEXT, credits INTEGER NOT NULL DEFAULT 0,
            state TEXT NOT NULL DEFAULT "{}", created_at INTEGER)');
        $this->db->exec('CREATE TABLE IF NOT EXISTS jobs (
            id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, chat_id INTEGER, model TEXT, mode TEXT,
            prompt TEXT, cost INTEGER, request_id TEXT, status_url TEXT, response_url TEXT,
            status TEXT, video_url TEXT, error TEXT, created_at INTEGER, updated_at INTEGER)');
    }

    // ───────────────────────────── Telegram update ─────────────────────────────

    public function handleUpdate(array $u): void
    {
        if (isset($u['callback_query'])) {
            $this->onCallback($u['callback_query']);
            return;
        }
        $m = $u['message'] ?? null;
        if (!$m || !isset($m['from'])) {
            return;
        }
        $chat = $m['chat']['id'];
        $uid  = $m['from']['id'];
        $user = $this->user($uid, trim(($m['from']['first_name'] ?? '') . ' ' . ($m['from']['last_name'] ?? '')));
        $st   = json_decode($user['state'], true) ?: [];
        $text = trim($m['text'] ?? '');

        // Rasm (photo yoki rasm-fayl)
        $fileId = null;
        if (!empty($m['photo'])) {
            $fileId = end($m['photo'])['file_id'];
        } elseif (isset($m['document']) && str_starts_with($m['document']['mime_type'] ?? '', 'image/')) {
            $fileId = $m['document']['file_id'];
        }
        if ($fileId) {
            $st = ['mode' => 'i2v', 'photo' => $fileId];
            $caption = trim($m['caption'] ?? '');
            if ($caption !== '') {
                $st['prompt'] = $caption;
                $this->askMotion($chat, $uid, $st);
            } else {
                $st['step'] = 'prompt';
                $this->saveState($uid, $st);
                $this->send($chat, "🖼 Rasm qabul qilindi!\n\nEndi videoda nima bo'lishini yozing (inglizcha yaxshiroq ishlaydi).\nMasalan: <i>the girl smiles and turns her head, wind in her hair</i>\n\nTavsifsiz davom etish uchun /skip bosing.");
            }
            return;
        }

        $cmd = strtolower(explode(' ', $text)[0]);
        $cmd = explode('@', $cmd)[0];

        switch (true) {
            case $cmd === '/start':
                $this->saveState($uid, []);
                $this->send($chat, "👋 Salom, <b>" . $this->h($user['name'] ?: 'do\'st') . "</b>!\n\n"
                    . "Men AI yordamida video yasayman 🎬\n\n"
                    . "• <b>Rasmdan video</b> — rasm yuboring, men uni jonlantiraman\n"
                    . "• <b>Matndan video</b> — nima kerakligini yozing, noldan video yarataman\n\n"
                    . "Kamera harakati (Dolly, Orbit, Crash Zoom, FPV...) va AI modelni tanlaysiz.\n\n"
                    . "💰 Balansingiz: <b>{$user['credits']}</b> kredit", $this->menu());
                return;
            case $cmd === '/help' || $text === '❓ Yordam':
                $this->send($chat, $this->helpText(), $this->menu());
                return;
            case $cmd === '/balance' || $text === '💰 Balans':
                $this->send($chat, "💰 Balansingiz: <b>{$user['credits']}</b> kredit\n🆔 ID: <code>{$uid}</code>\n\n" . $this->priceList());
                return;
            case $cmd === '/cancel' || $text === '❌ Bekor qilish':
                $this->saveState($uid, []);
                $this->send($chat, 'Bekor qilindi.', $this->menu());
                return;
            case $text === '🎬 Rasmdan video':
                $this->saveState($uid, []);
                $this->send($chat, '🖼 Menga rasm yuboring. Rasm ostiga (caption) tavsif ham yozishingiz mumkin.');
                return;
            case $text === '✍️ Matndan video':
                $this->saveState($uid, ['mode' => 't2v', 'step' => 'prompt']);
                $this->send($chat, "✍️ Videoni tasvirlab yozing (inglizcha yaxshiroq).\nMasalan: <i>a red sports car drifting on a wet neon street at night, cinematic</i>");
                return;
            case $cmd === '/add' && $this->isAdmin($uid):
                $p = preg_split('/\s+/', $text);
                if (count($p) !== 3 || !ctype_digit($p[1]) || !preg_match('/^-?\d+$/', $p[2])) {
                    $this->send($chat, 'Format: /add USER_ID SONI');
                    return;
                }
                $this->user((int)$p[1], '');
                $this->db->prepare('UPDATE users SET credits = MAX(0, credits + ?) WHERE id = ?')->execute([(int)$p[2], (int)$p[1]]);
                $this->send($chat, "✅ {$p[1]} ga {$p[2]} kredit qo'shildi. Hozir: " . $this->user((int)$p[1], '')['credits']);
                return;
            case $cmd === '/stats' && $this->isAdmin($uid):
                $q = fn(string $s) => $this->db->query($s)->fetchColumn();
                $this->send($chat, "📊 Foydalanuvchilar: " . $q('SELECT COUNT(*) FROM users')
                    . "\n🎬 Videolar (tayyor): " . $q("SELECT COUNT(*) FROM jobs WHERE status='done'")
                    . "\n⏳ Jarayonda: " . $q("SELECT COUNT(*) FROM jobs WHERE status='queued'")
                    . "\n⚠️ Xato: " . $q("SELECT COUNT(*) FROM jobs WHERE status='failed'"));
                return;
        }

        if (($st['step'] ?? '') === 'prompt') {
            if ($cmd === '/skip') {
                if (($st['mode'] ?? '') !== 'i2v') {
                    $this->send($chat, 'Matndan video uchun tavsif yozish shart 🙂');
                    return;
                }
                $st['prompt'] = '';
            } elseif ($text === '') {
                $this->send($chat, 'Iltimos, tavsifni matn ko\'rinishida yozing.');
                return;
            } else {
                $st['prompt'] = mb_substr($text, 0, 1500);
            }
            if ($st['mode'] === 't2v') {
                $st['step'] = 'aspect';
                $this->saveState($uid, $st);
                $this->send($chat, '📐 Video formatini tanlang:', ['inline_keyboard' => [[
                    ['text' => '📱 9:16 (Reels/TikTok)', 'callback_data' => 'ar:9:16'],
                    ['text' => '🖥 16:9 (YouTube)', 'callback_data' => 'ar:16:9'],
                ], [
                    ['text' => '⬛ 1:1 (Kvadrat)', 'callback_data' => 'ar:1:1'],
                ]]]);
            } else {
                $this->askMotion($chat, $uid, $st);
            }
            return;
        }

        $this->send($chat, "Rasm yuboring yoki menyudan tanlang 👇", $this->menu());
    }

    private function onCallback(array $q): void
    {
        $this->tg('answerCallbackQuery', ['callback_query_id' => $q['id']]);
        $data = $q['data'] ?? '';
        $uid  = $q['from']['id'];
        $chat = $q['message']['chat']['id'] ?? $uid;
        $msg  = $q['message']['message_id'] ?? null;
        $user = $this->user($uid, '');
        $st   = json_decode($user['state'], true) ?: [];

        if ($data === 'cancel') {
            $this->saveState($uid, []);
            $this->edit($chat, $msg, '❌ Bekor qilindi.');
            return;
        }
        if (empty($st['mode'])) {
            $this->edit($chat, $msg, '⌛ Bu so\'rov eskirgan. Yangidan boshlang: rasm yuboring yoki menyudan tanlang.');
            return;
        }

        [$kind, $val] = array_pad(explode(':', $data, 2), 2, '');
        switch ($kind) {
            case 'ar':
                if (!in_array($val, ['9:16', '16:9', '1:1'], true)) return;
                $st['aspect'] = $val;
                $this->edit($chat, $msg, "📐 Format: <b>{$val}</b>");
                $this->askMotion($chat, $uid, $st);
                return;
            case 'm':
                if (!isset($this->c['motions'][$val])) return;
                $st['motion'] = $val;
                $st['step'] = 'model';
                $this->saveState($uid, $st);
                $rows = [];
                foreach ($this->c['models'] as $key => $mdl) {
                    if (!empty($mdl[$st['mode']])) {
                        $rows[] = [['text' => "{$mdl['title']} — {$mdl['cost']} kredit", 'callback_data' => "mod:{$key}"]];
                    }
                }
                $rows[] = [['text' => '❌ Bekor qilish', 'callback_data' => 'cancel']];
                $this->edit($chat, $msg, "🎥 Kamera: <b>{$this->c['motions'][$val][0]}</b>\n\n🤖 AI modelni tanlang (balans: {$user['credits']} kredit):", ['inline_keyboard' => $rows]);
                return;
            case 'mod':
                $mdl = $this->c['models'][$val] ?? null;
                if (!$mdl || empty($mdl[$st['mode']])) return;
                $st['model'] = $val;
                $st['step'] = 'confirm';
                $this->saveState($uid, $st);
                $summary = "📋 <b>Tekshiring:</b>\n\n"
                    . 'Turi: ' . ($st['mode'] === 'i2v' ? '🖼 Rasmdan video' : '✍️ Matndan video') . "\n"
                    . 'Tavsif: <i>' . $this->h(($st['prompt'] ?? '') !== '' ? $st['prompt'] : '—') . "</i>\n"
                    . (isset($st['aspect']) ? "Format: {$st['aspect']}\n" : '')
                    . "Kamera: {$this->c['motions'][$st['motion'] ?? 'none'][0]}\n"
                    . "Model: {$mdl['title']}\n"
                    . "Narxi: <b>{$mdl['cost']}</b> kredit (balans: {$user['credits']})";
                $this->edit($chat, $msg, $summary, ['inline_keyboard' => [[
                    ['text' => '✅ Yaratish', 'callback_data' => 'go'],
                    ['text' => '❌ Bekor', 'callback_data' => 'cancel'],
                ]]]);
                return;
            case 'go':
                if (($st['step'] ?? '') !== 'confirm') return;
                $this->generate($chat, $msg, $uid, $st);
                return;
        }
    }

    private function askMotion(int|string $chat, int $uid, array $st): void
    {
        $st['step'] = 'motion';
        $this->saveState($uid, $st);
        $rows = [];
        $row = [];
        foreach ($this->c['motions'] as $key => [$title]) {
            $row[] = ['text' => $title, 'callback_data' => "m:{$key}"];
            if (count($row) === 2) {
                $rows[] = $row;
                $row = [];
            }
        }
        if ($row) $rows[] = $row;
        $rows[] = [['text' => '❌ Bekor qilish', 'callback_data' => 'cancel']];
        $this->send($chat, '🎥 Kamera harakatini tanlang:', ['inline_keyboard' => $rows]);
    }

    // ───────────────────────────── Generatsiya ─────────────────────────────

    private function generate(int|string $chat, ?int $msg, int $uid, array $st): void
    {
        $mdl = $this->c['models'][$st['model']] ?? null;
        $endpoint = $mdl[$st['mode']] ?? null;
        if (!$endpoint) {
            $this->edit($chat, $msg, '⚠️ Bu model mavjud emas. Qaytadan boshlang.');
            return;
        }
        $cost = (int)$mdl['cost'];

        // Kreditni oldindan atomar yechamiz; xato bo'lsa qaytaramiz.
        $stmt = $this->db->prepare('UPDATE users SET credits = credits - ? WHERE id = ? AND credits >= ?');
        $stmt->execute([$cost, $uid, $cost]);
        if ($stmt->rowCount() === 0) {
            $this->edit($chat, $msg, "😔 Kredit yetarli emas. Kerak: {$cost}, sizda: " . $this->user($uid, '')['credits']
                . "\n\nKredit olish uchun admin bilan bog'laning. ID: <code>{$uid}</code>");
            return;
        }

        $this->edit($chat, $msg, '🚀 So\'rov yuborilmoqda...');

        $motion = $this->c['motions'][$st['motion'] ?? 'none'][1] ?? '';
        $prompt = trim((string)($st['prompt'] ?? ''));
        if ($prompt === '') {
            $prompt = 'natural, realistic cinematic motion';
        }
        $fullPrompt = $motion !== '' ? rtrim($prompt, '. ') . '. Camera: ' . $motion . '.' : $prompt;

        $input = ['prompt' => $fullPrompt] + ($mdl['extra'] ?? []);
        if ($st['mode'] === 'i2v') {
            $img = $this->photoDataUri($st['photo']);
            if (!$img) {
                $this->refund($uid, $cost);
                $this->edit($chat, $msg, '⚠️ Rasmni yuklab bo\'lmadi. Qaytadan yuboring.');
                return;
            }
            $input['image_url'] = $img;
        } elseif (!empty($mdl['aspect']) && isset($st['aspect'])) {
            $input['aspect_ratio'] = $st['aspect'];
        }

        $r = $this->http('POST', rtrim($this->c['fal_queue'], '/') . '/' . $endpoint, $input, ['Authorization: Key ' . $this->c['fal_key']]);
        $req = $r['json'] ?? [];
        if ($r['code'] >= 300 || empty($req['request_id'])) {
            $this->refund($uid, $cost);
            $this->log('fal submit error: ' . $r['code'] . ' ' . substr($r['raw'], 0, 500));
            $this->edit($chat, $msg, '⚠️ AI xizmatiga ulanib bo\'lmadi (' . $r['code'] . '). Kredit qaytarildi. Birozdan keyin urinib ko\'ring.');
            return;
        }

        $base = rtrim($this->c['fal_queue'], '/') . '/' . $endpoint . '/requests/' . $req['request_id'];
        $now = time();
        $this->db->prepare('INSERT INTO jobs (user_id, chat_id, model, mode, prompt, cost, request_id, status_url, response_url, status, created_at, updated_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')->execute([
            $uid, $chat, $st['model'], $st['mode'], $fullPrompt, $cost, $req['request_id'],
            $req['status_url'] ?? $base . '/status', $req['response_url'] ?? $base, 'queued', $now, $now,
        ]);
        $this->saveState($uid, []);
        $this->edit($chat, $msg, "⏳ <b>Video tayyorlanmoqda!</b>\n\nModel: {$mdl['title']}\nOdatda 1–5 daqiqa vaqt oladi. Tayyor bo'lgach o'zim yuboraman 🎬");
    }

    /** Navbatdagi vazifalarni tekshiradi; tayyorlarini foydalanuvchiga yuboradi. */
    public function processJobs(): int
    {
        $jobs = $this->db->query("SELECT * FROM jobs WHERE status = 'queued' ORDER BY id LIMIT 25")->fetchAll();
        $auth = ['Authorization: Key ' . $this->c['fal_key']];
        $done = 0;
        foreach ($jobs as $j) {
            $s = $this->http('GET', $j['status_url'], null, $auth);
            $status = $s['json']['status'] ?? null;

            if ($status === 'COMPLETED') {
                $r = $this->http('GET', $j['response_url'], null, $auth);
                $url = $r['code'] < 300 ? $this->findVideoUrl($r['json'] ?? []) : null;
                if (!$url) {
                    $this->failJob($j, 'natija yo\'q: ' . $r['code'] . ' ' . substr($r['raw'], 0, 300));
                    continue;
                }
                $this->db->prepare("UPDATE jobs SET status='done', video_url=?, updated_at=? WHERE id=?")->execute([$url, time(), $j['id']]);
                $caption = "✅ Videongiz tayyor!\n🤖 " . ($this->c['models'][$j['model']]['title'] ?? $j['model']);
                $sent = $this->tg('sendVideo', ['chat_id' => $j['chat_id'], 'video' => $url, 'caption' => $caption, 'supports_streaming' => true]);
                if (empty($sent['ok'])) {
                    // Telegram URL orqali yuklay olmasa (masalan >20MB) — havola yuboramiz.
                    $this->send($j['chat_id'], $caption . "\n\n⬇️ <a href=\"" . $this->h($url) . "\">Videoni yuklab olish</a>");
                }
                $done++;
            } elseif ($s['code'] >= 400 && $s['code'] !== 429 && $s['code'] < 500) {
                $this->failJob($j, 'status ' . $s['code'] . ' ' . substr($s['raw'], 0, 300));
            } elseif (time() - (int)$j['created_at'] > (int)($this->c['job_timeout'] ?? 1800)) {
                $this->failJob($j, 'timeout');
            }
        }
        return $done;
    }

    private function failJob(array $j, string $err): void
    {
        $this->log("job {$j['id']} failed: {$err}");
        $upd = $this->db->prepare("UPDATE jobs SET status='failed', error=?, updated_at=? WHERE id=? AND status='queued'");
        $upd->execute([$err, time(), $j['id']]);
        if ($upd->rowCount()) {
            $this->refund((int)$j['user_id'], (int)$j['cost']);
            $this->send($j['chat_id'], "⚠️ Afsuski, video yaratilmadi. {$j['cost']} kredit balansingizga qaytarildi.\nBoshqa tavsif yoki model bilan urinib ko'ring.");
        }
    }

    private function findVideoUrl(array $data): ?string
    {
        if (isset($data['video']['url'])) return $data['video']['url'];
        if (isset($data['videos'][0]['url'])) return $data['videos'][0]['url'];
        $found = null;
        array_walk_recursive($data, function ($v, $k) use (&$found) {
            if (!$found && $k === 'url' && is_string($v) && preg_match('~\.(mp4|mov|webm)(\?|$)~i', $v)) $found = $v;
        });
        return $found;
    }

    private function photoDataUri(string $fileId): ?string
    {
        $f = $this->tg('getFile', ['file_id' => $fileId]);
        $path = $f['result']['file_path'] ?? null;
        if (!$path) return null;
        $r = $this->http('GET', rtrim($this->c['telegram_api'], '/') . '/file/bot' . $this->c['bot_token'] . '/' . $path);
        if ($r['code'] !== 200 || $r['raw'] === '') return null;
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        $mime = ['png' => 'image/png', 'webp' => 'image/webp'][$ext] ?? 'image/jpeg';
        // Data URI — fal.ai buni qabul qiladi, bot tokeni tashqariga chiqmaydi.
        return 'data:' . $mime . ';base64,' . base64_encode($r['raw']);
    }

    // ───────────────────────────── Polling rejimi ─────────────────────────────

    /** Webhooksiz ishga tushirish: `php bot.php --poll` (bot + worker bitta jarayonda). */
    public function poll(): void
    {
        $this->tg('deleteWebhook', []);
        $offset = 0;
        echo "Bot ishga tushdi (polling). To'xtatish: Ctrl+C\n";
        while (true) {
            $r = $this->tg('getUpdates', ['offset' => $offset, 'timeout' => 10], 20);
            foreach ($r['result'] ?? [] as $u) {
                $offset = $u['update_id'] + 1;
                try {
                    $this->handleUpdate($u);
                } catch (Throwable $e) {
                    $this->log('update error: ' . $e->getMessage());
                }
            }
            try {
                $this->processJobs();
            } catch (Throwable $e) {
                $this->log('worker error: ' . $e->getMessage());
            }
            if (empty($r['ok'])) sleep(3);
        }
    }

    // ───────────────────────────── Yordamchilar ─────────────────────────────

    private function user(int $id, string $name): array
    {
        $this->db->prepare('INSERT OR IGNORE INTO users (id, name, credits, state, created_at) VALUES (?,?,?,?,?)')
            ->execute([$id, $name, (int)$this->c['free_credits'], '{}', time()]);
        if ($name !== '') {
            $this->db->prepare('UPDATE users SET name = ? WHERE id = ?')->execute([$name, $id]);
        }
        $s = $this->db->prepare('SELECT * FROM users WHERE id = ?');
        $s->execute([$id]);
        return $s->fetch();
    }

    private function saveState(int $uid, array $st): void
    {
        $this->db->prepare('UPDATE users SET state = ? WHERE id = ?')->execute([json_encode($st, JSON_UNESCAPED_UNICODE), $uid]);
    }

    private function refund(int $uid, int $cost): void
    {
        $this->db->prepare('UPDATE users SET credits = credits + ? WHERE id = ?')->execute([$cost, $uid]);
    }

    private function isAdmin(int $uid): bool
    {
        return in_array($uid, $this->c['admin_ids'] ?? [], true);
    }

    private function menu(): array
    {
        return ['keyboard' => [
            [['text' => '🎬 Rasmdan video'], ['text' => '✍️ Matndan video']],
            [['text' => '💰 Balans'], ['text' => '❓ Yordam']],
        ], 'resize_keyboard' => true];
    }

    private function priceList(): string
    {
        $s = "💵 Narxlar:\n";
        foreach ($this->c['models'] as $m) {
            $s .= "• {$m['title']} — {$m['cost']} kredit\n";
        }
        return $s;
    }

    private function helpText(): string
    {
        return "❓ <b>Qanday ishlatiladi</b>\n\n"
            . "1️⃣ Rasm yuboring (yoki «✍️ Matndan video» ni bosing)\n"
            . "2️⃣ Videoda nima bo'lishini yozing\n"
            . "3️⃣ Kamera harakatini tanlang: Dolly, Orbit, Crash Zoom, FPV...\n"
            . "4️⃣ AI modelni tanlang va «✅ Yaratish» ni bosing\n"
            . "5️⃣ 1–5 daqiqada video keladi\n\n"
            . "💡 <b>Maslahat:</b> tavsifni inglizcha va aniq yozing: kim, nima qilyapti, qayerda, yorug'lik, uslub.\n\n"
            . $this->priceList() . "\n/cancel — bekor qilish, /balance — balans";
    }

    private function h(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }

    private function send(int|string $chat, string $text, ?array $markup = null): array
    {
        $p = ['chat_id' => $chat, 'text' => $text, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true];
        if ($markup) $p['reply_markup'] = $markup;
        return $this->tg('sendMessage', $p);
    }

    private function edit(int|string $chat, ?int $msg, string $text, ?array $markup = null): void
    {
        if ($msg === null) {
            $this->send($chat, $text, $markup);
            return;
        }
        $p = ['chat_id' => $chat, 'message_id' => $msg, 'text' => $text, 'parse_mode' => 'HTML'];
        if ($markup) $p['reply_markup'] = $markup;
        $r = $this->tg('editMessageText', $p);
        if (empty($r['ok'])) $this->send($chat, $text, $markup);
    }

    private function tg(string $method, array $params, int $timeout = 30): array
    {
        $url = rtrim($this->c['telegram_api'], '/') . '/bot' . $this->c['bot_token'] . '/' . $method;
        $r = $this->http('POST', $url, $params, [], $timeout);
        if (empty($r['json']['ok']) && $method !== 'editMessageText') {
            $this->log("tg {$method} error: " . substr($r['raw'], 0, 300));
        }
        return $r['json'] ?? [];
    }

    private function http(string $method, string $url, ?array $body = null, array $headers = [], int $timeout = 60): array
    {
        $ch = curl_init($url);
        $opts = [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_CUSTOMREQUEST => $method];
        if ($body !== null) {
            $opts[CURLOPT_POSTFIELDS] = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $headers[] = 'Content-Type: application/json';
        }
        $opts[CURLOPT_HTTPHEADER] = $headers;
        curl_setopt_array($ch, $opts);
        $raw = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        if ($raw === false) {
            $this->log("http {$method} error: " . curl_error($ch));
            $raw = '';
        }
        curl_close($ch);
        $json = json_decode($raw, true);
        return ['code' => $code, 'raw' => $raw, 'json' => is_array($json) ? $json : null];
    }

    private function log(string $s): void
    {
        @file_put_contents(dirname($this->c['db_path']) . '/bot.log', date('Y-m-d H:i:s ') . $s . "\n", FILE_APPEND);
    }
}
