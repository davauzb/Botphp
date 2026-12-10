<?php

/**
 * 🔗 HUMO KASSA (PayHub): bitta Humo/Uzcard karta — bir nechta bot.
 *
 * @HUMOcardbot xabarlarini faqat SHU bot o'qiydi (Business yoki Userbot). Boshqa botlar (masalan Manga UZ) noyob summani
 * shu yerdan so'raydi (pay_hub.php → create). Noyob summalar SlayderAi'ning o'z so'rovlari bilan birga taqsimlanadi,
 * shuning uchun ikki bot hech qachon bir xil summani kutmaydi va pul «adashib» boshqa botga hisoblanmaydi.
 * To'lov tushganda mijoz botiga imzolangan xabar (webhook) yuboriladi; mijoz bot «status» bilan o'zi ham so'rashi mumkin.
 *
 * Himoya: har so'rov HMAC-SHA256 (vaqt + tana) bilan imzolanadi, 5 daqiqadan eski imzo rad etiladi; maxfiy kalit faqat
 * bazada (/payhub buyrug'i yaratadi); bitta to'lov bitta marta hisoblanadi (humo_events.ekey UNIQUE).
 */
class PayHub
{
    public const MAX_SKEW = 300;

    public static function ensure(PDO $pdo): void
    {
        static $done = false;
        if ($done) {
            return;
        }
        $pdo->exec('CREATE TABLE IF NOT EXISTS humo_ext (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            client TEXT NOT NULL,
            ref TEXT NOT NULL,
            user_ref TEXT NOT NULL DEFAULT \'\',
            amount INTEGER NOT NULL,
            status TEXT NOT NULL,            -- pending | paid | cancelled | expired
            notify_url TEXT NOT NULL DEFAULT \'\',
            created INTEGER NOT NULL,
            paid_ts INTEGER,
            ekey TEXT,
            notified INTEGER NOT NULL DEFAULT 0,
            tries INTEGER NOT NULL DEFAULT 0,
            UNIQUE (client, ref)
        )');
        $pdo->exec("CREATE INDEX IF NOT EXISTS idx_humo_ext_pending ON humo_ext(status, amount)");
        $done = true;
    }

    public static function secret(): string
    {
        return (string)(Settings::raw('PAYHUB_SECRET') ?? '');
    }

    public static function enabled(): bool
    {
        return self::secret() !== '';
    }

    public static function url(): string
    {
        $b = class_exists('Engine') ? Engine::baseUrl() : '';
        return $b !== '' ? $b . '/pay_hub.php' : '';
    }

    public static function sign(string $ts, string $body, string $secret): string
    {
        return hash_hmac('sha256', $ts . "\n" . $body, $secret);
    }

    // ------------------------------------------------------------------ summalar

    /** Boshqa botlar kutayotgan summalar [lo..hi] oralig'ida (HumoAuto::startTopup band summalarni chetlab o'tishi uchun). */
    public static function pendingAmounts(PDO $pdo, int $lo, int $hi): array
    {
        self::ensure($pdo);
        $st = $pdo->prepare("SELECT amount FROM humo_ext WHERE status = 'pending' AND amount BETWEEN ? AND ?");
        $st->execute([$lo, $hi]);
        return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    }

    /** Kutilayotgan tashqi so'rovlar bormi (userbot o'qishni davom ettirsinmi). */
    public static function hasPending(): bool
    {
        try {
            $pdo = db();
            self::ensure($pdo);
            $st = $pdo->prepare("SELECT 1 FROM humo_ext WHERE status = 'pending' AND created > ? LIMIT 1");
            $st->execute([time() - ((int)HUMO_TTL_MINUTES + 30) * 60]);
            return (bool)$st->fetchColumn();
        } catch (Throwable $e) {
            return false;
        }
    }

    public static function expireOld(PDO $pdo): void
    {
        self::ensure($pdo);
        $pdo->prepare("UPDATE humo_ext SET status = 'expired' WHERE status = 'pending' AND created < ?")
            ->execute([time() - (int)HUMO_KEEP_HOURS * 3600]);
    }

