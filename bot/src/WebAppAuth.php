<?php
declare(strict_types=1);

/**
 * Telegram Mini App initData tekshiruvi.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
final class WebAppAuth
{
    /** @return array|null tekshirilgan foydalanuvchi (id, first_name, ...) yoki null */
    public static function validate(string $initData, string $botToken, int $maxAgeSec = 86400): ?array
    {
        if ($initData === '') {
            return null;
        }
        parse_str($initData, $fields);
        $hash = $fields['hash'] ?? '';
        if (!is_string($hash) || $hash === '') {
            return null;
        }
        unset($fields['hash']);
        ksort($fields);
        $pairs = [];
        foreach ($fields as $k => $v) {
            $pairs[] = $k . '=' . $v;
        }
        $dataCheckString = implode("\n", $pairs);
        $secret = hash_hmac('sha256', $botToken, 'WebAppData', true);
        $calc = hash_hmac('sha256', $dataCheckString, $secret);
        if (!hash_equals($calc, $hash)) {
            return null;
        }
        $authDate = (int)($fields['auth_date'] ?? 0);
        if ($authDate <= 0 || time() - $authDate > $maxAgeSec) {
            return null;
        }
        $user = json_decode((string)($fields['user'] ?? ''), true);
        if (!is_array($user) || !isset($user['id'])) {
            return null;
        }
        return $user;
    }
}
