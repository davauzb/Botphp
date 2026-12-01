# 🌑 Soyalar Dunyosi — Telegram MMORPG (PHP + SQLite + WebApp)

## 🚀 O'rnatish: 3 qadam
1. `mmorpg.zip` ni hostingga yuklab oching. Sayt HTTPS bo'lishi kerak.
2. `mmorpg/config.php` ichiga faqat **bot token** va **admin ID** ni yozing.
3. Brauzerda `https://saytingiz.uz/mmorpg/` manzilini bir marta oching.

Shundan keyin hammasi avtomatik sozlanadi: baza, webhook, maxfiy kalitlar, 🎮 WebApp menyu tugmasi. Botdan sizga «✅ Bot ishga tushdi» xabari keladi.

Donat uchun botning o'zida:
- `/karta 9860123412341234 Ism Familiya` yuborasiz, karta saqlanadi.
- Botni Humobot xabarlari tushadigan kanal yoki guruhga **admin** qilib qo'shasiz, u o'zi ulanadi.
- `/sozlamalar` boshqa botlaringiz uchun HTTP to'lov havolasini ko'rsatadi.

## 🔄 /yangilash
Admin botga `/yangilash` yuborsa:
1. GitHub'dan (`update.repo`, `update.branch`) yangi kod yuklanadi.
2. Fayllar yangilanadi. `config.php` va `data/` (baza, rasmlar) **tegilmaydi**.
3. Bazaga migratsiyalar qo'llanadi, eski ma'lumotlar saqlanadi.
4. Komandalar va WebApp menyu tugmasi **barcha foydalanuvchilar** uchun yangilanadi.
5. Hamma o'yinchiga `changelog.txt` dagi birinchi blok bilan xabar boriladi.
6. Ochiq turgan WebApp'lar yangi versiyani ko'rib o'zi qayta yuklanadi.

Yangi versiya chiqarish: kodni o'zgartiring → `version.txt` raqamini oshiring → `changelog.txt` boshiga yangiliklarni yozing → GitHub'ga push → botga `/yangilash`.
Kod avtomatik ravishda `davauzb/Botphp` repodan olinadi. Boshqa branch'dan olish uchun: `/yangilash branch-nomi`.

## 💳 Avtomatik donat
O'yinchi paket tanlaydi va unga **noyob summa** beriladi (masalan 10 000 emas, 10 437 so'm). Pul kartangizga tushganda bot shu summa orqali kim to'laganini aniqlaydi va kristallarni avtomatik qo'shadi.

Humobot xabari botga 3 xil yo'l bilan yetishi mumkin:
| Usul | Sozlash |
|---|---|
| **Kanal/guruh** | Humobot xabarlari tushadigan kanalga botni admin qilib qo'shing, o'zi ulanadi |
| **HTTP webhook** | Boshqa botingiz `/sozlamalar` ko'rsatgan havolaga `text` (xabar matni) yoki `amount` yuboradi |
| **Qo'lda forward** | Admin Humobot xabarini botga forward qiladi |

Misol: `curl -X POST https://sayt.uz/mmorpg/pay.php -H "X-Pay-Secret: PAY_SECRET" --data-urlencode "text=➕ 10 437.00 UZS"`

Bot kirim xabarlarini (`➕`, «Пополнение», «Kirim», «UZS/so'm») taniydi, chiqimlarni (`➖`, «Списание») esa e'tiborsiz qoldiradi. Bitta xabar ikki marta hisoblanmaydi.
**⭐ Telegram Stars** ham ulangan va to'liq avtomatik ishlaydi.

## 👑 Admin panel
WebApp → 🏠 Uy → **👑 Admin panel** (faqat `admins` ro'yxatidagilarga ko'rinadi):
📊 statistika · 👥 o'yinchilar (oltin/kristall/NFT berish, ban) · 💳 to'lovlarni tasdiqlash · 🎨 rasmlar (prompt nusxalash, o'z rasmingizni yuklash, AI bilan chizish) · ⚙️ sozlamalar (karta, Stars, Gemini/Cloudflare kalitlari) · 📣 hammaga xabar va 🔄 yangilash.

## 🎨 Rasmlar
Ustuvorlik: siz yuklagan rasm → AI (Gemini yoki Cloudflare) → qo'lda chizilgan vektor san'at.
- Botga rasm yuborib izohga `/art item dragon_fang 5` yozsangiz — o'sha rasm almashadi.
- `/cloudflare ACCOUNT_ID TOKEN` — bepul AI rasmlar, keyin `/rasmlar`.

## 🛠 Admin komandalari
`/admin` · `/yangilash` · `/menyu` · `/stat` · `/kutilayotgan` · `/tasdiq ID` · `/berish ID MIQDOR [gold|gems]` · `/xabar matn`

## 🎮 O'yin
- 🔮 **Uyg'onish marosimi**: ism va 3 ta sirli savoldan keyin 25 ta qobiliyatdan biri beriladi (6 xil kamyoblik). Har bir qobiliyatning 4 bosqichi bor, keyingi bosqichlar maxfiy shart bajarilganda ochiladi.
- 💠 **NFT buyumlar**: 6 slot va 25 xil shablon. Har bir buyumning tokeni, seriya raqami, hash'i, egasi va tarixi bor. Afsonaviy, Mifik va Taqiqlangan buyumlar soni cheklangan (1000 / 200 / 25 nusxa).
- ⚪ Oddiy · 🔵 Noyob · 🟣 Epik · 🟡 Afsonaviy · 🔴 Mifik · ⚫ Taqiqlangan: hammasi karta ko'rinishida.
- ⚔️ 6 ta joy, bosslar, 🤺 PvP arena (ELO), 🔨 temirchi (+15 gacha), 🏪 NFT bozori, 🎁 sovg'a, 🔥 eritish, kunlik bonus, referal.
- 🎨 Rasmlar ochiq va bepul **pollinations.ai** (FLUX) orqali avtomatik yaratiladi va `data/img` ga keshlanadi.

Yangi buyum yoki qobiliyat qo'shish uchun `src/data.php` ni tahrirlab `/yangilash` yuboring.
