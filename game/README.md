# 🌍 Afsonaland — ochiq dunyoli 3D MMORPG (1-bosqich prototipi)

Brauzerda ishlaydigan 3D ochiq dunyo. Ko'p o'yinchi bir vaqtda o'ynaydi, yovvoyi jonivorlarni topadi, ular bilan jang qiladi va tutib oladi.

## Ishga tushirish
```bash
cd game
npm install
npm start
```
Keyin brauzerda oching: **http://localhost:3000**. Do'stlaringiz bilan o'ynash uchun ular ham server manziliga kirishi kerak (masalan, VPS yoki Render/Railway hostingi orqali).

### Yakka rejim (serversiz)
Server topilmasa yoki sahifa alohida fayl sifatida ochilsa, o'yin to'liq brauzerda ishlaydi: dunyo, jonivorlar va jang o'sha yerda hisoblanadi, boshqa ovchilar o'rnida 5 ta bot yuradi.
```bash
npm run build:demo     # → dist/afsonaland.html (bitta mustaqil fayl, ~650 KB)
```
Bu faylni istalgan joyda ochish mumkin, internet ham shart emas. Yakka rejimda yuqori o'ng burchakdagi 🕐 tugmasi kun vaqtini almashtiradi: tong, kun, shom va tun. Brauzer manziliga `?offline` qo'shilsa, server bo'lsa ham yakka rejim yoqiladi.

## Boshqaruv
| Tugma | Harakat |
|---|---|
| W A S D / strelkalar | Yurish |
| Shift | Yugurish |
| Space | Sakrash |
| Sichqonchani tortish | Kamerani aylantirish |
| G'ildirak | Yaqinlashtirish / uzoqlashtirish |
| E | Jonivor bilan jang / favvorada davolanish |
| Enter | Chatga yozish |

### 📱 Telefonda
| Boshqaruv | Harakat |
|---|---|
| Chapdagi joystik | Yurish (oxirigacha surilsa — yugurish) |
| ⤒ tugmasi | Sakrash |
| ✋ / ⚔️ / 💖 tugmasi | Jang yoki davolanish (yaqinda jonivor bo'lsa yonib turadi) |
| Ekranni barmoq bilan tortish | Kamerani aylantirish |
| Ikki barmoq bilan qisish | Yaqinlashtirish |
| 💬 | Chatni ochish/yopish |

Telefonda «O'ynash» bosilganda o'yin to'liq ekranga o'tadi (Android). Telefonni yotiq holatda ushlash qulayroq.

## Grafika uslubi: Realistik yoki Anime
Kirish ekranida **Grafika: 🎥 Realistik / 🎨 Anime** tugmasi bor (tanlov brauzerda saqlanadi). Standart — realistik.

**Realistik rejim:**
- **PBR materiallar:** g'adir-budurlik, metall, yaltiroq qoplama (clearcoat), mato yumshoqligi (sheen)
- **Protsedural teksturalar** (rasm faylsiz, kodda chiziladi): o't, tuproq, qoya, qum, qor, po'stloq, tosh, suvoq, yog'och, cherepitsa, mo'yna, tangacha, nam teri, toshbaqa kosasi, lava yoriqlari, bo'rtiq (normal) xaritalari bilan
- **Fizik osmon:** Rayleigh/Mie atmosfera sochilishi, harakatlanuvchi hajmli bulutlar, oy; osmondan atrof-muhit yoritishi (IBL) va akslar
- **Relyef:** 5 qatlam qiyalik va balandlikka qarab aralashadi, qoyalar uch tomonlama proyeksiyada, qishloq yo'llari tuproq va toshdan
- **Daraxtlar:** po'stloqli tana va shoxlar, barg va igna «kartalari»; notekis moxli toshlar; poyali gullar
- **Uylar:** tosh poydevor, yog'och to'sinlar, deraza romlari, oyna; metall fonuslar, tosh favvora
- **Odam:** tizza va tirsakli oyoq-qo'llar, kaft, yuz (ko'z, qosh, burun, quloq), soch, jilet, kamar, etik
- **Jonivorlar:** mo'ynali tulkicha, lava yoriqli kaltakesak, yaltiroq nam baqa, plastinkali kosali toshbaqa; qorachiqli ko'zlar, tizzalar bukiladi, nafas oladi
- **Post-processing:** MSAA silliqlash, yumshoq bloom, rang korreksiyasi va vinyetka

