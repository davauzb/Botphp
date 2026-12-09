<?php
declare(strict_types=1);

/** Ma'lumotlar bazasi bilan ishlash */
final class Store
{
    public function __construct(private PDO $db)
    {
    }

    public function touchUser(array $u, ?string $source = null): array
    {
        $now = time();
        $st = $this->db->prepare('SELECT * FROM users WHERE id = ?');
        $st->execute([(int)$u['id']]);
        $row = $st->fetch();
        if (!$row) {
            $this->db->prepare('INSERT INTO users (id, first_name, username, source, created_at, last_seen) VALUES (?,?,?,?,?,?)')
                ->execute([(int)$u['id'], $u['first_name'] ?? '', $u['username'] ?? null, $source, $now, $now]);
        } else {
            $this->db->prepare('UPDATE users SET first_name = ?, username = ?, last_seen = ? WHERE id = ?')
                ->execute([$u['first_name'] ?? '', $u['username'] ?? null, $now, (int)$u['id']]);
        }
        return $this->user((int)$u['id']);
    }

    public function user(int $id): array
    {
        $st = $this->db->prepare('SELECT * FROM users WHERE id = ?');
        $st->execute([$id]);
        return $st->fetch() ?: [];
    }

    public function isPremium(int $userId): bool
    {
        $u = $this->user($userId);
        return $u && (int)$u['premium_until'] > time();
    }

    /** Premiumni uzaytiradi (amaldagi muddat ustiga qo'shiladi) */
    public function grantPremium(int $userId, int $days): int
    {
        $u = $this->user($userId);
        $base = max(time(), (int)($u['premium_until'] ?? 0));
        $until = $base + $days * 86400;
        $this->db->prepare('UPDATE users SET premium_until = ? WHERE id = ?')->execute([$until, $userId]);
        return $until;
    }

    public function revokePremiumDays(int $userId, int $days): void
    {
        $u = $this->user($userId);
        $until = max(0, (int)($u['premium_until'] ?? 0) - $days * 86400);
        $this->db->prepare('UPDATE users SET premium_until = ? WHERE id = ?')->execute([$until, $userId]);
    }

    /** @return bool to'lov yangi bo'lsa true (takroriy xabarlardan himoya) */
    public function recordPayment(int $userId, int $stars, string $chargeId, string $payload): bool
    {
        $st = $this->db->prepare('INSERT OR IGNORE INTO payments (user_id, stars, telegram_charge_id, payload, created_at) VALUES (?,?,?,?,?)');
        $st->execute([$userId, $stars, $chargeId, $payload, time()]);
        return $st->rowCount() === 1;
    }

    public function payment(string $chargeId): ?array
    {
        $st = $this->db->prepare('SELECT * FROM payments WHERE telegram_charge_id = ?');
        $st->execute([$chargeId]);
        return $st->fetch() ?: null;
    }

    public function markRefunded(string $chargeId): void
    {
        $this->db->prepare('UPDATE payments SET refunded = 1 WHERE telegram_charge_id = ?')->execute([$chargeId]);
    }

    public function addSeries(string $title, string $description, string $coverUrl): int
    {
        $this->db->prepare('INSERT INTO series (title, description, cover_url, created_at) VALUES (?,?,?,?)')
            ->execute([$title, $description, $coverUrl, time()]);
        return (int)$this->db->lastInsertId();
    }

    public function seriesList(): array
    {
        return $this->db->query('SELECT s.*, (SELECT COUNT(*) FROM episodes e WHERE e.series_id = s.id) AS episode_count
                                 FROM series s ORDER BY s.id DESC')->fetchAll();
    }

    public function seriesExists(int $id): bool
    {
        $st = $this->db->prepare('SELECT 1 FROM series WHERE id = ?');
        $st->execute([$id]);
        return (bool)$st->fetchColumn();
    }

    /** Qism qo'shadi yoki shu raqamdagisini yangilaydi */
    public function upsertEpisode(int $seriesId, int $number, string $title, string $fileId, bool $premium): int
    {
        $this->db->prepare('INSERT INTO episodes (series_id, number, title, file_id, is_premium, created_at) VALUES (?,?,?,?,?,?)
                            ON CONFLICT(series_id, number) DO UPDATE SET title = excluded.title, file_id = excluded.file_id, is_premium = excluded.is_premium')
            ->execute([$seriesId, $number, $title, $fileId, $premium ? 1 : 0, time()]);
        $st = $this->db->prepare('SELECT id FROM episodes WHERE series_id = ? AND number = ?');
        $st->execute([$seriesId, $number]);
        return (int)$st->fetchColumn();
    }

    public function setVideoPath(int $episodeId, string $fileName): bool
    {
        $st = $this->db->prepare('UPDATE episodes SET video_path = ? WHERE id = ?');
        $st->execute([$fileName, $episodeId]);
        return $st->rowCount() === 1;
    }

    public function episodes(int $seriesId): array
    {
        $st = $this->db->prepare("SELECT id, number, title, is_premium, views, video_path != '' AS ready FROM episodes WHERE series_id = ? ORDER BY number");
        $st->execute([$seriesId]);
        return $st->fetchAll();
    }

    public function episode(int $id): ?array
    {
        $st = $this->db->prepare('SELECT e.*, s.title AS series_title FROM episodes e JOIN series s ON s.id = e.series_id WHERE e.id = ?');
        $st->execute([$id]);
        return $st->fetch() ?: null;
    }

    public function countView(int $episodeId): void
    {
        $this->db->prepare('UPDATE episodes SET views = views + 1 WHERE id = ?')->execute([$episodeId]);
    }

    public function stats(): array
    {
        $q = fn(string $sql) => (int)$this->db->query($sql)->fetchColumn();
        $now = time();
        $sources = $this->db->query("SELECT COALESCE(source, 'boshqa') AS source, COUNT(*) AS n FROM users GROUP BY 1 ORDER BY 2 DESC")->fetchAll();
        return [
            'users'        => $q('SELECT COUNT(*) FROM users'),
            'active_7d'    => $q('SELECT COUNT(*) FROM users WHERE last_seen > ' . ($now - 7 * 86400)),
            'premium'      => $q('SELECT COUNT(*) FROM users WHERE premium_until > ' . $now),
            'stars_total'  => $q('SELECT COALESCE(SUM(stars),0) FROM payments WHERE refunded = 0'),
            'payments'     => $q('SELECT COUNT(*) FROM payments WHERE refunded = 0'),
            'sources'      => $sources,
        ];
    }
}
