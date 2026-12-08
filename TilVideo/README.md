# TilVideo — YouTube videolar orqali til o'rganish (Android)

YouTube videolarini **interaktiv subtitrlar** bilan ko'rib, chet tilini o'rganish uchun ilova.

## Imkoniyatlar
- 🔍 **Video qidirish** — faqat subtitrli videolar chiqadi; mavzular bo'yicha tayyor tugmalar
- 🔗 YouTube havolasini qo'yish yoki YouTube ilovasidan **"Ulashish" → TilVideo**
- 📝 **Video ostida subtitr** — joriy satr katta harfda, ostida o'zbekcha tarjimasi
- 👆 **So'zni bosing** → video to'xtaydi, tarjimasi, boshqa ma'nolari va gapdagi konteksti chiqadi
- ⭐ So'zni **lug'atga saqlash**, 🔊 talaffuzini eshitish
- 📜 To'liq transkript — istalgan satrni bosib o'sha joyga o'tish
- ⏮ ↺ ⏭ satrma-satr boshqaruv, tezlik (0.5x–1.25x), **avto-pauza** (har satrdan keyin to'xtaydi), **takrorlash**
- 🃏 **Kartochkalar** — saqlangan so'zlarni takrorlash (oraliqli takrorlash tizimi)
- 🌍 **Ko'p til**: ingliz, rus, nemis, fransuz, ispan, italyan, turk, koreys, yapon, xitoy, arab, portugal
  → tarjima: o'zbek, rus, ingliz, qozoq, qirg'iz, tojik, turk
- 📄 Subtitr topilmasa — o'zingizning `.srt` / `.vtt` faylingizni yuklash

## O'rnatish
`TilVideo.apk` faylini telefonga yuklab oching ("Noma'lum manbalardan o'rnatish"ga ruxsat bering).
Yangi versiya GitHub → **Actions → TilVideo APK** bo'limida ham avtomatik yig'iladi.

## Tuzilishi
- `app/src/main/java/.../MainActivity.kt` — WebView, HTTP ko'prigi (CORS'siz), TTS, fayl tanlash
- `app/src/main/assets/www/` — interfeys (HTML/CSS/JS)

## O'zingiz yig'ish
```bash
cd TilVideo
./gradlew assembleRelease
# natija: app/build/outputs/apk/release/app-release.apk
```

> Eslatma: subtitrlar YouTube'ning ochiq bo'lmagan API'si orqali, tarjima esa Google Translate orqali olinadi.
> YouTube o'zgarishlar kiritsa, ba'zi videolarda subtitr yuklanmasligi mumkin — unda `.srt` fayl yuklash mumkin.
