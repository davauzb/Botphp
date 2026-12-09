# Manga UZ — Telegram bot + pullik Mini App

O'zbek tilidagi manga/manhwa videolari uchun Telegram bot. Foydalanuvchilar Mini App (WebApp) ichida seriyalar va qismlarni ko'radi,
birinchi qismlar bepul, qolganlari **Premium** (to'lov **Telegram Stars ⭐** orqali).

## Imkoniyatlar

- **Mini App**: seriyalar katalogi (muqova bilan), qismlar ro'yxati, 🔒 qulflangan qismlar, Premium holati.
- **To'lov**: Telegram Stars (`XTR`) — raqamli kontent uchun Telegram talab qiladigan usul. Premium N kunga beriladi, qayta sotib olinsa muddat ustiga qo'shiladi.
- **Kontent himoyasi**: video foydalanuvchiga bot chatida `protect_content` bilan yuboriladi — forward qilib, saqlab bo'lmaydi.
- **Instagram'dan kelganlarni hisoblash**: `https://t.me/BOT?start=ig` havolasi orqali kelganlar `ig` manbasi bilan yoziladi (`/stats`).
- **Admin bot ichida**: seriya qo'shish, videoni izoh bilan yuborib qism qo'shish, statistika, to'lovni qaytarish.
- Xavfsizlik: Mini App so'rovlari Telegram `initData` imzosi bilan tekshiriladi, webhook maxfiy token bilan himoyalangan, takroriy to'lov xabarlari ikki marta hisoblanmaydi.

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

Foydalanuvchi buyruqlari: `/start`, `/premium`, `/paysupport`, `/terms`, `/help`.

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
