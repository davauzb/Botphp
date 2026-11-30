# capuz.uz — Jonli xavfsizlik baholash (tashqaridan)

**Sana:** 2026-11-30
**Usul:** faqat GET, soxta id, status-only. Hech narsa o'chirilmadi/o'zgartirilmadi,
real mijoz ma'lumoti yuklanmadi. Sayt **Cloudflare** ortida.

> Eslatma: ba'zi bloklar (403) Cloudflare WAF darajasida bo'lishi mumkin —
> ilova kodining o'zi emas. Shuning uchun "ikki qavat" himoya muhim.

---

## ✅ XAVFSIZ (tasdiqlangan)

| Tekshiruv | Natija |
|-----------|--------|
| Path traversal (8 variant, 4 endpoint) | Hammasi **403** — bloklangan |
| Admin panel (`/admin/*`, 76 endpoint) | **Cloudflare Access (Zero Trust)** + HTTPBasic — ikki qavat |
| Admin parol sizishi (44 fayl: .env, .git, config, backup, source) | Hammasi **404** — hech biri ochiq emas |
| Admin brute-force | Mumkin emas — so'rov ilovagacha yetmaydi, CF Access edge'da to'sadi |
| GET id-endpointlar (48 tadan 34 tasi) | **401** — auth talab qiladi |
| Id taxmin qilish (`1`, `2`) | **404** — ketma-ket son emas, taxmin qiyin |
| Maxfiy fayllar (`.env`, `.git`, backup, aws) | Hammasi **404** — ochiq emas |
| CORS (soxta origin) | Aks etmadi — yaxshi |
| Reflected XSS (`/r/{code}`) | Marker aks etmadi — yo'q |
| TRACE / xavfli metodlar | **403 / 405** — bloklangan |

**Umumiy:** boshlang'ich audit ko'rsatgandan ancha xavfsizroq. **Jiddiy
("kritik") buzib kiriladigan teshik topilmadi.**

---

## 🟠 O'RTA — tuzatish tavsiya etiladi

### Mirror (dublikat) yo'llar auth'siz — maxfiy ma'lumot

Bir xil ma'lumot ikki yo'l bilan beriladi; biri himoyalangan, ikkinchisi yo'q:

| Himoyalangan (401) | Himoyasiz (404 = auth yo'q) | Ma'lumot |
|---|---|---|
| `/v1/tts/{id}` + `/audio` | `/app/api/ovoz/{id}` + `/audio` | Ovoz |
| `/panel/stt/{id}` | `/api/v1/stt/{id}` | STT |
| `/v1/transcriptions/{id}` | `/app/api/subtitr/{id}`, `/app/subtitr/assets/{name}` | Subtitr |

- **Xavf:** id biror yo'l bilan sizib chiqsa (log, havola, Referer), `/app/*`
  orqali **login-siz** o'sha ma'lumot olinadi.
- **Yumshatuvchi omil:** id'lar taxmin qilib bo'lmaydigan ko'rinadi → ommaviy
  hujum qiyin.
- **Qo'shimcha:** `/app/api/ovoz/{id}` da `DELETE` va `PATCH` ham auth'siz —
  id topilsa, o'chirish/o'zgartirish mumkin.
- **Tuzatish:** `/app/*` va `/api/v1/stt/*` routerlariga `/v1/*` dagidek
  `Depends(require_auth)` + handlerda `owned_or_404` qo'ying.

---

## 🟡 PAST — mustahkamlash

1. **Media yo'llari ochiq (ehtimol ataylab):** `/m/`, `/s/`, `/v1/*/media/`,
   `/v1/*/samples/`, `/mcp/files/`. Traversal bloklangan. Faqat **public**
   fayllar berilayotganini tasdiqlang (maxfiy fayl bu yerga tushmasin).

2. **Xavfsizlik headerlari yo'q:** HSTS, X-Frame-Options, X-Content-Type-Options,
   CSP, Referrer-Policy — yo'q. Cloudflare yoki ilova darajasida qo'shing
   (clickjacking / MIME-sniffing himoyasi). `security/app.py` da tayyor.

3. **`/openapi.json` va `/docs` ochiq:** butun API xaritasi (326 endpoint)
   ko'rinadi. Produksiyada o'chiring (`security/app.py` da tayyor).

---

## 🔵 MA'LUMOT

- `/r/{code}` har qanday kodga **200** (public landing sahifa) — XSS/redirect
  yo'q, xavfsiz.

---

## Yakuniy xulosa

| Daraja | Soni | Holat |
|--------|------|-------|
| 🔴 Kritik | 0 | Topilmadi |
| 🟠 O'rta | 1 | Mirror yo'llar auth'siz (`/app/*`, `/api/v1/stt/*`) |
| 🟡 Past | 3 | Media, headerlar, docs oshkorligi |

**Birinchi navbatda:** `/app/*` va `/api/v1/stt/*` ga auth qo'yish.
Qolgani — mustahkamlash, shoshilinch emas.

Tuzatish kodi: `security/` papkasida tayyor (auth, owned_or_404, app config).
