# Manga UZ — Telegram bot + pullik Mini App

O'zbek tilidagi manga/manhwa videolari uchun Telegram bot. Foydalanuvchilar Mini App (WebApp) ichida seriyalar va qismlarni ko'radi,
birinchi qismlar bepul, qolganlari **Premium** (to'lov **Telegram Stars ⭐** orqali).

## Imkoniyatlar

**Foydalanuvchi uchun**
- Zamonaviy Mini App: qidiruv, seriyalar katalogi («YANGI» belgisi bilan), seriya sahifasi, qismlar ro'yxati.
- Videolar **ilovaning o'zida** ko'riladi: o'z pleyeri, oldingi/keyingi qism, oxirida 5 soniyalik «Keyingi qism» va avtomatik o'tish.
- **Davom ettirish**: har bir qismda qayerda to'xtagani saqlanadi, bosh sahifada «Davom ettirish» qatori.
- **Kuzatish 🔔**: yangi qism chiqishi bilan bot xabar yuboradi (bosilganda shu qism ilovada ochiladi).
- Profil: Premium holati va muddati, yordam, shartlar. Telegram mavzusiga (yorug'/qorong'i) moslashadi.
- **To'lov**: Telegram Stars (`XTR`), Premium N kunga, qayta sotib olinsa muddat qo'shiladi.

**Xavfsizlik**
- Har bir API so'rovi Telegram `initData` imzosi (HMAC-SHA256) bilan tekshiriladi, eskirgan imzolar rad etiladi.
- Videolar `public` papkasidan tashqarida; faqat **shaxsiy, 2 soatlik imzolangan havola** orqali (foydalanuvchi + qism + muddat).
- Havola berilgandan keyin ham har so'rovda tekshiriladi: blok, Premium muddati, qaytarilgan to'lov — darhol to'xtaydi.
- Pleyer ustida **harakatlanuvchi suv belgisi** (foydalanuvchi ID): ekrandan yozib tarqatilgan video kimdan chiqqani ko'rinadi.
- So'rovlar cheklovi (rate limit): IP va foydalanuvchi bo'yicha; bot xabarlariga spam himoyasi.
- `/ban` / `/unban`, admin amallari jurnali (`audit_log`), webhook maxfiy token bilan, takroriy to'lov ikki marta hisoblanmaydi.
- Xavfsizlik sarlavhalari: CSP (faqat Telegram ichida ochiladi), HSTS, nosniff (`public/.htaccess`, nginx namunasi pastda).

## Tuzilma

```
bot/
├── config.example.php   # sozlamalar namunasi → config.php
├── setup.php            # webhook, menyu tugmasi, buyruqlarni o'rnatadi
├── public/              # ← veb-server ildizi (document root) SHU papka
│   ├── webhook.php      # Telegram update'lari
│   ├── api.php          # Mini App API
│   └── webapp/          # Mini App (HTML/CSS/JS)
├── src/                 # bot mantiqi, baza, Telegram mijozi
├── data/                # SQLite baza (public'dan tashqarida)
└── tests/run.php        # testlar: php tests/run.php
```

## O'rnatish

Kerak: PHP 8.1+ (`pdo_sqlite`, `curl`), **HTTPS** domen (Telegram webhook va Mini App faqat HTTPS bilan ishlaydi).

1. **Bot yarating**: @BotFather → `/newbot` → tokenni oling.
2. **Sozlamalar**: `cp config.example.php config.php` va to'ldiring (token, domen, admin ID — o'z ID ingizni @userinfobot dan bilasiz).
3. **Hosting**: veb-server ildizini `bot/public` papkasiga qarating. `data/` va `config.php` tashqaridan ochilmasligi kerak.
4. **Sozlash**: `php setup.php https://sizning-domen.uz/webhook.php`
5. **Mini App**: @BotFather → Bot Settings → Configure Mini App → `https://sizning-domen.uz/webapp/` (ixtiyoriy, menyu tugmasi `setup.php` da o'rnatiladi).
6. Botga `/start` yozing.

## Admin buyruqlari

| Buyruq | Vazifasi |
|---|---|
| `/add_series Nomi \| Tavsif \| muqova_URL` | Yangi seriya qo'shish (ID qaytaradi) |
| Video + izoh `#qism 1 1 bepul Nomi` | 1-seriyaga 1-qism (bepul) qo'shish |
| Video + izoh `#qism 1 2 Nomi` | 2-qism (premium). Shu raqam qayta yuborilsa yangilanadi |
| `/series` | Seriyalar ro'yxati |
| `/stats` | Foydalanuvchilar, premium, tushum (⭐), manbalar |
| `/refund TO'LOV_ID` | Stars to'lovini qaytarish va premiumni bekor qilish |
| `/set_file QISM_ID fayl.mp4` | FTP orqali yuklangan katta (20 MB+) videoni qismga bog'lash |
| `/ban ID`, `/unban ID` | Foydalanuvchini bloklash / blokdan chiqarish |

Foydalanuvchi buyruqlari: `/start`, `/premium`, `/paysupport`, `/terms`, `/help`.

## nginx namunasi

```nginx
server {
    server_name sizning-domen.uz;
    root /var/www/bot/public;          # faqat public papka
    index index.html;
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy no-referrer always;
    add_header Strict-Transport-Security "max-age=31536000" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://telegram.org; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; media-src 'self'; connect-src 'self'; frame-ancestors https://web.telegram.org https://*.telegram.org" always;
    location ~ /\. { deny all; }
    location ~ \.php$ { include fastcgi_params; fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name; fastcgi_pass unix:/run/php/php8.3-fpm.sock; }
}
```

## Demo (Telegram'siz)

`php -S 127.0.0.1:8080 -t public` va brauzerda `http://127.0.0.1:8080/webapp/?demo=1` — namunaviy ma'lumotlar bilan.

## Instagram bilan bog'lash

Instagram bio'ga: `https://t.me/BOT_USERNAME?start=ig`. Reels izohlariga: `...?start=reels`. `/stats` da qaysi manbadan qancha odam kelgani ko'rinadi.

## Telegram Stars → pul

Yig'ilgan Stars'ni @BotFather → Bot → Monetization / Balance bo'limida ko'rasiz. Ularni Fragment orqali (TON) yechib olish mumkin,
Telegram'ning ushlab turish muddati va shartlari amal qiladi — joriy qoidalarni Telegram sahifasidan tekshiring.

## Muhim: mualliflik huquqi

Pullik obuna orqali faqat **o'zingizga huquqi bor** yoki litsenziyalangan kontentni sotish mumkin. Ruxsatsiz tarjima qilingan manga/manhwani
pullik tarqatish mualliflik huquqini buzadi: Telegram botni bloklashi, to'lovlarni muzlatishi mumkin, huquq egalari esa da'vo qilishi mumkin.

## Testlar

```
php tests/run.php
```
