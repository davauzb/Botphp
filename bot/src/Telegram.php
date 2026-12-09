<?php
declare(strict_types=1);

/** Telegram Bot API uchun kichik mijoz. TG_DRY_RUN=1 bo'lsa so'rovlar yuborilmaydi (testlar uchun). */
final class Telegram
{
    /** @var array<int, array{0:string,1:array}> testlar uchun yuborilgan so'rovlar */
    public array $sent = [];

    public function __construct(private string $token)
    {
    }

    public function call(string $method, array $params = []): array
    {
        if (getenv('TG_DRY_RUN') === '1') {
            $this->sent[] = [$method, $params];
            if ($method === 'createInvoiceLink') {
                return ['ok' => true, 'result' => 'https://t.me/$test_invoice'];
            }
            return ['ok' => true, 'result' => true];
        }
        foreach ($params as $k => $v) {
            if (is_array($v)) {
                $params[$k] = json_encode($v, JSON_UNESCAPED_UNICODE);
            }
        }
        $ch = curl_init("https://api.telegram.org/bot{$this->token}/{$method}");
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $params,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
        ]);
        $raw = curl_exec($ch);
        curl_close($ch);
        $res = is_string($raw) ? json_decode($raw, true) : null;
        if (!is_array($res) || empty($res['ok'])) {
            error_log("Telegram {$method} xatosi: " . (is_string($raw) ? $raw : 'javob yo\'q'));
            return ['ok' => false, 'result' => null, 'description' => $res['description'] ?? 'xato'];
        }
        return $res;
    }

    /** Bot API orqali faylni yuklab oladi (Telegram cheklovi: 20 MB). Muvaffaqiyatli bo'lsa true. */
    public function downloadFile(string $fileId, string $dest): bool
    {
        if (getenv('TG_DRY_RUN') === '1') {
            $this->sent[] = ['getFile', ['file_id' => $fileId]];
            return file_put_contents($dest, 'test-video') !== false;
        }
        $res = $this->call('getFile', ['file_id' => $fileId]);
        $path = $res['result']['file_path'] ?? null;
        if (!is_string($path)) {
            return false;
        }
        $in = @fopen("https://api.telegram.org/file/bot{$this->token}/{$path}", 'rb');
        if (!$in) {
            return false;
        }
        $ok = file_put_contents($dest, $in) !== false;
        fclose($in);
        return $ok;
    }

    public function sendMessage(int $chatId, string $text, array $extra = []): array
    {
        return $this->call('sendMessage', ['chat_id' => $chatId, 'text' => $text, 'parse_mode' => 'HTML'] + $extra);
    }
}
