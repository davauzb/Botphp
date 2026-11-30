"""
So'rov audit-logi — har so'rovni JSON qatori qilib yozadi:
kim (user), qayerga (method+path), javob kodi, IP, vaqt, davomiylik.

Aynan shu IDOR'ni KEYIN topishga imkon beradi:
"user U1 o'ziga tegishli bo'lmagan 300 ta resurs so'radi" degan naqshni.

Ulash:
    from security.audit_log import AuditLog
    app.add_middleware(AuditLog)

Logni security/detect.py bilan emas, oddiy jq bilan ham tahlil qilasiz:
    grep '"status": 403' audit.jsonl | jq .user | sort | uniq -c | sort -rn
"""
from __future__ import annotations

import json
import logging
import time

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

audit = logging.getLogger("audit")
if not audit.handlers:
    _h = logging.FileHandler("audit.jsonl")
    _h.setFormatter(logging.Formatter("%(message)s"))
    audit.addHandler(_h)
    audit.setLevel(logging.INFO)


def _client_ip(request: Request) -> str:
    # reverse-proxy ortida haqiqiy IP shu header'da bo'ladi
    xff = request.headers.get("x-forwarded-for")
    if xff:
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "-"


class AuditLog(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        t0 = time.monotonic()
        response = await call_next(request)
        dt = round((time.monotonic() - t0) * 1000)

        user = getattr(request.state, "user", None)
        uid = getattr(user, "id", None) if user else None

        audit.info(json.dumps({
            "ts": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "ip": _client_ip(request),
            "user": uid,
            "method": request.method,
            "path": request.url.path,
            "status": response.status_code,
            "ms": dt,
            "ua": request.headers.get("user-agent", "-")[:120],
        }, ensure_ascii=False))
        return response
