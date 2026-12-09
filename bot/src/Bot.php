<?php
declare(strict_types=1);

/** Telegram update'larini qayta ishlash */
final class Bot
{
    public function __construct(private array $cfg, private Telegram $tg, private Store $store)
    {
    }

    public function handle(array $update): void
    {
        if (isset($update['pre_checkout_query'])) {
            $this->onPreCheckout($update['pre_checkout_query']);
            return;
        }
        $msg = $update['message'] ?? null;
        if (!is_array($msg) || !isset($msg['from']['id'])) {
            return;
        }
        if (($msg['chat']['type'] ?? '') !== 'private') {
            return; // bot faqat shaxsiy chatda ishlaydi
        }
        if (isset($msg['successful_payment'])) {
            $this->onPaid($msg);
            return;
        }
        $from = $msg['from'];
        $userId = (int)$from['id'];
        $text = trim((string)($msg['text'] ?? ''));
        $isAdmin = in_array($userId, $this->cfg['admins'], true);

        if (!$isAdmin && $this->store->isBanned($userId)) {
            return; // bloklangan foydalanuvchiga javob berilmaydi
        }
        // spamdan himoya: daqiqasiga 30 tadan ortiq xabar e'tiborsiz qoldiriladi
        if (!$isAdmin && !$this->store->rateHit("msg:{$userId}", 30, 60)) {
            return;
        }

        if ($isAdmin && isset($msg['video'])) {
            $this->onAdminVideo($msg);
            return;
        }

        if (str_starts_with($text, '/start')) {
            $param = trim(substr($text, 6));
            $source = preg_match('/^[a-z0-9_]{1,32}$/i', $param) ? strtolower($param) : null;
            $this->store->touchUser($from, $source);
            $this->sendWelcome($userId, (string)($from['first_name'] ?? ''));
            return;
        }
        $this->store->touchUser($from);

        $cmd = strtolower(strtok($text, ' ') ?: '');
        $args = trim(substr($text, strlen($cmd)));
        switch ($cmd) {
            case '/premium':
                $this->sendInvoice($userId);
                return;
            case '/paysupport':
                $this->tg->sendMessage($userId, "💬 To'lov bo'yicha savollar uchun: {$this->cfg['support_contact']}\n"
                    . "Qaytarish so'rovi bo'lsa, to'lov chekidagi ID ni yuboring.");
                return;
            case '/terms':
                $this->tg->sendMessage($userId, $this->termsText());
                return;
            case '/help':
                $this->tg->sendMessage($userId, $this->helpText($isAdmin));
                return;
        }
        if ($isAdmin) {
            switch ($cmd) {
                case '/add_series':
                    $this->adminAddSeries($userId, $args);
                    return;
                case '/series':
                    $this->adminSeries($userId);
                    return;
                case '/stats':
                    $this->adminStats($userId);
                    return;
                case '/refund':
                    $this->adminRefund($userId, $args);
                    return;
                case '/set_file':
                    $this->adminSetFile($userId, $args);
                    return;
                case '/ban':
                case '/unban':
                    $this->adminBan($userId, $args, $cmd === '/ban');
                    return;
            }
        }
        $this->sendWelcome($userId, (string)($from['first_name'] ?? ''));
    }

    private function sendWelcome(int $chatId, string $name): void
    {
        $name = htmlspecialchars($name ?: 'do\'st');
        $kb = ['inline_keyboard' => [
            [['text' => '📺 Ilovani ochish', 'web_app' => ['url' => $this->cfg['webapp_url']]]],
            [['text' => '📸 Instagram sahifamiz', 'url' => $this->cfg['instagram_url']]],
        ]];
        $premium = $this->store->isPremium($chatId)
            ? "\n\n⭐ Sizda Premium bor — barcha qismlar ochiq!"
            : "\n\n⭐ Premium: barcha qismlar — /premium";
        $this->tg->sendMessage($chatId,
            "Salom, <b>{$name}</b>! 👋\n\n"
            . "Bu yerda o'zbek tilidagi manga va manhwa videolarini to'liq ko'rasiz. "
            . "Birinchi qismlar bepul, qolganlari — Premium."
            . $premium,
            ['reply_markup' => $kb]);
    }

