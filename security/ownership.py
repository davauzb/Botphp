"""
IDOR qalqoni — begona id'ga murojaatni to'sadi.

Qoida: resursni olib, EGASINI tekshirmaguningizcha qaytarmang.
Begona yoki yo'q resurs uchun BIR XIL 404 qaytaring (403 EMAS) — aks holda
"bu id mavjud, lekin sizniki emas" degan ma'lumotni sizdirasiz.

Foydalanish:
    from security.ownership import owned_or_404

    @app.get("/v1/motion/jobs/{jid}")
    def get_job(jid: str, user: CurrentUser):
        job = owned_or_404(db.jobs.get(jid), user)
        return job
"""
from __future__ import annotations

from typing import Any, Optional

from fastapi import HTTPException


def owned_or_404(
    obj: Optional[Any],
    user: Any,
    owner_attr: str = "owner_id",
    user_id_attr: str = "id",
) -> Any:
    """
    `obj` yo'q bo'lsa yoki egasi `user` bo'lmasa -> 404.
    Admin bo'lsa egalik tekshiruvi o'tkazib yuboriladi.
    """
    if obj is None:
        raise HTTPException(404, "Not found")

    if getattr(user, "is_admin", False):
        return obj

    owner = _get(obj, owner_attr)
    uid = getattr(user, user_id_attr, None)
    if owner is None or uid is None or owner != uid:
        raise HTTPException(404, "Not found")
    return obj


def _get(obj: Any, attr: str):
    # ham dict, ham obyekt bilan ishlaydi
    if isinstance(obj, dict):
        return obj.get(attr)
    return getattr(obj, attr, None)
