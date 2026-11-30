"""
Xavfsiz fayl berish — path traversal (../../etc/passwd) ni to'sadi.

Foydalanish:
    from security.files import safe_file

    MEDIA = "/data/media"

    @app.get("/m/{name}")
    def media(name: str):
        return safe_file(MEDIA, name)          # himoyalangan
"""
from __future__ import annotations

from pathlib import Path
from typing import Optional

from fastapi import HTTPException
from fastapi.responses import FileResponse


def safe_path(root: str | Path, *parts: str) -> Path:
    """
    `root` ichidagi xavfsiz yo'lni qaytaradi. Traversal bo'lsa 404.

    - har bir qism alohida tekshiriladi (`/`, `\\`, `..`, null bayt yo'q)
    - yakuniy yo'l resolve() qilinib, root ichida ekani ISBOTLANADI
      (symlink orqali chiqib ketishni ham to'sadi)
    """
    root_p = Path(root).resolve()
    for part in parts:
        if (
            not part
            or part in (".", "..")
            or "/" in part
            or "\\" in part
            or "\x00" in part
            or part.startswith(".")  # yashirin fayllarni berMANG
        ):
            raise HTTPException(404, "Not found")

    target = root_p.joinpath(*parts).resolve()

    # Python 3.9+: is_relative_to; eski versiyada try/except ValueError
    try:
        target.relative_to(root_p)
    except ValueError:
        raise HTTPException(404, "Not found")

    return target


def safe_file(
    root: str | Path,
    *parts: str,
    media_type: Optional[str] = None,
    filename: Optional[str] = None,
) -> FileResponse:
    target = safe_path(root, *parts)
    if not target.is_file():
        raise HTTPException(404, "Not found")
    return FileResponse(target, media_type=media_type, filename=filename)
