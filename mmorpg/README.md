# 🌑 Soyalar Dunyosi — Telegram MMORPG (PHP + SQLite + WebApp)

## 🚀 O'rnatish (bir marta)
1. `mmorpg/` papkasini hostingga yuklang (HTTPS bo'lishi shart, PHP 7.4+, `pdo_sqlite`, `curl`, `zip`).
2. `config.example.php` → `config.php` nusxa oling va to'ldiring (token, admin ID, `base_url`, karta, kalitlar).
3. `data/` papkasiga yozish huquqi bering (`chmod 775 data`).
4. Brauzerda oching: `https://sayt.uz/mmorpg/install.php?key=ADMIN_KEY`
   Shu bilan webhook, baza, komandalar va **🎮 O'yin** menyu tugmasi o'rnatiladi.
5. Botga `/start` yuboring.

## 🔄 /yangilash
Admin botga `/yangilash` yuborsa:
1. GitHub'dan (`update.repo`, `update.branch`) yangi kod yuklanadi.
2. Fayllar yangilanadi. `config.php` va `data/` (baza, rasmlar) **tegilmaydi**.
3. Bazaga migratsiyalar qo'llanadi, eski ma'lumotlar saqlanadi.
4. Komandalar va WebApp menyu tugmasi **barcha foydalanuvchilar** uchun yangilanadi.
5. Hamma o'yinchiga `changelog.txt` dagi birinchi blok bilan xabar boriladi.
6. Ochiq turgan WebApp'lar yangi versiyani ko'rib o'zi qayta yuklanadi.

Yangi versiya chiqarish: kodni o'zgartiring → `version.txt` raqamini oshiring → `changelog.txt` boshiga yangiliklarni yozing → GitHub'ga push → botga `/yangilash`.
Repo private bo'lsa `config.php` ichida `update.github_token` ga GitHub token kiriting.

## 💳 Avtomatik donat
O'yinchi paket tanlaydi va unga **noyob summa** beriladi (masalan 10 000 emas, 10 437 so'm). Pul kartangizga tushganda bot shu summa orqali kim to'laganini aniqlaydi va kristallarni avtomatik qo'shadi.

Humobot xabari botga 3 xil yo'l bilan yetishi mumkin:
| Usul | Sozlash |
|---|---|
| **Kanal/guruh** | Humobot xabarlari forward qilinadigan kanalga botni admin qiling, `payment.listen_chat_id` ga kanal ID sini yozing |
| **HTTP webhook** | Boshqa botingiz yoki skriptingiz `POST https://sayt.uz/mmorpg/pay.php` ga `secret` va `text` (xabar matni) yoki `amount` yuboradi |
| **Qo'lda forward** | Admin Humobot xabarini botga forward qiladi |

Misol: `curl -X POST https://sayt.uz/mmorpg/pay.php -H "X-Pay-Secret: PAY_SECRET" --data-urlencode "text=➕ 10 437.00 UZS"`

Bot kirim xabarlarini (`➕`, «Пополнение», «Kirim», «UZS/so'm») taniydi, chiqimlarni (`➖`, «Списание») esa e'tiborsiz qoldiradi. Bitta xabar ikki marta hisoblanmaydi.
**⭐ Telegram Stars** ham ulangan va to'liq avtomatik ishlaydi.

## 🛠 Admin komandalari
`/admin` · `/yangilash` · `/menyu` · `/stat` · `/kutilayotgan` · `/tasdiq ID` · `/berish ID MIQDOR [gold|gems]` · `/xabar matn`

## 🎮 O'yin
- 🔮 **Uyg'onish marosimi**: ism va 3 ta sirli savoldan keyin 25 ta qobiliyatdan biri beriladi (6 xil kamyoblik). Har bir qobiliyatning 4 bosqichi bor, keyingi bosqichlar maxfiy shart bajarilganda ochiladi.
- 💠 **NFT buyumlar**: 6 slot va 25 xil shablon. Har bir buyumning tokeni, seriya raqami, hash'i, egasi va tarixi bor. Afsonaviy, Mifik va Taqiqlangan buyumlar soni cheklangan (1000 / 200 / 25 nusxa).
- ⚪ Oddiy · 🔵 Noyob · 🟣 Epik · 🟡 Afsonaviy · 🔴 Mifik · ⚫ Taqiqlangan: hammasi karta ko'rinishida.
- ⚔️ 6 ta joy, bosslar, 🤺 PvP arena (ELO), 🔨 temirchi (+15 gacha), 🏪 NFT bozori, 🎁 sovg'a, 🔥 eritish, kunlik bonus, referal.
- 🎨 Rasmlar ochiq va bepul **pollinations.ai** (FLUX) orqali avtomatik yaratiladi va `data/img` ga keshlanadi.

Yangi buyum yoki qobiliyat qo'shish uchun `src/data.php` ni tahrirlab `/yangilash` yuboring.