    /**
     * HumoAuto::credit() ichidan (ochiq tranzaksiya ichida) chaqiriladi: summa tashqi so'rovga mos kelsa — uni «paid» qiladi.
     * @return int mos kelgan humo_ext.id yoki 0
     */
    public static function matchInTx(PDO $pdo, int $amount, int $msgDate, string $ekey): int
    {
        self::ensure($pdo);
        $q = $pdo->prepare("SELECT id FROM humo_ext WHERE status = 'pending' AND amount = ? AND created <= ? ORDER BY id LIMIT 1");
        $q->execute([$amount, $msgDate + 120]);
        $id = (int)($q->fetchColumn() ?: 0);
        if ($id > 0) {
            $pdo->prepare("UPDATE humo_ext SET status = 'paid', paid_ts = ?, ekey = ? WHERE id = ? AND status = 'pending'")
                ->execute([time(), $ekey, $id]);
        }
        return $id;
    }

    // ------------------------------------------------------------------ API amallari

    /** Yangi to'lov so'rovi: noyob summa ajratadi. */
    public static function create(string $client, string $ref, string $userRef, int $base, string $notifyUrl): array
    {
        if (!class_exists('HumoAuto') || !HumoAuto::ready()) {
            return ['ok' => false, 'error' => 'humo_off', 'msg' => "Humo avto to'lov hozir o'chiq"];
        }
        if ($base < 1000 || $base > 50000000) {
            return ['ok' => false, 'error' => 'bad_amount', 'msg' => "Summa 1 000 – 50 000 000 so'm oralig'ida bo'lsin"];
        }
        if ($notifyUrl !== '' && !preg_match('#^https://[^\s]{4,300}$#i', $notifyUrl)) {
            return ['ok' => false, 'error' => 'bad_url', 'msg' => 'notify_url https:// bo\'lishi kerak'];
        }
        $base = (int)(floor($base / 100) * 100);              // noyob qo'shimcha (11..399) aniq ko'rinsin
        $pdo = db();
        HumoAuto::ensure($pdo);
        self::ensure($pdo);
        self::expireOld($pdo);

        $pdo->exec('BEGIN IMMEDIATE');
        try {
            $old = $pdo->prepare('SELECT * FROM humo_ext WHERE client = ? AND ref = ?');
            $old->execute([$client, $ref]);
            if ($row = $old->fetch(PDO::FETCH_ASSOC)) {
                $pdo->exec('COMMIT');
                return self::view($row);                     // takroriy so'rov — o'sha javob (idempotent)
            }
            $c = $pdo->prepare("SELECT COUNT(*) FROM humo_ext WHERE client = ? AND user_ref = ? AND status = 'pending'");
            $c->execute([$client, $userRef]);
            if ($userRef !== '' && (int)$c->fetchColumn() >= (int)HUMO_MAX_PENDING_PER_USER) {
                $pdo->exec('COMMIT');
                return ['ok' => false, 'error' => 'too_many', 'msg' => "Tugallanmagan to'lov so'rovlari ko'p — avval ularni bekor qiling"];
            }
            $u = $pdo->prepare("SELECT amount FROM topups WHERE method = 'humo' AND status = 'pending' AND amount BETWEEN ? AND ?");
            $u->execute([$base, $base + 400]);
            $used = array_flip(array_merge(array_map('intval', $u->fetchAll(PDO::FETCH_COLUMN)), self::pendingAmounts($pdo, $base, $base + 400)));
            $amount = null;
            foreach (self::offsets() as $off) {
                if (!isset($used[$base + $off])) {
                    $amount = $base + $off;
                    break;
                }
            }
            if ($amount === null) {
                $pdo->exec('COMMIT');
                return ['ok' => false, 'error' => 'busy', 'msg' => "Hozir to'lov so'rovlari band — bir necha daqiqadan keyin urinib ko'ring"];
            }
            $pdo->prepare("INSERT INTO humo_ext (client, ref, user_ref, amount, status, notify_url, created) VALUES (?,?,?,?, 'pending', ?, ?)")
                ->execute([$client, $ref, $userRef, $amount, $notifyUrl, time()]);
            $id = (int)$pdo->lastInsertId();
            $pdo->exec('COMMIT');
        } catch (Throwable $e) {
            try {
                $pdo->exec('ROLLBACK');
            } catch (Throwable $e2) {
            }
            logError('payhub', 'create: ' . $e->getMessage());
            return ['ok' => false, 'error' => 'internal', 'msg' => 'Ichki xato'];
        }
        // Userbot rejimida o'qish zanjirini darhol boshlaymiz (Business rejimida Telegram o'zi yuboradi)
        try {
            if (class_exists('Engine')) {
                Engine::kick(0);
            }
        } catch (Throwable $e) {
        }
        return self::view(self::row($id));
    }

