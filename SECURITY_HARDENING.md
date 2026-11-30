# capuz.uz — Xavfsizlikni mustahkamlash (FastAPI)

Bu hujjat o'z saytini tekshirish (authorized review) natijasida topilgan
kamchiliklar va ularni FastAPI kodida tuzatish yo'llarini beradi.

---

## 1. `/openapi.json` va `/docs` butun API xaritasini ochib beradi

**Muammo:** 282 ta endpoint, metodlari va parametrlari tashqaridan ko'rinadi.
Bu o'zi zaiflik emas, lekin hujumchiga tayyor xarita beradi.

**Yechim — produksiyada o'chirib qo'ying:**

```python
import os
from fastapi import FastAPI

PROD = os.getenv("ENV") == "production"

app = FastAPI(
    docs_url=None if PROD else "/docs",
    redoc_url=None if PROD else "/redoc",
    openapi_url=None if PROD else "/openapi.json",
)
```

Agar `/docs` kerak bo'lsa — uni login orqasiga yashiring (pastda 3-bo'limdagi
`Depends(auth)` ni `openapi`/`docs` route'lariga ham qo'llang).

---

## 2. `robots.txt` maxfiy yo'llarni oshkor qiladi (`/admin`, `/pay`, `/r/`)

**Muammo:** `robots.txt` ichiga maxfiy yo'llarni yozish — ularni e'lon qilish demak.
`Disallow` qidiruv tizimini to'xtatadi, lekin hujumchiga manzilni ko'rsatadi.

**Yechim:** Maxfiy yo'llarni `robots.txt` dan olib tashlang. Himoya `Disallow`
bilan emas, haqiqiy autentifikatsiya bilan bo'ladi (3-bo'lim).

```
User-agent: *
Disallow:
```

---

## 3. 282 endpointdan faqat `/admin` himoyalangan — qolgani ochiq

**Bu eng muhim muammo.** Default holatda har bir endpoint himoyasiz bo'lmasligi kerak.

**Yechim — global himoya qatlami, keyin ochiq yo'llarni ataylab ochish:**

```python
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

bearer = HTTPBearer(auto_error=True)

# Ataylab ochiq (login talab qilmaydigan) yo'llar ro'yxati
PUBLIC_PATHS = {"/", "/health", "/api/v1/auth/login"}

async def require_auth(request: Request,
                       cred: HTTPAuthorizationCredentials = Depends(bearer)):
    token = cred.credentials
    user = verify_token(token)          # o'z token tekshiruvchingiz
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token")
    request.state.user = user
    return user
```

Routerlarga global `dependencies` qo'ying, shunda **hamma** endpoint himoyalanadi:

```python
from fastapi import APIRouter

api = APIRouter(prefix="/api/v1", dependencies=[Depends(require_auth)])
```

Ochiq bo'lishi kerak bo'lgan bir nechta route'ni alohida, dependency'siz
routerga joylang. Qolgani default himoyada bo'ladi.

---

## 4. Path traversal — `/m/{name}` va `/mcp/files/{name}`

**Muammo:** `name` ichiga `../../etc/passwd` kabi qiymat kelsa, fayl tizimidan
tashqariga chiqib ketish mumkin.

**Zaif kod (bunday QILMANG):**
```python
@app.get("/m/{name}")
def get_file(name: str):
    return FileResponse(f"/data/media/{name}")   # XAVFLI
```

**Yechim — nomni tekshiring va natija ildiz ichida ekanini isbotlang:**

```python
from pathlib import Path
from fastapi import HTTPException
from fastapi.responses import FileResponse

MEDIA_ROOT = Path("/data/media").resolve()

@app.get("/m/{name}")
def get_file(name: str):
    # faqat xavfsiz belgilar
    if "/" in name or "\\" in name or ".." in name:
        raise HTTPException(400, "Bad name")

    target = (MEDIA_ROOT / name).resolve()

    # natija ildiz ichida ekanini majburan tekshirish
    if not target.is_relative_to(MEDIA_ROOT):   # Python 3.9+
        raise HTTPException(404, "Not found")
    if not target.is_file():
        raise HTTPException(404, "Not found")

    return FileResponse(target)
```

