# 🎬 AI Video Bot (Higgsfield uslubida) — Telegram, PHP

Foydalanuvchi rasm yoki matn yuboradi, kamera harakati (Dolly, Orbit, Crash Zoom, FPV...) va AI modelni (Kling, Hailuo, Veo) tanlaydi. Bot **fal.ai** orqali video yasab, tayyor bo'lgach chatga yuboradi.

## Imkoniyatlar
- 🖼 **Rasmdan video** — rasmni jonlantirish
- ✍️ **Matndan video** — 9:16 / 16:9 / 1:1 format
- 🎥 10 xil kamera harakati (`config.php` → `motions`, xohlagancha qo'shasiz)
- 🤖 Bir nechta AI model, har birining kredit narxi (`config.php` → `models`)
- 💰 Kredit tizimi: yangi foydalanuvchiga bepul kredit beriladi, xato bo'lsa kredit avtomatik qaytadi
- 👑 Admin buyruqlari: `/add USER_ID SONI`, `/stats`

## Kerakli narsalar
- PHP 8.1+ (`curl`, `pdo_sqlite` kengaytmalari bilan)
- Telegram bot tokeni: [@BotFather](https://t.me/BotFather) → `/newbot`
- fal.ai API kaliti: https://fal.ai/dashboard/keys (balansga pul qo'yish kerak, bitta video taxminan $0.1–0.5)

## O'rnatish
```bash
cd aivideo
cp config.example.php config.php
# config.php ni oching: bot_token, fal_key va admin_ids ni yozing
```

### Variant A — eng oson (kompyuter yoki VPS, webhooksiz)
```bash
php bot.php --poll
```
Bot ham, video tekshiruvchi ham bitta jarayonda ishlaydi.

### Variant B — hosting (webhook)
1. `aivideo` papkasini hostingga yuklang (HTTPS bo'lishi shart).
2. Webhookni o'rnating:
   ```bash
   php setwebhook.php https://sizning-sayt.uz/aivideo/bot.php
   ```
3. Cron qo'shing (har daqiqada tayyor videolarni yuboradi):
   ```
   * * * * * php /yo'l/aivideo/worker.php
   ```

## Sozlash
- **Model ID lari** fal.ai'da yangilanib turadi. Yangi model chiqsa, https://fal.ai/models dan ID sini olib, `config.php` dagi `i2v` / `t2v` ga yozing.
- **Narxlar:** `cost` qiymati (kredit hisobida).
- **Bepul kredit:** `free_credits`.

## Test
```bash
php tests/run_test.php
```
Soxta Telegram va fal.ai server bilan butun jarayonni sinaydi, haqiqiy kalit kerak emas.

## Fayllar
| Fayl | Vazifasi |
|---|---|
| `bot.php` | Webhook kirish nuqtasi / `--poll` rejimi |
| `worker.php` | fal.ai navbatini tekshirib, tayyor videoni yuboradi |
| `src/App.php` | Botning butun mantig'i |
| `config.example.php` | Sozlamalar namunasi |
| `setwebhook.php` | Webhookni o'rnatish |
