# SignalBot — shaxsiy, haqqoniy signal boti (Telegram + WebApp)

Faqat o'zingiz uchun. Har bir signal yonida **haqiqiy tarixiy natija** turadi: yutuq ham, zarar ham.
Hech narsa yashirilmaydi va "100%" degan va'da yo'q.

> ⚠️ **Muhim.** Hech qanday strategiya kelajakni bilmaydi. Foizlar — o'tmishdagi test natijasi.
> Bitta savdoda balansning 1–2% dan ortig'ini xavfga qo'ymang. Bu moliyaviy maslahat emas.

## Qanday ishlaydi

**Strategiya: ko'p vaqt oralig'idagi "trend + pullback"** (`lib/Strategy.php`)

| Guruh | Ball | Nima tekshiriladi |
|---|---|---|
| Katta trend (4h) | 30 | EMA200 ustida/ostida, EMA50 va EMA200 tartibi, ADX > 20 va +DI/−DI yo'nalishi |
| Trend (1h) | 20 | EMA20/50/200 tartibi, narx EMA200 ga nisbatan, ADX > 18 |
| Kirish | 30 | EMA20–50 zonasiga pullback, RSI qaytishi, MACD burilishi, trigger sham |
| Risk | 20 | Qarshilikgacha ≥ 2R joy, normal volatillik, narx cho'zilib ketmagan |

**Majburiy shartlar.** Bulardan biri bajarilmasa, ball qancha bo'lmasin signal **yo'q**:
- katta trend tasdiqlaydi;
- pullback va trigger sham bor;
- qarshilikgacha kamida 1.2R joy bor;
- volatillik me'yorda;
- forex uchun London yoki Nyu-York sessiyasi.

**SL va TP:**
- **SL** oxirgi swing ortiga qo'yiladi, masofasi 1–2.5 ATR. Swing 2.5 ATR dan uzoq bo'lsa, savdo o'tkazib yuboriladi.
- **TP1 / TP2 / TP3** = 1R / 2R / 3R. Yopish ulushi 50% / 30% / 20%.
- TP1 dan keyin SL zararsizlikka (kirish narxiga), TP2 dan keyin TP1 ga ko'chiriladi.

**Haqqoniy hisob** (`lib/Backtester.php`):
- *Oldindan ko'rish yo'q.* Signal yopilgan shamda chiqadi, kirish keyingi sham ochilishida bo'ladi.
- *Pessimistik.* Bitta shamda ham SL, ham TP tegsa, SL deb hisoblanadi. Spred ham hisobga olinadi.
- *Walk-forward.* Ball chegarasi tarixning birinchi 70% qismida tanlanadi. Signal yonidagi foiz esa strategiya **ko'rmagan** oxirgi 30% dan olinadi.
- *Wilson 95% quyi chegarasi.* Kichik namunada "80%" chiqib qolsa ham, bot "kamida X%" deb ehtiyotkor raqamni ko'rsatadi.
- *Ustunlik yo'q bo'lsa — signal yo'q.* Instrument tarixiy testda o'rtacha zarar ko'rsatsa, bot u bo'yicha signal **yubormaydi**.
- *Haqiqiy jurnal.* Har bir yuborilgan signal avtomatik kuzatiladi: TP1, TP2, SL, natija R da. Statistika shu haqiqiy natijalardan hisoblanadi.

## WebApp bo'limlari
- **Bozor:** barcha instrumentlar, BUY/SELL ballari, har birida "ustunlik bor/yo'q".
- **Tahlil:** grafik (EMA va SL/TP chiziqlari), har bir shart bo'yicha ball, signal bo'lmasa — sababi.
- **Signallar:** ochiq va yopilgan signallar jurnali, zararlar ham.
- **Natija:** haqiqiy statistika, kapital egri chizig'i, maksimal pasayish, eng uzun zarar seriyasi.
- **Test:** backtest; ball chegarasi bo'yicha o'qitish va test natijalari jadvali.
- **Lot:** balans, risk % va SL bo'yicha lot hajmi.

## O'rnatish
1. HTTPS'li hosting kerak (PHP 8.1+, `pdo_sqlite`, `curl`). `SignalBot` papkasini serverga yuklang.
2. `config.example.php` faylini `config.php` nomi bilan nusxalang va to'ldiring:
   - `bot_token` — @BotFather'dan;
   - `owner_id` — o'z Telegram ID'ingiz. Botga yozsangiz, bot ID'ingizni aytadi;
   - `webapp_url` — `https://domeningiz/SignalBot/webapp/`;
   - `twelvedata_key` — [twelvedata.com](https://twelvedata.com) bepul kalit (oltin va forex uchun). Bo'sh qolsa, Yahoo ishlatiladi.
3. Webhookni o'rnating:
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://domeningiz/SignalBot/bot.php`
4. @BotFather → Bot Settings → Menu Button → `webapp_url` (ixtiyoriy).
5. Crontab (har 5 daqiqa):
   `*/5 * * * * php /yo'l/SignalBot/cron.php >> /yo'l/SignalBot/data/cron.log 2>&1`
6. Birinchi backtest: `php backtest.php`. Har bir instrument bo'yicha hisobot chiqadi.

`data/` papkasi brauzerdan yopiq (`.htaccess`). Nginx ishlatsangiz, `location ~ /SignalBot/(data|lib)/ { deny all; }` qo'shing.

**Sinash uchun:** `'data_mode' => 'demo'` va `'dev_key' => 'parol'` qo'yib, brauzerda `.../webapp/?key=parol` ni oching.
Demo ma'lumot tasodifiy — undagi natijalar hech narsani anglatmaydi.

## Bot buyruqlari
`/start` · `/scan` (hozir tekshirish) · `/stats` (haqiqiy natijalar) · `/open` (ochiq signallar)

## Maslahat
- **Avval kuzating.** 1–2 oy faqat jurnalni kuzating yoki demo hisobda savdo qiling. Real pulni haqiqiy statistika ijobiy bo'lgandan keyin qo'ying.
- **Signal kam bo'ladi.** Bu ataylab shunday: shartlar to'liq bo'lmasa, kirmaslik zararni kamaytiradi.
- **Sozlamalar.** `min_score`, `risk` va vaqt oraliqlarini o'zgartirsangiz, `php backtest.php` ni qayta ishga tushiring.