## Grafika (A bosqichi, anime rejimi)
- **Toon (cel) shading:** Genshin uslubidagi bosqichli yorug'lik va soyalar
- **Kontur chiziqlar:** personaj, jonivor va binolar atrofida (yaqin masofada)
- **Bloom:** fonuslar, kristall, jonivorlarning olovi va yashini porlaydi
- **Kun va tun tsikli** (10 daqiqa, hamma o'yinchida bir xil vaqt): quyosh chiqishi va botishi, oy, miltillovchi yulduzlar
- **Tunda:** uy derazalari va fonuslar yonadi, shu'lalar uchadi, qahramon yonida fonus
- **Maysalar:** o'yinchi atrofida 50 mingga yaqin o't (telefonda 16 ming) shamolda tebranadi va qahramon yurganda egiladi
- **Suv:** chuqurlikka qarab rang o'zgaradi, qirg'oqda ko'pik, quyosh yaltirog'i
- Telefonda soyalar, maysa va bloom avtomatik yengillashtiriladi

## Nimalar bor
- **Ochiq 3D dunyo «Yashil vodiy»:** tepaliklar, ko'llar, o'rmonlar, tog'lar, qishloq, bulutlar
- **Multiplayer:** o'yinchilar bir-birini real vaqtda ko'radi, chat yozadi, gap pufakchasi chiqadi
- **4 ta jonivor:** ⚡ Chaqmoqcha, 🔥 Olovxon, 💧 Shalola, 🌿 Yaproqvoy. Ular yashash joyiga qarab chiqadi: baqalar suv bo'yida, kaltakesaklar tepaliklarda.
- **Navbatma-navbat jang:** tur ustunligi bor (suv > olov > o'simlik > suv, chaqmoq > suv), tajriba to'planadi, daraja oshadi
- **Tutish:** 🔮 afsun shari. Jonivorning sog'ligi qancha kam bo'lsa, tutish shuncha oson.
- **Jamoa:** 6 tagacha jonivor, qolganlari omborga tushadi. Davolovchi favvora qishloq markazida.
- **Minixarita** va **saqlash:** progress `data/players.json` ga yoziladi, xuddi shu ism bilan qaytib kirsangiz davom etasiz

## Tuzilishi
```
game/
├── server/server.js   — HTTP + WebSocket server
├── shared/core.js     — o'yin mantig'i (jang, jonivorlar, botlar) — server va yakka rejim uchun umumiy
├── shared/game.js     — umumiy qoidalar: relyef, jonivorlar, jang formulalari, kun/tun
├── scripts/build-demo.mjs — mustaqil HTML yig'uvchi
└── public/
    ├── index.html, style.css
    └── js/
        ├── main.js    — boshqaruv, kamera, tarmoq, interfeys, jang
        ├── world.js   — dunyo (relyef, suv, o'rmon, qishloq, fonuslar)
        ├── sky.js     — osmon, kun/tun, yulduzlar, shu'lalar
        ├── grass.js   — shamoldagi maysalar
        ├── fx.js      — materiallar (PBR yoki toon), kontur chiziq, post-processing
        ├── textures.js — protsedural teksturalar va bo'rtiq xaritalari
        ├── models.js  — 3D modellar (anime) va umumiy animatsiya
        └── models-real.js — batafsil realistik modellar
```

## Keyingi bosqichlar
- 2-bosqich: yangi hududlar (sahro, qorli tog'lar, vulqon oroli), evolyutsiya, PvP arena, savdo
- 3-bosqich: klanlar, reyd bosslar, Telegram Mini App
