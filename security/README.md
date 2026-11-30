# capuz.uz himoya qatlami (`security/`)

O'z saytini tekshirish natijasida topilgan zaifliklarni yopadigan tayyor,
drop-in FastAPI modullari. Har biri mustaqil — kerakini ulaysiz.

## Fayllar

| Fayl | Vazifasi | Yopadigan muammo |
|------|----------|------------------|
| `app.py` | Mustahkam `create_app()` zavodi | docs/openapi oshkorligi, header'lar, xato sizishi |
| `auth.py` | `require_auth`, `CurrentUser` | 250 auth'siz endpoint |
| `files.py` | `safe_file`, `safe_path` | 10 path-traversal endpoint |
| `ownership.py` | `owned_or_404` | 102 IDOR endpoint |
| `worker.py` | `require_worker` | ochiq worker endpoint |

## Integratsiya (4 qadam)

**1. App'ni mustahkam zavod bilan yarating**
```python
from security import create_app
app = create_app()            # docs/openapi prod'da o'chiq, header + xato handleri
```
Muhit o'zgaruvchilari: `ENV=production`, `ALLOWED_ORIGINS=https://capuz.uz`,
`WORKER_SECRET=<kuchli-tasodif>`, `JWT_SECRET=...`.

**2. `verify_token()` ichiga o'z token logikangizni yozing** (`security/auth.py`).

**3. Routerlarni default himoyaga oling**
```python
from fastapi import APIRouter, Depends
from security import require_auth

api = APIRouter(prefix="/v1", dependencies=[Depends(require_auth)])
# endi /v1/* ning HAMMASI himoyalangan. Ochiq kerak bo'lsa — alohida routerga.
```

**4. Fayl va id endpointlarini almashtiring**
```python
from security import safe_file, owned_or_404, CurrentUser

@app.get("/m/{name}")
def media(name: str, user: CurrentUser):
    return safe_file("/data/media", name)          # traversal yo'q

@api.get("/motion/jobs/{jid}")
def job(jid: str, user: CurrentUser):
    return owned_or_404(db.jobs.get(jid), user)    # IDOR yo'q
```

## "Hech kim buzolmaydimi?"

100% buzilmas kod bo'lmaydi — lekin bu qatlam topilgan **barcha** sinfdagi
zaiflikni yopadi (auth, traversal, IDOR, worker, oshkorlik). Qo'shimcha qavatlar
uchun `../SECURITY_HARDENING.md` va `../audit/ENDPOINT_AUDIT.md` ga qarang.

Tavsiya etilgan keyingi qadamlar:
- Rate-limit: `pip install slowapi` (app.py avtomatik yoqadi)
- Id'lar UUID4 / `secrets.token_urlsafe(16)` — ketma-ket son emas
- Secret'lar faqat muhit o'zgaruvchisida, kodda emas
- Muntazam `pip install -U` + bog'liqliklarni audit (`pip-audit`)
