"""
ZAIF  <->  TUZATILGAN  — yonma-yon namuna.

Chapdagi (VULNERABLE) naqshlar aynan sizning saytingizda topilgan muammolar.
Ongdagi (FIXED) variant — security/ modulini ishlatadi.

Ishga tushirish:  uvicorn examples.before_after:app --reload
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, FastAPI
from fastapi.responses import FileResponse

from security import (
    CurrentUser,
    create_app,
    owned_or_404,
    require_auth,
    require_worker,
    safe_file,
)

MEDIA = "/data/media"

# soxta DB (namuna uchun)
DB_JOBS = {"job1": {"owner_id": "u1"}, "job2": {"owner_id": "u2"}}


# ============================================================
# ❌  VULNERABLE  — BUNDAY QILMANG
# ============================================================
bad = FastAPI()  # docs/openapi ochiq, auth yo'q


@bad.get("/m/{name}")
def bad_media(name: str):
    # traversal: name = "../../etc/passwd"
    return FileResponse(f"{MEDIA}/{name}")


@bad.get("/v1/motion/jobs/{jid}")
def bad_job(jid: str):
    # IDOR: istalgan jid ko'rinadi, egalik tekshirilmaydi
    return DB_JOBS.get(jid)


@bad.post("/v1/motion/worker/render")
def bad_worker():
    # ochiq worker: har kim render ishga tushiradi
    return {"status": "rendering"}


# ============================================================
# ✅  FIXED  — mustahkam variant
# ============================================================
app = create_app()  # docs/openapi prod'da o'chiq, header'lar, xato handleri

# butun router default himoyada
api = APIRouter(prefix="/v1", dependencies=[Depends(require_auth)])


@app.get("/m/{name}")
def good_media(name: str, user: CurrentUser):
    # traversal to'silgan + login talab
    return safe_file(MEDIA, name)


@api.get("/motion/jobs/{jid}")
def good_job(jid: str, user: CurrentUser):
    # egalik tekshiriladi, begonaga 404
    return owned_or_404(DB_JOBS.get(jid), user)


@app.post("/v1/motion/worker/render", dependencies=[Depends(require_worker)])
def good_worker():
    # faqat to'g'ri X-Worker-Token bilan
    return {"status": "rendering"}


app.include_router(api)
