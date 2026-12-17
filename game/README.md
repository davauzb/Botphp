# 🌍 Afsonaland — ochiq dunyoli 3D MMORPG (1-bosqich prototipi)

Brauzerda ishlaydigan 3D ochiq dunyo. Ko'p o'yinchi bir vaqtda o'ynaydi, yovvoyi jonivorlarni topadi, ular bilan jang qiladi va tutib oladi.

## Ishga tushirish
```bash
cd game
npm install
npm start
```
Keyin brauzerda oching: **http://localhost:3000**. Do'stlaringiz bilan o'ynash uchun ular ham server manziliga kirishi kerak (masalan, VPS yoki Render/Railway hostingi orqali).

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
├── server/server.js   — HTTP + WebSocket server (o'yin mantig'i, jang, saqlash)
├── shared/game.js     — umumiy qoidalar: relyef, jonivorlar, jang formulalari
└── public/
    ├── index.html, style.css
    └── js/
        ├── main.js    — boshqaruv, kamera, tarmoq, interfeys, jang
        ├── world.js   — dunyo (relyef, o'rmon, qishloq, osmon)
        └── models.js  — 3D modellar (qahramon, jonivorlar)
```

## Keyingi bosqichlar
- 2-bosqich: yangi hududlar (sahro, qorli tog'lar, vulqon oroli), evolyutsiya, PvP arena, savdo
- 3-bosqich: klanlar, reyd bosslar, Telegram Mini App