    public function premiumPayload(int $userId): string
    {
        return 'premium:' . $userId . ':' . (int)$this->cfg['premium_days'];
    }

    public function invoiceParams(int $userId): array
    {
        $days = (int)$this->cfg['premium_days'];
        return [
            'title' => "Premium — {$days} kun",
            'description' => "{$days} kun davomida barcha qismlarni cheklovsiz ko'ring.",
            'payload' => $this->premiumPayload($userId),
            'currency' => 'XTR',          // Telegram Stars
            'provider_token' => '',       // Stars uchun bo'sh
            'prices' => [['label' => "Premium {$days} kun", 'amount' => (int)$this->cfg['premium_price_stars']]],
        ];
    }

    private function sendInvoice(int $userId): void
    {
        $this->tg->call('sendInvoice', ['chat_id' => $userId] + $this->invoiceParams($userId));
    }

    private function onPreCheckout(array $q): void
    {
        $userId = (int)($q['from']['id'] ?? 0);
        $ok = ($q['currency'] ?? '') === 'XTR'
            && (int)($q['total_amount'] ?? 0) === (int)$this->cfg['premium_price_stars']
            && ($q['invoice_payload'] ?? '') === $this->premiumPayload($userId);
        $params = ['pre_checkout_query_id' => $q['id'], 'ok' => $ok];
        if (!$ok) {
            $params['error_message'] = "Hisob eskirgan. Iltimos, /premium orqali qaytadan urinib ko'ring.";
        }
        $this->tg->call('answerPreCheckoutQuery', $params);
    }

    private function onPaid(array $msg): void
    {
        $p = $msg['successful_payment'];
        $userId = (int)$msg['from']['id'];
        $this->store->touchUser($msg['from']);
        $isNew = $this->store->recordPayment($userId, (int)$p['total_amount'], (string)$p['telegram_payment_charge_id'],
            (string)$p['invoice_payload']);
        if (!$isNew) {
            return; // bu to'lov allaqachon hisoblangan
        }
        $until = $this->store->grantPremium($userId, (int)$this->cfg['premium_days']);
        $this->tg->sendMessage($userId, "✅ To'lov qabul qilindi! Premium " . date('d.m.Y', $until) . " gacha faol.\n\n"
            . "Endi barcha qismlar ochiq 🎉", ['reply_markup' => ['inline_keyboard' => [
                [['text' => '📺 Ilovani ochish', 'web_app' => ['url' => $this->cfg['webapp_url']]]],
            ]]]);
    }

    /** Admin video yuboradi, izohi: #qism <seriya_id> <raqam> [bepul] Nomi */
    private function onAdminVideo(array $msg): void
    {
        $chatId = (int)$msg['chat']['id'];
        $caption = trim((string)($msg['caption'] ?? ''));
        if (!preg_match('/^#qism\s+(\d+)\s+(\d+)(\s+bepul)?\s*(.*)$/iu', $caption, $m)) {
            $this->tg->sendMessage($chatId, "Video saqlanmadi. Izoh shunday bo'lsin:\n<code>#qism SERIYA_ID RAQAM [bepul] Nomi</code>\n"
                . "Masalan: <code>#qism 1 1 bepul Qirolning o'limi</code>");
            return;
        }
        $seriesId = (int)$m[1];
        if (!$this->store->seriesExists($seriesId)) {
            $this->tg->sendMessage($chatId, "❌ {$seriesId}-seriya topilmadi. /series bilan ro'yxatni ko'ring.");
            return;
        }
        $free = trim($m[3] ?? '') !== '';
        $video = $msg['video'];
        $isNew = !$this->store->episodeExists($seriesId, (int)$m[2]);
        $id = $this->store->upsertEpisode($seriesId, (int)$m[2], trim($m[4]), (string)$video['file_id'], !$free);
        $kind = $free ? 'bepul' : 'premium';
        // Videoni serverga yuklab olish (Mini App ichida ko'rsatish uchun)
        $size = (int)($video['file_size'] ?? 0);
        $name = "ep{$id}.mp4";
        $dir = rtrim((string)$this->cfg['video_dir'], '/');
        if (!is_dir($dir)) {
            mkdir($dir, 0750, true);
        }
        if ($size > 0 && $size <= 20 * 1024 * 1024 && $this->tg->downloadFile((string)$video['file_id'], "{$dir}/{$name}")) {
            $this->store->setVideoPath($id, $name);
            $this->store->audit($chatId, 'episode_add', "series={$seriesId} number={$m[2]} id={$id}");
            $sent = $isNew ? $this->notifyFollowers($seriesId, (int)$m[2], $id) : 0;
            $this->tg->sendMessage($chatId, "✅ Saqlandi va ilovaga yuklandi: seriya {$seriesId}, {$m[2]}-qism ({$kind}), ID {$id}"
                . ($isNew ? "\n🔔 Kuzatuvchilarga xabar: {$sent} ta" : ''));
            return;
        }
        $this->tg->sendMessage($chatId, "⚠️ Qism saqlandi (ID {$id}), lekin video 20 MB dan katta — Telegram bot orqali yuklab bo'lmaydi.\n"
            . "Faylni FTP orqali <code>video_dir</code> papkasiga <code>{$name}</code> nomi bilan yuklang va yuboring:\n<code>/set_file {$id} {$name}</code>");
    }