Shu naqshni `/mcp/files/{name}` ga ham qo'llang.

---

## 5. Ochiq worker endpoint — `/v1/motion/worker/render`

**Muammo:** Worker/ichki endpointlar tashqaridan chaqirilsa, har kim renderni
ishga tushira oladi (resursni sarflash, abuse).

**Yechim — ichki endpointni shared-secret + tashqi yo'nalishni to'sish bilan himoyalang:**

```python
import hmac, os
from fastapi import Header, HTTPException

WORKER_SECRET = os.environ["WORKER_SECRET"]   # kuchli tasodifiy qiymat

async def require_worker(x_worker_token: str = Header(default="")):
    if not hmac.compare_digest(x_worker_token, WORKER_SECRET):
        raise HTTPException(403, "Forbidden")

@app.post("/v1/motion/worker/render", dependencies=[Depends(require_worker)])
def worker_render(...):
    ...
```

Qo'shimcha: bunday ichki yo'llarni reverse-proxy (nginx) darajasida ham tashqi
IP'lardan bloklang — faqat ichki tarmoqqa ruxsat bering.

---

## 6. IDOR — job / tts id'lari bo'yicha

**Muammo:** `/jobs/{id}` yoki `/tts/{id}` da id'ni almashtirib, boshqa
foydalanuvchining ma'lumotini ko'rish mumkin — chunki "bu id shu foydalanuvchiniki
mi?" tekshiruvi yo'q.

**Yechim — har safar egalikni tekshiring:**

```python
@app.get("/jobs/{job_id}")
def get_job(job_id: str, user = Depends(require_auth)):
    job = db.get_job(job_id)
    if job is None or job.owner_id != user.id:
        # topilmadi va ruxsat yo'q — bir xil javob (id borligini sizdirmang)
        raise HTTPException(404, "Not found")
    return job
```

Muhim: begona id'ga **404** qaytaring (403 emas) — aks holda "bu id mavjud,
lekin sizniki emas" degan ma'lumotni sizdirib qo'yasiz.

Random, taxmin qilib bo'lmaydigan id ishlating (UUID4 yoki `secrets.token_urlsafe`),
ketma-ket sonlar (1, 2, 3...) emas.

---

## 7. `/api/v1/voices` va xato xabarlari ortiqcha ma'lumot sizdiradi

**Muammo:** Xato javoblari ichki endpoint yo'llarini oshkor qildi.

**Yechim — produksiyada umumiy xato handleri:**

```python
from fastapi import Request
from fastapi.responses import JSONResponse

@app.exception_handler(Exception)
async def generic_error(request: Request, exc: Exception):
    # ichki tafsilotni faqat logga yozing, mijozga umumiy javob
    logger.exception("Unhandled error", exc_info=exc)
    return JSONResponse(status_code=500, content={"detail": "Internal error"})
```

`debug=True` ni produksiyada **o'chiring**.

---

## Tezkor ro'yxat (checklist)

- [ ] Produksiyada `/docs`, `/redoc`, `/openapi.json` o'chirilgan
- [ ] `robots.txt` dan maxfiy yo'llar olib tashlangan
- [ ] Hamma endpoint default himoyada, ochig'i ataylab tanlangan
- [ ] Fayl beruvchi route'larda path-traversal tekshiruvi (resolve + is_relative_to)
- [ ] Worker/ichki endpointlar secret + proxy bilan yopilgan
- [ ] Har bir resurs so'rovida egalik (owner) tekshiruvi — IDOR yo'q
- [ ] Id'lar random (UUID/token), ketma-ket emas
- [ ] Produksiyada debug o'chiq, xatolar umumiy javob beradi
- [ ] Rate-limit (masalan slowapi) qo'shilgan
