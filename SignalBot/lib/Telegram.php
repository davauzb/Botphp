<?php
/** Telegram Bot API bilan ishlash va WebApp initData tekshiruvi. */
final class Telegram
{
    public function __construct(private string $token) {}

    public function call(string $method, array $p = []): array
    {
        $ch = curl_init("https://api.telegram.org/bot{$this->token}/$method");
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'], CURLOPT_POSTFIELDS => json_encode($p)]);
        $r = curl_exec($ch); curl_close($ch);
        return json_decode((string)$r, true) ?: ['ok' => false];
    }

    public function send(int $chat, string $html, array $kb = null): array
    {
        $p = ['chat_id' => $chat, 'text' => $html, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true];
        if ($kb) $p['reply_markup'] = $kb;
        return $this->call('sendMessage', $p);
    }

    public static function webAppButton(string $text, string $url): array
    {
        return ['inline_keyboard' => [[['text' => $text, 'web_app' => ['url' => $url]]]]];
    }

    /**
     * WebApp initData imzosini tekshiradi (Telegram hujjatidagi algoritm).
     * Qaytaradi: foydalanuvchi massivi yoki null.
     */
    public static function verifyInitData(string $initData, string $token, int $maxAge = 86400): ?array
    {
        parse_str($initData, $d);
        if (empty($d['hash'])) return null;
        $hash = $d['hash']; unset($d['hash']);
        ksort($d);
        $check = implode("\n", array_map(fn($k, $v) => "$k=$v", array_keys($d), $d));
        $secret = hash_hmac('sha256', $token, 'WebAppData', true);
        if (!hash_equals(hash_hmac('sha256', $check, $secret), $hash)) return null;
        if (isset($d['auth_date']) && time() - (int)$d['auth_date'] > $maxAge) return null;
        return json_decode($d['user'] ?? 'null', true);
    }
}