    private function adminAddSeries(int $chatId, string $args): void
    {
        $parts = array_map('trim', explode('|', $args));
        if ($parts[0] === '') {
            $this->tg->sendMessage($chatId, "Foydalanish: <code>/add_series Nomi | Tavsif | muqova_rasm_URL</code>");
            return;
        }
        $cover = $parts[2] ?? '';
        if ($cover !== '' && !preg_match('#^https://#i', $cover)) {
            $this->tg->sendMessage($chatId, "Muqova havolasi https:// bilan boshlanishi kerak.");
            return;
        }
        $id = $this->store->addSeries(mb_substr($parts[0], 0, 120), mb_substr($parts[1] ?? '', 0, 600), $cover);
        $this->store->audit($chatId, 'series_add', "id={$id}");
        $this->tg->sendMessage($chatId, "✅ Seriya qo'shildi, ID: <b>{$id}</b>\nEndi videolarni shu izoh bilan yuboring:\n<code>#qism {$id} 1 bepul Nomi</code>");
    }

    private function adminSeries(int $chatId): void
    {
        $rows = $this->store->seriesList();
        if (!$rows) {
            $this->tg->sendMessage($chatId, "Hali seriya yo'q. /add_series bilan qo'shing.");
            return;
        }
        $lines = array_map(fn($s) => "{$s['id']}. " . htmlspecialchars($s['title']) . " — {$s['episode_count']} qism", $rows);
        $this->tg->sendMessage($chatId, "📚 Seriyalar:\n" . implode("\n", $lines));
    }

    private function adminStats(int $chatId): void
    {
        $s = $this->store->stats();
        $src = implode("\n", array_map(fn($r) => "  • " . htmlspecialchars((string)$r['source']) . ": {$r['n']}", $s['sources']));
        $this->tg->sendMessage($chatId, "📊 <b>Statistika</b>\n"
            . "Foydalanuvchilar: {$s['users']}\nOxirgi 7 kunda faol: {$s['active_7d']}\n"
            . "Premium: {$s['premium']}\nTo'lovlar: {$s['payments']} ta, jami {$s['stars_total']} ⭐\n"
            . "Oxirgi 7 kunda ko'rilgan qismlar: {$s['views_7d']}\nKuzatishlar: {$s['follows']}\nBloklangan: {$s['banned']}\n\nQayerdan kelgan:\n{$src}");
    }

    private function adminRefund(int $chatId, string $chargeId): void
    {
        $p = $chargeId !== '' ? $this->store->payment($chargeId) : null;
        if (!$p || (int)$p['refunded'] === 1) {
            $this->tg->sendMessage($chatId, "Foydalanish: <code>/refund TO'LOV_ID</code> (to'lov topilmadi yoki allaqachon qaytarilgan)");
            return;
        }
        $res = $this->tg->call('refundStarPayment', ['user_id' => (int)$p['user_id'], 'telegram_payment_charge_id' => $chargeId]);
        if (empty($res['ok'])) {
            $this->tg->sendMessage($chatId, "❌ Qaytarilmadi: " . htmlspecialchars((string)($res['description'] ?? '')));
            return;
        }
        $this->store->markRefunded($chargeId);
        $this->store->audit($chatId, 'refund', "charge={$chargeId} user={$p['user_id']} stars={$p['stars']}");
        $this->store->revokePremiumDays((int)$p['user_id'], (int)$this->cfg['premium_days']);
        $this->tg->sendMessage($chatId, "✅ {$p['stars']} ⭐ qaytarildi, premium bekor qilindi.");
    }