    public static function status(string $client, int $id): array
    {
        $r = self::row($id);
        if (!$r || $r['client'] !== $client) {
            return ['ok' => false, 'error' => 'not_found', 'msg' => "So'rov topilmadi"];
        }
        return self::view($r);
    }

    public static function cancel(string $client, int $id): array
    {
        $pdo = db();
        self::ensure($pdo);
        $pdo->prepare("UPDATE humo_ext SET status = 'cancelled' WHERE id = ? AND client = ? AND status = 'pending'")->execute([$id, $client]);
        return self::status($client, $id);
    }

    private static function row(int $id): ?array
    {
        $pdo = db();
        self::ensure($pdo);
        $st = $pdo->prepare('SELECT * FROM humo_ext WHERE id = ?');
        $st->execute([$id]);
        return $st->fetch(PDO::FETCH_ASSOC) ?: null;
    }

    private static function view(?array $r): array
    {
        if (!$r) {
            return ['ok' => false, 'error' => 'not_found'];
        }
        return [
            'ok' => true, 'id' => (int)$r['id'], 'ref' => (string)$r['ref'], 'user' => (string)$r['user_ref'],
            'amount' => (int)$r['amount'], 'status' => (string)$r['status'],
            'card' => trim((string)HUMO_CARD_NUMBER), 'holder' => trim((string)HUMO_CARD_HOLDER),
            'ttl_min' => (int)HUMO_TTL_MINUTES, 'created' => (int)$r['created'], 'paid_ts' => (int)($r['paid_ts'] ?? 0),
        ];
    }

    // ------------------------------------------------------------------ mijoz botga xabar

