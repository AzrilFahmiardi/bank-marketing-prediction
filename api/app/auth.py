"""JWT and bcrypt authentication helpers for the FastAPI service."""
import logging
import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import db

log = logging.getLogger("bank-api.auth")

ALGORITHM = "HS256"
_DEV_FALLBACK_SECRET = "dev-insecure-secret-change-in-production"
_warned_default_secret = False

_bearer = HTTPBearer(auto_error=False)


def _secret() -> str:
    global _warned_default_secret
    secret = os.environ.get("AUTH_SECRET", "").strip()
    if not secret:
        if not _warned_default_secret:
            log.warning("AUTH_SECRET is not set; using insecure development fallback secret")
            _warned_default_secret = True
        return _DEV_FALLBACK_SECRET
    return secret


def _expire_hours() -> int:
    try:
        return max(1, int(os.environ.get("AUTH_TOKEN_EXPIRE_HOURS", "168")))
    except ValueError:
        return 168


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(user_id: int, email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "email": email,
        "iat": now,
        "exp": now + timedelta(hours=_expire_hours()),
    }
    return jwt.encode(payload, _secret(), algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, _secret(), algorithms=[ALGORITHM])


def get_current_user(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict:
    if creds is None or creds.scheme.lower() != "bearer":
        raise HTTPException(401, "Authentication required", headers={"WWW-Authenticate": "Bearer"})
    try:
        payload = decode_access_token(creds.credentials)
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        raise HTTPException(401, "Invalid or expired token", headers={"WWW-Authenticate": "Bearer"})
    if not db.enabled():
        raise HTTPException(503, "Database unavailable for authentication")
    user = db.get_user_by_id(user_id)
    if not user:
        raise HTTPException(401, "User not found", headers={"WWW-Authenticate": "Bearer"})
    return user
