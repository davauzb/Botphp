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
        return $this->db->query('SELECT s.*, (SELECT COUNT(*) FROM episodes e WHERE e.series_id = s.id) AS episode_count,
                                        (SELECT MAX(created_at) FROM episodes e WHERE e.series_id = s.id) AS updated_at
                                 FROM series s ORDER BY updated_at IS NULL, updated_at DESC, s.id DESC')->fetchAll();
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
        $st = $this->db->prepare("SELECT id, number, title, is_premium, views, created_at, video_path != '' AS ready FROM episodes WHERE series_id = ? ORDER BY number");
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

    // ---------- xavfsizlik ----------

    /** Oyna ichida so'rovlarni sanaydi. Limitdan oshsa false. */
    public function rateHit(string $bucket, int $limit, int $windowSec): bool
    {
        $win = intdiv(time(), $windowSec);
        $this->db->prepare('INSERT INTO rate_limits (bucket, window, hits) VALUES (?, ?, 1)
                            ON CONFLICT(bucket, window) DO UPDATE SET hits = hits + 1')->execute([$bucket, $win]);
        $st = $this->db->prepare('SELECT hits FROM rate_limits WHERE bucket = ? AND window = ?');
        $st->execute([$bucket, $win]);
        if (random_int(1, 200) === 1) { // eski yozuvlarni vaqti-vaqti bilan tozalash
            $this->db->prepare('DELETE FROM rate_limits WHERE window < ?')->execute([$win - 2]);
        }
        return (int)$st->fetchColumn() <= $limit;
    }

    public function setBanned(int $userId, bool $banned): bool
    {
        $st = $this->db->prepare('UPDATE users SET banned = ? WHERE id = ?');
        $st->execute([$banned ? 1 : 0, $userId]);
        return $st->rowCount() === 1;
    }

    public function isBanned(int $userId): bool
    {
        return (int)($this->user($userId)['banned'] ?? 0) === 1;
    }

    public function audit(int $actorId, string $action, string $details = ''): void
    {
        $this->db->prepare('INSERT INTO audit_log (actor_id, action, details, created_at) VALUES (?,?,?,?)')
            ->execute([$actorId, $action, mb_substr($details, 0, 500), time()]);
    }

    // ---------- ko'rish tarixi ----------

    public function saveProgress(int $userId, int $episodeId, float $position, float $duration): void
    {
        $position = max(0, min($position, 86400));
        $duration = max(0, min($duration, 86400));
        $this->db->prepare('INSERT INTO progress (user_id, episode_id, position, duration, updated_at) VALUES (?,?,?,?,?)
                            ON CONFLICT(user_id, episode_id) DO UPDATE SET position = excluded.position,
                            duration = excluded.duration, updated_at = excluded.updated_at')
            ->execute([$userId, $episodeId, $position, $duration, time()]);
    }

    /** @return array<int, array{position: float, duration: float}> episode_id bo'yicha */
    public function progressMap(int $userId, int $seriesId): array
    {
        $st = $this->db->prepare('SELECT p.episode_id, p.position, p.duration FROM progress p
                                  JOIN episodes e ON e.id = p.episode_id WHERE p.user_id = ? AND e.series_id = ?');
        $st->execute([$userId, $seriesId]);
        $out = [];
        foreach ($st->fetchAll() as $r) {
            $out[(int)$r['episode_id']] = ['position' => (float)$r['position'], 'duration' => (float)$r['duration']];
        }
        return $out;
    }

    public function progressOf(int $userId, int $episodeId): float
    {
        $st = $this->db->prepare('SELECT position, duration FROM progress WHERE user_id = ? AND episode_id = ?');
        $st->execute([$userId, $episodeId]);
        $r = $st->fetch();
        // oxiriga yetib qolgan bo'lsa — boshidan
        if (!$r || ($r['duration'] > 0 && $r['position'] >= $r['duration'] * 0.95)) {
            return 0.0;
        }
        return (float)$r['position'];
    }

    /** Oxirgi ko'rilgan, tugallanmagan qismlar */
    public function continueWatching(int $userId, int $limit = 6): array
    {
        $st = $this->db->prepare("SELECT e.id, e.number, e.title, e.series_id, s.title AS series_title, s.cover_url,
                                         p.position, p.duration
                                  FROM progress p JOIN episodes e ON e.id = p.episode_id JOIN series s ON s.id = e.series_id
                                  WHERE p.user_id = ? AND p.duration > 0 AND p.position > 1 AND p.position < p.duration * 0.95
                                  ORDER BY p.updated_at DESC LIMIT ?");
        $st->execute([$userId, $limit]);
        return $st->fetchAll();
    }

    public function neighbour(int $seriesId, int $number, int $dir): ?array
    {
        $sql = $dir > 0
            ? 'SELECT id, number, is_premium FROM episodes WHERE series_id = ? AND number > ? ORDER BY number ASC LIMIT 1'
            : 'SELECT id, number, is_premium FROM episodes WHERE series_id = ? AND number < ? ORDER BY number DESC LIMIT 1';
        $st = $this->db->prepare($sql);
        $st->execute([$seriesId, $number]);
        return $st->fetch() ?: null;
    }

    // ---------- kuzatish ----------

    public function setFollow(int $userId, int $seriesId, bool $on): void
    {
        if ($on) {
            $this->db->prepare('INSERT OR IGNORE INTO follows (user_id, series_id, created_at) VALUES (?,?,?)')
                ->execute([$userId, $seriesId, time()]);
        } else {
            $this->db->prepare('DELETE FROM follows WHERE user_id = ? AND series_id = ?')->execute([$userId, $seriesId]);
        }
    }

    /** @return int[] */
    public function followedIds(int $userId): array
    {
        $st = $this->db->prepare('SELECT series_id FROM follows WHERE user_id = ?');
        $st->execute([$userId]);
        return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    }

    /** @return int[] bloklanmagan kuzatuvchilar */
    public function followers(int $seriesId): array
    {
        $st = $this->db->prepare('SELECT f.user_id FROM follows f JOIN users u ON u.id = f.user_id WHERE f.series_id = ? AND u.banned = 0');
        $st->execute([$seriesId]);
        return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    }

    public function episodeExists(int $seriesId, int $number): bool
    {
        $st = $this->db->prepare('SELECT 1 FROM episodes WHERE series_id = ? AND number = ?');
        $st->execute([$seriesId, $number]);
        return (bool)$st->fetchColumn();
    }

    public function seriesTitle(int $seriesId): string
    {
        $st = $this->db->prepare('SELECT title FROM series WHERE id = ?');
        $st->execute([$seriesId]);
        return (string)$st->fetchColumn();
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
            'banned'       => $q('SELECT COUNT(*) FROM users WHERE banned = 1'),
            'follows'      => $q('SELECT COUNT(*) FROM follows'),
            'views_7d'     => $q('SELECT COUNT(*) FROM progress WHERE updated_at > ' . ($now - 7 * 86400)),
            'stars_total'  => $q('SELECT COALESCE(SUM(stars),0) FROM payments WHERE refunded = 0'),
            'payments'     => $q('SELECT COUNT(*) FROM payments WHERE refunded = 0'),
            'sources'      => $sources,
        ];
    }
}
