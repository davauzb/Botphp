<?php

/**
 * 🎁 KANALGA OBUNA BONUSI
 *
 * Mijoz kanal(lar)ga obuna bo'ladi → «✅ Tekshirish» → bot Telegram orqali (getChatMember) haqiqiy obunani tekshiradi
 * → balansga bonus tushadi. Har kanal uchun bir marta.
 *
 * Himoya:
 *  • obuna Telegram'ning o'zidan tekshiriladi (bot kanalda ADMIN bo'lishi shart — qo'shishda avtomatik tekshiriladi);
 *  • bonus olib, CHANNEL_HOLD_DAYS (standart 7) kun ichida kanaldan chiqsa — bonus qaytarib olinadi (fon tekshiruvi);
 *  • har kanalga byudjet: «necha kishiga» (limit) — tugaganda kanal o'zi yopiladi va adminga xabar keladi;
 *  • tekshirish tugmasi: daqiqasiga ko'pi bilan 6 marta.
 *
 * Admin: panel → Hamkorlar → «🎁 Kanalga obuna bonusi»: kanal qo'shish (@username yoki -100… ID), bonus, limit,
 * «📣 Hammaga xabar» (tayyor matn + «🎁 Bonusni olish» tugmasi → t.me/<bot>?start=bonus).
 */
class ChannelBonus
{
    public const MENU = '💸 Bonus';

    public static function ensureSchema(PDO $pdo): void
    {
        $pdo->exec('CREATE TABLE IF NOT EXISTS cb_channels (id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id TEXT NOT NULL UNIQUE, username TEXT, title TEXT,
            link TEXT, bonus INTEGER NOT NULL, max_users INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created INTEGER, created_by INTEGER)');
        $pdo->exec('CREATE TABLE IF NOT EXISTS cb_claims (channel_id INTEGER NOT NULL, tg INTEGER NOT NULL, amount INTEGER NOT NULL, ts INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT \'paid\', checked INTEGER DEFAULT 0, revoked_ts INTEGER, PRIMARY KEY (channel_id, tg))');
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_cb_claims_tg ON cb_claims(tg)');
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_cb_claims_chk ON cb_claims(status, ts)');
    }

    private static function pdo(): PDO
    {
        static $ok = false;
        $pdo = db();
        if (!$ok) {
            self::ensureSchema($pdo);
            $ok = true;
        }
        return $pdo;
    }

    public static function enabled(): bool
    {
        return (bool)Engine::c('CHANNEL_BONUS_ENABLED', true);
    }

    public static function holdDays(): int
    {
        return max(0, min(60, (int)Engine::c('CHANNEL_HOLD_DAYS', 7)));
    }