    /** Seriyani kuzatayotganlarga yangi qism haqida xabar (Telegram cheklovi: ~30 xabar/soniya) */
    public function notifyFollowers(int $seriesId, int $number, int $episodeId): int
    {
        $title = htmlspecialchars($this->store->seriesTitle($seriesId));
        $url = $this->cfg['webapp_url'] . '#ep=' . $episodeId;
        $sent = 0;
        foreach ($this->store->followers($seriesId) as $uid) {
            $res = $this->tg->sendMessage($uid, "🔔 <b>{$title}</b> — {$number}-qism chiqdi!", [
                'reply_markup' => ['inline_keyboard' => [[['text' => "▶️ Ko'rish", 'web_app' => ['url' => $url]]]]],
            ]);
            if (!empty($res['ok'])) {
                $sent++;
            }
            if (getenv('TG_DRY_RUN') !== '1') {
                usleep(40000);
            }
        }
        return $sent;
    }

    private function adminBan(int $chatId, string $args, bool $ban): void
    {
        $id = (int)trim($args);
        if ($id <= 0 || in_array($id, $this->cfg['admins'], true)) {
            $this->tg->sendMessage($chatId, 'Foydalanish: <code>/' . ($ban ? 'ban' : 'unban') . ' FOYDALANUVCHI_ID</code>');
            return;
        }
        $ok = $this->store->setBanned($id, $ban);
        if ($ok) {
            $this->store->audit($chatId, $ban ? 'ban' : 'unban', "user={$id}");
        }
        $this->tg->sendMessage($chatId, $ok ? ($ban ? "🚫 {$id} bloklandi." : "✅ {$id} blokdan chiqarildi.") : "❌ {$id} topilmadi.");
    }

    /** /set_file QISM_ID fayl.mp4 — FTP orqali yuklangan videoni qismga bog'lash */
    private function adminSetFile(int $chatId, string $args): void
    {
        [$id, $name] = array_pad(preg_split('/\s+/', $args, 2) ?: [], 2, '');
        $path = rtrim((string)$this->cfg['video_dir'], '/') . '/' . $name;
        if (!ctype_digit((string)$id) || !VideoLink::safeName($name) || !is_file($path)) {
            $this->tg->sendMessage($chatId, "Foydalanish: <code>/set_file QISM_ID fayl.mp4</code> (fayl video_dir papkasida bo'lishi kerak)");
            return;
        }
        $ok = $this->store->setVideoPath((int)$id, $name);
        if ($ok) {
            $this->store->audit($chatId, 'set_file', "id={$id} file={$name}");
        }
        $this->tg->sendMessage($chatId, $ok ? "✅ {$id}-qismga video bog'landi." : "❌ {$id} ID li qism topilmadi.");
    }

    private function termsText(): string
    {
        $d = (int)$this->cfg['premium_days'];
        return "📄 <b>Shartlar</b>\n\n"
            . "• Premium {$d} kun davomida barcha qismlarni ochadi, to'lov Telegram Stars orqali.\n"
            . "• Videolar faqat ilova ichida ko'riladi, havolalar shaxsiy va vaqtinchalik.\n"
            . "• Texnik muammo tufayli kontent ochilmasa, /paysupport orqali murojaat qiling — to'lov qaytariladi.";
    }

    private function helpText(bool $admin): string
    {
        $t = "/start — bosh menyu\n/premium — Premium sotib olish\n/paysupport — to'lov bo'yicha yordam\n/terms — shartlar";
        if ($admin) {
            $t .= "\n\n<b>Admin:</b>\n/add_series Nomi | Tavsif | rasm_URL\n/series — seriyalar\n"
                . "Video + izoh: <code>#qism SERIYA RAQAM [bepul] Nomi</code>\n/set_file QISM_ID fayl.mp4 — katta videoni bog'lash\n/stats — statistika\n/refund TO'LOV_ID\n/ban ID, /unban ID — bloklash";
        }
        return $t;
    }
}
