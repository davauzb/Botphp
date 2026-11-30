"""
Ichki / worker endpointlarni himoyalash (masalan /v1/motion/worker/render).

Ikki qatlam:
  1) Dastur darajasida — shared secret header (vaqtga chidamli taqqoslash)
  2) Tarmoq darajasida — reverse-proxy (nginx) da tashqi IP'larni bloklang

Foydalanish:
    from security.worker import require_worker

    @app.post("/v1/motion/worker/render", dependencies=[Depends(require_worker)])
    def worker_render(...):
        ...
"""
from __future__ import annotations

import hmac
import os

from fastapi import Header, HTTPException

_SECRET = os.environ.get("WORKER_SECRET", "")


async def require_worker(x_worker_token: str = Header(default="")) -> None:
    if not _SECRET:
        # secret sozlanmagan bo'lsa — xavfsiz tomon: hammani rad et
        raise HTTPException(503, "Worker auth not configured")
    if not hmac.compare_digest(x_worker_token, _SECRET):
        raise HTTPException(403, "Forbidden")


# --- nginx namunasi (tashqi IP'larni to'sish) ---
NGINX_SNIPPET = r"""
location /v1/motion/worker/ {
    allow 10.0.0.0/8;       # faqat ichki tarmoq
    allow 127.0.0.1;
    deny  all;
    proxy_pass http://app;
}
"""
