# Telegram bot (PHP)

## Imkoniyatlar
- `/start` va asosiy menyu
- Majburiy kanal obunasi
- Foydalanuvchilar bazasi (JSON)
- Admin panel: statistika, hammaga xabar yuborish
- Adminga murojaat va admin reply orqali javob

## O'rnatish
1. Hostingga `bot.php` va `config.example.php` ni yuklang (PHP 8+, cURL kerak).
2. `config.example.php` ni `config.php` qilib nusxalang, token va admin ID ni yozing.
3. Webhook o'rnating (brauzerda oching):
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://sayt.uz/bot.php`
4. Botga `/start` yozing.
