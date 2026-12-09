<?php
declare(strict_types=1);

/**
 * Videolar uchun imzolangan, muddati cheklangan havola.
 * Havola faqat bitta foydalanuvchi va bitta qism uchun, ttl soniyadan keyin ishlamaydi.
 */
final class VideoLink
{
    public static function sign(int $episodeId, int $userId, int $exp, string $secret): string
    {
        return hash_hmac('sha256', "{$episodeId}|{$userId}|{$exp}", $secret);
    }

    public static function make(int $episodeId, int $userId, string $secret, int $ttl = 7200): string
    {
        $exp = time() + $ttl;
        $sig = self::sign($episodeId, $userId, $exp, $secret);
        return "stream.php?e={$episodeId}&u={$userId}&x={$exp}&s={$sig}";
    }

    public static function verify(int $episodeId, int $userId, int $exp, string $sig, string $secret): bool
    {
        return $exp >= time() && hash_equals(self::sign($episodeId, $userId, $exp, $secret), $sig);
    }

    /** Fayl nomi xavfsizmi (papkadan chiqib ketmaslik uchun) */
    public static function safeName(string $name): bool
    {
        return (bool)preg_match('/^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(mp4|webm|m4v)$/', $name);
    }
}
