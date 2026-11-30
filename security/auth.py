"""
Autentifikatsiya qatlami — har bir endpointni default himoyaga oladi.

Foydalanish:
    from security.auth import require_auth, CurrentUser

    # Butun routerni himoyalash (TAVSIYA):
    api = APIRouter(prefix="/v1", dependencies=[Depends(require_auth)])

    # Bitta endpointda foydalanuvchini olish:
    @api.get("/me")
    def me(user: CurrentUser):
        return {"id": user.id}
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Annotated, Optional

from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

bearer = HTTPBearer(auto_error=False)


@dataclass
class User:
    id: str
    plan: str = "free"
    is_admin: bool = False


def verify_token(token: str) -> Optional[User]:
    """
    TOKENNI TEKSHIRISH — bu yerga o'z logikangizni qo'ying.

    Masalan JWT bo'lsa:
        import jwt
        data = jwt.decode(token, os.environ["JWT_SECRET"], algorithms=["HS256"])
        return User(id=data["sub"], plan=data.get("plan", "free"))

    Yoki DB'dagi API kalit bo'lsa:
        row = db.api_keys.find_one({"token_hash": sha256(token)})
        if not row or row["revoked"]:
            return None
        return User(id=row["user_id"], plan=row["plan"])

    Hozircha namuna sifatida None qaytaradi ( hamma so'rov rad etiladi).
    """
    # TODO: real tekshiruv
    return None


async def require_auth(
    request: Request,
    cred: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    x_api_key: Optional[str] = Header(default=None),
) -> User:
    """Bearer token YOKI X-Api-Key header'ini qabul qiladi."""
    token = cred.credentials if cred else x_api_key
    if not token:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            detail="Avtorizatsiya talab qilinadi",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = verify_token(token)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Token yaroqsiz")
    request.state.user = user
    return user


async def require_admin(user: "User" = Depends(require_auth)) -> User:
    if not user.is_admin:
        # 404 — admin paneli borligini begonaga sezdirmaymiz
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Not found")
    return user


# Qulay annotatsiya: `user: CurrentUser` deb yozsangiz avtomatik himoyalaydi
CurrentUser = Annotated[User, Depends(require_auth)]
AdminUser = Annotated[User, Depends(require_admin)]