    /** Faol kanallar (byudjeti tugamaganlari). */
    public static function channels(bool $onlyActive = true): array
    {
        $sql = 'SELECT c.*, (SELECT COUNT(*) FROM cb_claims k WHERE k.channel_id = c.id AND k.status = \'paid\') AS paid_cnt,
                (SELECT COUNT(*) FROM cb_claims k WHERE k.channel_id = c.id AND k.status = \'revoked\') AS revoked_cnt,
                (SELECT COALESCE(SUM(amount),0) FROM cb_claims k WHERE k.channel_id = c.id AND k.status = \'paid\') AS paid_sum
                FROM cb_channels c' . ($onlyActive ? ' WHERE c.active = 1' : '') . ' ORDER BY c.id DESC';
        return self::pdo()->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    /** Menyuda «💸 Bonus» ko'rinsinmi (kamida bitta faol kanal). */
    public static function hasActive(): bool
    {
        if (!self::enabled()) {
            return false;
        }
        try {
            return (bool)self::pdo()->query('SELECT 1 FROM cb_channels WHERE active = 1 LIMIT 1')->fetchColumn();
        } catch (Throwable $e) {
            return false;
        }
    }

    /** Foydalanuvchi hali olmagan faol kanallar. */
    private static function pendingFor(int $tg): array
    {
        $st = self::pdo()->prepare('SELECT * FROM cb_channels c WHERE c.active = 1 AND NOT EXISTS (SELECT 1 FROM cb_claims k WHERE k.channel_id = c.id AND k.tg = ?) ORDER BY c.id');
        $st->execute([$tg]);
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    public static function botUsername(): string
    {
        if (defined('BOT_USERNAME') && BOT_USERNAME !== '' && BOT_USERNAME !== 'BOT_USERNAME_HERE') {
            return ltrim((string)BOT_USERNAME, '@');
        }
        $kv = Engine::kvGet('bot_username');
        if ($kv && (string)$kv['v'] !== '') {
            return (string)$kv['v'];
        }
        $r = Telegram::call('getMe');
        $u = (string)($r['result']['username'] ?? '');
        if ($u !== '') {
            Engine::kvSet('bot_username', $u);
        }
        return $u;
    }

    private static function money(int $v): string
    {
        return number_format($v, 0, '', ' ') . " so'm";
    }

    /** Obunani Telegram'dan tekshirish: true | false | null (tekshirib bo'lmadi — bot admin emas yoki tarmoq). */
    private static function isMember(string $chatId, int $tg): ?bool
    {
        $r = Telegram::call('getChatMember', ['chat_id' => $chatId, 'user_id' => $tg]);
        if (empty($r['ok'])) {
            return null;
        }
        $st = (string)($r['result']['status'] ?? '');
        if (in_array($st, ['creator', 'administrator', 'member'], true)) {
            return true;
        }
        if ($st === 'restricted') {
            return !empty($r['result']['is_member']);
        }
        return false;
    }

    // ------------------------------------------------------------------ mijoz oqimi

    public static function show(int $tg, int $editMsg = 0): void
    {
        $list = self::enabled() ? self::pendingFor($tg) : [];
        if (!$list) {
            $got = self::pdo()->prepare("SELECT COALESCE(SUM(amount),0) FROM cb_claims WHERE tg = ? AND status = 'paid'");
            $got->execute([$tg]);
            $sum = (int)$got->fetchColumn();
            $txt = $sum > 0
                ? "🎉 Siz barcha kanal bonuslarini oldingiz — jami <b>" . self::money($sum) . "</b>. Rahmat!\n\nYangi kanal qo'shilganda xabar beramiz 🔔\n\n💡 Do'stlaringizni taklif qiling — «🎁 Referal» bo'limida yana bonus bor."
                : "Hozircha faol bonus yo'q. Yangi kanal qo'shilganda xabar beramiz 🔔\n\n💡 «🎁 Referal» bo'limida do'stlarni taklif qilib bonus olishingiz mumkin.";
            $editMsg ? Telegram::call('editMessageText', ['chat_id' => $tg, 'message_id' => $editMsg, 'text' => $txt, 'parse_mode' => 'HTML'])
                : Telegram::sendMessage($tg, $txt);
            return;
        }
        $total = array_sum(array_map(fn($c) => (int)$c['bonus'], $list));
        $lines = [];
        $kb = [];
        foreach ($list as $i => $c) {
            $lines[] = ($i + 1) . ". <b>" . Telegram::escape((string)$c['title']) . "</b> — <b>+" . self::money((int)$c['bonus']) . "</b>";
            if (!empty($c['link'])) {
                $kb[] = [['text' => "➕ " . mb_substr((string)$c['title'], 0, 28) . " · +" . number_format((int)$c['bonus'], 0, '', ' '), 'url' => (string)$c['link']]];
            }
        }
        $kb[] = [['text' => "✅ Obuna bo'ldim — tekshirish", 'callback_data' => 'cbn:chk']];
        $hold = self::holdDays();
        $txt = "🎁 <b>Kanalga obuna bo'ling — pul sovg'a qilamiz!</b>\n\n"
            . implode("\n", $lines) . "\n\n"
            . (count($list) > 1 ? "💰 Jami: <b>" . self::money($total) . "</b>\n\n" : '')
            . "1️⃣ Kanal tugmasini bosing va <b>obuna bo'ling</b>\n"
            . "2️⃣ Qaytib, «✅ Obuna bo'ldim» tugmasini bosing\n"
            . "3️⃣ Bonus darhol balansingizga tushadi — taqdimot, mustaqil ish va boshqa xizmatlarga ishlating 🚀"
            . ($hold > 0 ? "\n\n<i>⚠️ $hold kun ichida kanaldan chiqilsa, bonus qaytarib olinadi.</i>" : '');
        if ($editMsg) {
            Telegram::call('editMessageText', ['chat_id' => $tg, 'message_id' => $editMsg, 'text' => $txt, 'parse_mode' => 'HTML',
                'disable_web_page_preview' => true, 'reply_markup' => json_encode(['inline_keyboard' => $kb])]);
        } else {
            Telegram::sendMessage($tg, $txt, ['inline_keyboard' => $kb]);
        }
    }

    /** «✅ Tekshirish»: qaytadi — callback uchun qisqa javob matni. */
    public static function check(int $tg, int $msgId): string
    {
        if (!self::enabled()) {
            return 'Bonus hozircha yopiq';
        }
        if (!AdminSecurity::rate('cbchk:' . $tg, 6, 60)) {
            return "Juda tez-tez — bir daqiqadan keyin qayta urinib ko'ring";
        }
        $pdo = self::pdo();
        $got = [];
        $missing = [];
        $broken = 0;
        foreach (self::pendingFor($tg) as $c) {
            $m = self::isMember((string)$c['chat_id'], $tg);
            if ($m === null) {
                $broken++;
                continue;
            }
            if (!$m) {
                $missing[] = $c;
                continue;
            }
            $amount = (int)$c['bonus'];
            $pdo->exec('BEGIN IMMEDIATE');
            try {
                // byudjet: limitga yetgan bo'lsa — bonus berilmaydi, kanal yopiladi
                if ((int)$c['max_users'] > 0) {
                    $cnt = $pdo->prepare('SELECT COUNT(*) FROM cb_claims WHERE channel_id = ?');
                    $cnt->execute([$c['id']]);
                    if ((int)$cnt->fetchColumn() >= (int)$c['max_users']) {
                        $pdo->prepare('UPDATE cb_channels SET active = 0 WHERE id = ?')->execute([$c['id']]);
                        $pdo->exec('COMMIT');
                        Telegram::notifyAdmin("🎁 «" . Telegram::escape((string)$c['title']) . "» kanal bonusi limiti tugadi ({$c['max_users']} kishi) — avtomatik yopildi.");
                        continue;
                    }
                }
                $ins = $pdo->prepare('INSERT OR IGNORE INTO cb_claims (channel_id, tg, amount, ts, checked) VALUES (?,?,?,?,?)');
                $ins->execute([$c['id'], $tg, $amount, time(), time()]);
                if ($ins->rowCount()) {
                    $pdo->prepare('UPDATE users SET balance = balance + ? WHERE telegram_id = ?')->execute([$amount, $tg]);
                    $got[] = $c;
                }
                $pdo->exec('COMMIT');
            } catch (Throwable $e) {
                $pdo->exec('ROLLBACK');
                logError('chbonus', $e->getMessage());
            }
        }
        if ($got) {
            $sum = array_sum(array_map(fn($c) => (int)$c['bonus'], $got));
            $bal = $pdo->prepare('SELECT balance FROM users WHERE telegram_id = ?');
            $bal->execute([$tg]);
            Telegram::sendMessage($tg, "🎉 <b>Tabriklaymiz! +" . self::money($sum) . "</b> balansingizga qo'shildi!\n"
                . implode("\n", array_map(fn($c) => "✅ " . Telegram::escape((string)$c['title']), $got))
                . "\n\n💰 Balans: <b>" . self::money((int)$bal->fetchColumn()) . "</b>\n"
                . "Endi taqdimot, mustaqil ish yoki referat buyurtma qiling — pastdagi menyudan 👇", mainMenu());
            if ($missing) {
                self::show($tg);                         // qolgan kanallar ro'yxati
            } elseif ($msgId) {
                Telegram::call('deleteMessage', ['chat_id' => $tg, 'message_id' => $msgId]);
            }
            return "🎉 +" . self::money($sum);
        }
        if ($missing) {
            return "❌ Hali obuna bo'lmagansiz: " . mb_substr(implode(', ', array_map(fn($c) => (string)$c['title'], $missing)), 0, 150)
                . ". Avval kanal tugmasini bosib, obuna bo'ling.";
        }
        if ($broken) {
            logError('chbonus', "getChatMember ishlamadi — bot kanalda admin emasmi?");
            return "Tekshirib bo'lmadi — birozdan keyin qayta urinib ko'ring";
        }
        self::show($tg, $msgId);
        return 'Barcha bonuslar olingan';
    }

    // ------------------------------------------------------------------ fon: chiqib ketganlarni tekshirish

    /** Maintenance'dan: ushlab turish muddatidagi bonuslarni 12 soatda bir marta qayta tekshiradi. */
    public static function sweep(float $until): void
    {
        $hold = self::holdDays();
        if ($hold <= 0 || !self::enabled() || !(bool)Engine::c('CHANNEL_CHECK_LEAVE', true)) {
            return;
        }
        $pdo = self::pdo();
        $now = time();
        $st = $pdo->prepare("SELECT k.*, c.chat_id, c.title FROM cb_claims k JOIN cb_channels c ON c.id = k.channel_id
            WHERE k.status = 'paid' AND k.ts > ? AND k.checked < ? ORDER BY k.checked LIMIT 60");
        $st->execute([$now - $hold * 86400, $now - 12 * 3600]);
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $k) {
            if (microtime(true) > $until - 3) {
                return;
            }
            $m = self::isMember((string)$k['chat_id'], (int)$k['tg']);
            $pdo->prepare('UPDATE cb_claims SET checked = ? WHERE channel_id = ? AND tg = ?')->execute([$now, $k['channel_id'], $k['tg']]);
            if ($m !== false) {
                continue;                               // obuna yoki tekshirib bo'lmadi — tegmaymiz
            }
            $u = $pdo->prepare("UPDATE cb_claims SET status = 'revoked', revoked_ts = ? WHERE channel_id = ? AND tg = ? AND status = 'paid'");
            $u->execute([$now, $k['channel_id'], $k['tg']]);
            if (!$u->rowCount()) {
                continue;
            }
            $amount = (int)$k['amount'];
            $pdo->prepare('UPDATE users SET balance = MAX(0, balance - ?) WHERE telegram_id = ?')->execute([$amount, $k['tg']]);
            try {
                Telegram::sendMessage((int)$k['tg'], "⚠️ Siz «" . Telegram::escape((string)$k['title']) . "» kanalidan chiqdingiz — obuna bonusi (" . self::money($amount)
                    . ") balansingizdan qaytarib olindi.\nQayta obuna bo'lsangiz ham bonus qayta berilmaydi.");
            } catch (Throwable $e) {
            }
            usleep(60000);
        }
    }

    // ------------------------------------------------------------------ admin

    /** Kanal qo'shish/yangilash: @username, t.me/username yoki -100… ID. Bot kanalda admin bo'lishi tekshiriladi. */
    public static function save(int $admin, string $ref, int $bonus, int $maxUsers, ?int $id = null): array
    {
        if ($bonus < 100 || $bonus > 1000000) {
            return ['ok' => false, 'msg' => "Bonus 100 – 1 000 000 so'm oralig'ida bo'lsin"];
        }
        $maxUsers = max(0, min(1000000, $maxUsers));
        $pdo = self::pdo();
        if ($id) {
            $pdo->prepare('UPDATE cb_channels SET bonus = ?, max_users = ? WHERE id = ?')->execute([$bonus, $maxUsers, $id]);
            AdminSecurity::audit('cb_edit', $admin, (string)$id, "bonus=$bonus max=$maxUsers");
            return ['ok' => true, 'msg' => 'Saqlandi'];
        }
        $ref = trim($ref);
        $ref = preg_replace('#^(https?://)?(t\.me|telegram\.me)/#i', '', $ref) ?? $ref;
        $chat = preg_match('/^-100\d{6,}$/', $ref) ? $ref : '@' . ltrim($ref, '@');
        if (!preg_match('/^(-100\d{6,}|@[A-Za-z][A-Za-z0-9_]{3,31})$/', $chat)) {
            return ['ok' => false, 'msg' => "Kanalni @username yoki -100… ID ko'rinishida kiriting (yopiq kanal uchun — ID)"];
        }
        $info = Telegram::call('getChat', ['chat_id' => $chat]);
        if (empty($info['ok'])) {
            return ['ok' => false, 'msg' => "Kanal topilmadi yoki bot unga qo'shilmagan. Avval botni kanalga ADMIN qilib qo'shing."];
        }
        $r = $info['result'];
        if (!in_array($r['type'] ?? '', ['channel', 'supergroup'], true)) {
            return ['ok' => false, 'msg' => 'Bu kanal yoki guruh emas'];
        }
        $me = Telegram::call('getMe');
        $botId = (int)($me['result']['id'] ?? 0);
        $bm = Telegram::call('getChatMember', ['chat_id' => $chat, 'user_id' => $botId]);
        if (!in_array((string)($bm['result']['status'] ?? ''), ['administrator', 'creator'], true)) {
            return ['ok' => false, 'msg' => "Bot bu kanalda ADMIN emas — obunani tekshira olmaydi. Kanal sozlamalari → Administratorlar → botni qo'shing."];
        }
        $chatId = (string)($r['id'] ?? $chat);
        $username = (string)($r['username'] ?? '');
        $link = $username !== '' ? 'https://t.me/' . $username : (string)($r['invite_link'] ?? '');
        if ($link === '') {
            $inv = Telegram::call('createChatInviteLink', ['chat_id' => $chatId, 'name' => 'Bot bonusi']);
            $link = (string)($inv['result']['invite_link'] ?? '');
        }
        if ($link === '') {
            return ['ok' => false, 'msg' => "Yopiq kanal havolasini olib bo'lmadi — botga «Taklif havolasi yaratish» huquqini bering"];
        }
        $title = mb_substr((string)($r['title'] ?? $username), 0, 80);
        try {
            $pdo->prepare('INSERT INTO cb_channels (chat_id, username, title, link, bonus, max_users, active, created, created_by) VALUES (?,?,?,?,?,?,1,?,?)')
                ->execute([$chatId, $username, $title, $link, $bonus, $maxUsers, time(), $admin]);
        } catch (Throwable $e) {
            return ['ok' => false, 'msg' => "Bu kanal allaqachon qo'shilgan"];
        }
        AdminSecurity::audit('cb_add', $admin, $chatId, "bonus=$bonus max=$maxUsers");
        return ['ok' => true, 'msg' => "✅ «{$title}» qo'shildi. Endi «📣 Hammaga xabar» bilan e'lon qiling.", 'id' => (int)$pdo->lastInsertId()];
    }

    public static function toggle(int $admin, int $id, bool $on): array
    {
        self::pdo()->prepare('UPDATE cb_channels SET active = ? WHERE id = ?')->execute([$on ? 1 : 0, $id]);
        AdminSecurity::audit('cb_toggle', $admin, (string)$id, $on ? 'on' : 'off');
        return ['ok' => true, 'msg' => $on ? 'Yoqildi' : "To'xtatildi"];
    }

    public static function delete(int $admin, int $id): array
    {
        $pdo = self::pdo();
        $pdo->prepare('DELETE FROM cb_channels WHERE id = ?')->execute([$id]);
        $pdo->prepare('DELETE FROM cb_claims WHERE channel_id = ?')->execute([$id]);
        AdminSecurity::audit('cb_delete', $admin, (string)$id);
        return ['ok' => true, 'msg' => "O'chirildi (berilgan bonuslar balanslarda qoladi)"];
    }

    /** E'lon matni (admin o'zgartirishi mumkin; **qalin** ishlaydi). */
    public static function defaultText(array $c): string
    {
        $b = number_format((int)$c['bonus'], 0, '', ' ');
        $hold = self::holdDays();
        return "🎁 **YANGI KANAL — OBUNA UCHUN {$b} SO'M SOVG'A!**\n\n"
            . "Bizning yangi kanalimiz: **" . $c['title'] . "**\n"
            . "Unda foydali maslahatlar, yangiliklar va maxsus aksiyalar bo'ladi.\n\n"
            . "✅ Obuna bo'ling — balansingizga darhol **{$b} so'm** tushadi!\n"
            . "💡 Bu pulga taqdimot, mustaqil ish yoki referat buyurtma qilishingiz mumkin.\n\n"
            . "👇 Pastdagi tugmani bosing — 1 daqiqa ham ketmaydi"
            . ($hold > 0 ? "\n\n__Bonus kanalda qolganlar uchun: {$hold} kun ichida chiqilsa, qaytarib olinadi.__" : '');
    }

    public static function announce(int $admin, int $id, string $text, string $seg, bool $test): array
    {
        $st = self::pdo()->prepare('SELECT * FROM cb_channels WHERE id = ?');
        $st->execute([$id]);
        $c = $st->fetch(PDO::FETCH_ASSOC);
        if (!$c) {
            return ['ok' => false, 'msg' => 'Kanal topilmadi'];
        }
        if (!(int)$c['active']) {
            return ['ok' => false, 'msg' => "Kanal bonusi o'chiq — avval yoqing"];
        }
        $bot = self::botUsername();
        if ($bot === '') {
            return ['ok' => false, 'msg' => "Bot username aniqlanmadi"];
        }
        $text = trim($text) !== '' ? $text : self::defaultText($c);
        $btnUrl = 'https://t.me/' . $bot . '?start=bonus';
        $btn = '🎁 Bonusni olish';
        if ($test) {
            return Maintenance::test($admin, $text, $btn, $btnUrl);
        }
        return Maintenance::create($admin, $text, $btn, $btnUrl, isset(Maintenance::SEGMENTS[$seg]) ? $seg : 'all');
    }

    public static function stats(): array
    {
        $pdo = self::pdo();
        $row = $pdo->query("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN status='paid' THEN amount END),0) AS paid,
            SUM(status='revoked') AS rev FROM cb_claims")->fetch(PDO::FETCH_ASSOC) ?: [];
        $today = $pdo->prepare('SELECT COUNT(*) FROM cb_claims WHERE ts > ?');
        $today->execute([time() - 86400]);
        return ['claims' => (int)($row['n'] ?? 0), 'paid' => (int)($row['paid'] ?? 0), 'revoked' => (int)($row['rev'] ?? 0), 'day' => (int)$today->fetchColumn()];
    }
}