    /** To'langan so'rov haqida mijoz botiga imzolangan POST. true — qabul qilindi (HTTP 2xx). */
    public static function notify(int $id): bool
    {
        $r = self::row($id);
        $secret = self::secret();
        if (!$r || $r['status'] !== 'paid' || (int)$r['notified'] === 1 || $r['notify_url'] === '' || $secret === '') {
            return false;
        }
        $body = json_encode(['event' => 'paid'] + self::view($r), JSON_UNESCAPED_UNICODE);
        $ts = (string)time();
        $ch = curl_init((string)$r['notify_url']);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 12,
            CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'X-Hub-Ts: ' . $ts, 'X-Hub-Sign: ' . self::sign($ts, $body, $secret)],
        ]);
        curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        $ok = $code >= 200 && $code < 300;
        db()->prepare('UPDATE humo_ext SET notified = ?, tries = tries + 1 WHERE id = ?')->execute([$ok ? 1 : 0, $id]);
        return $ok;
    }

    /** Maintenance::run(): yetib bormagan xabarlarni qayta yuborish (20 urinishgacha). */
    public static function retry(float $until): void
    {
        if (!self::enabled()) {
            return;
        }
        $pdo = db();
        self::ensure($pdo);
        $ids = $pdo->query("SELECT id FROM humo_ext WHERE status = 'paid' AND notified = 0 AND notify_url != '' AND tries < 20 ORDER BY id LIMIT 10")
            ->fetchAll(PDO::FETCH_COLUMN);
        foreach ($ids as $id) {
            if (microtime(true) > $until - 2) {
                break;
            }
            if (!self::notify((int)$id)) {
                $t = $pdo->prepare('SELECT tries FROM humo_ext WHERE id = ?');
                $t->execute([$id]);
                if ((int)$t->fetchColumn() === 20) {
                    Telegram::notifyAdmin("🔗 Kassa: #{$id} to'lovi haqidagi xabar boshqa botga 20 marta yetib bormadi. Mijoz bot «Tekshirish» orqali baribir oladi.");
                }
            }
        }
    }

    // ------------------------------------------------------------------ admin

    /** /payhub — holat; /payhub yangi — yangi maxfiy kalit (eski kalit bilan ulangan botlar to'xtaydi). */
    public static function adminCommand(int $admin, string $arg): string
    {
        if (in_array($arg, ["o'chir", 'ochir', 'oʻchir', 'o’chir'], true)) {
            Settings::setRaw('PAYHUB_SECRET', '', $admin);
            AdminSecurity::audit('payhub_secret', $admin, '', "o'chirildi");
            return "⛔ Kassa o'chirildi — boshqa botlar Humo so'rovi yarata olmaydi. Qayta yoqish: /payhub";
        }
        if ($arg === 'yangi' || !self::enabled()) {
            Settings::setRaw('PAYHUB_SECRET', bin2hex(random_bytes(24)), $admin);
            AdminSecurity::audit('payhub_secret', $admin, '', 'yangi kalit');
        }
        $pdo = db();
        self::ensure($pdo);
        $s = $pdo->query("SELECT client, COUNT(*) n, SUM(status='paid') p, SUM(CASE WHEN status='paid' THEN amount ELSE 0 END) s,
                                 SUM(status='pending') w FROM humo_ext WHERE created > " . (time() - 30 * 86400) . " GROUP BY client")->fetchAll(PDO::FETCH_ASSOC);
        $lines = ["🔗 <b>Humo kassa — boshqa botlar uchun</b>", ''];
        $lines[] = 'Humo avto: ' . (HumoAuto::ready() ? '✅ tayyor' : "❌ tayyor emas (/humo ni tekshiring)");
        $lines[] = 'Manzil (hub_url): <code>' . Telegram::escape(self::url() ?: 'PUBLIC_BASE_URL bo\'sh!') . '</code>';
        $lines[] = 'Maxfiy kalit (hub_secret): <tg-spoiler><code>' . self::secret() . '</code></tg-spoiler>';
        $lines[] = '';
        $lines[] = "Bu ikki qiymatni boshqa botning <code>config.php</code> fayliga yozing. Kalitni hech kimga bermang.";
        $lines[] = "Yangi kalit: <code>/payhub yangi</code> · O'chirish: <code>/payhub o'chir</code>";
        if ($s) {
            $lines[] = "\n<b>30 kun:</b>";
            foreach ($s as $r) {
                $lines[] = '• ' . Telegram::escape((string)$r['client']) . ": {$r['n']} so'rov, ✅ {$r['p']} to'langan (" . number_format((int)$r['s'], 0, '', ' ') . " so'm), ⏳ {$r['w']} kutilmoqda";
            }
        }
        return implode("\n", $lines);
    }

    /** 11..99, 101..399 (10 ga bo'linmaydigan), aralashtirilgan — HumoAuto bilan bir xil qoida. */
    private static function offsets(): array
    {
        $a = [];
        $b = [];
        for ($i = 11; $i <= 399; $i++) {
            if ($i % 10 !== 0 && $i !== 100) {
                if ($i < 100) {
                    $a[] = $i;
                } else {
                    $b[] = $i;
                }
            }
        }
        shuffle($a);
        shuffle($b);
        return array_merge($a, $b);
    }
}
