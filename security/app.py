"""
Mustahkam FastAPI zavodi (factory) — barcha global himoyalarni yoqadi:
  - produksiyada /docs, /redoc, /openapi.json o'chiq
  - xavfsizlik header'lari
  - umumiy xato handleri (ichki tafsilot sizdirmaydi)
  - rate-limit (slowapi, ixtiyoriy)
  - CORS qat'iy

Foydalanish:
    from security.app import create_app
    app = create_app()
"""
from __future__ import annotations

import logging
import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

log = logging.getLogger("capuz")
PROD = os.getenv("ENV", "").lower() in ("prod", "production")

ALLOWED_ORIGINS = [
    o.strip() for o in os.getenv("ALLOWED_ORIGINS", "https://capuz.uz").split(",") if o.strip()
]


class SecurityHeaders(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        resp = await call_next(request)
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["X-Frame-Options"] = "DENY"
        resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        resp.headers.setdefault("Content-Security-Policy", "default-src 'self'")
        resp.headers.pop("Server", None)
        return resp


def create_app() -> FastAPI:
    app = FastAPI(
        title="Capuz API",
        version="0.2.0",
        # Produksiyada API xaritasini butunlay yashiramiz
        docs_url=None if PROD else "/docs",
        redoc_url=None if PROD else "/redoc",
        openapi_url=None if PROD else "/openapi.json",
    )

    app.add_middleware(SecurityHeaders)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type", "X-Api-Key"],
    )

    # --- rate limit (ixtiyoriy: pip install slowapi) ---
    try:
        from slowapi import Limiter, _rate_limit_exceeded_handler
        from slowapi.errors import RateLimitExceeded
        from slowapi.util import get_remote_address

        limiter = Limiter(key_func=get_remote_address, default_limits=["120/minute"])
        app.state.limiter = limiter
        app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
    except ImportError:
        log.warning("slowapi topilmadi — rate limit o'chiq (pip install slowapi)")

    # --- umumiy xato handleri: ichki tafsilot sizdirmaydi ---
    @app.exception_handler(Exception)
    async def on_error(request: Request, exc: Exception):
        log.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(status_code=500, content={"detail": "Internal error"})

    return app
