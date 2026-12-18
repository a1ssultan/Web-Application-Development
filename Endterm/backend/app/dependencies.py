"""Shared FastAPI dependencies: authentication, CSRF protection and permissions."""

import secrets
from typing import Annotated

from fastapi import Depends, HTTPException, Path, Request, Security, status
from fastapi.security import APIKeyCookie, APIKeyHeader
from sqlalchemy.orm import Session

from app import crud
from app.config import SESSION_COOKIE
from app.database import get_db
from app.models import User, UserSession

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}

session_cookie = APIKeyCookie(
    name=SESSION_COOKIE, auto_error=False, description="Set automatically by POST /auth/login"
)
csrf_header = APIKeyHeader(
    name="X-CSRF-Token",
    auto_error=False,
    description="Value of the lockerhub_csrf cookie. Required for POST, PUT, PATCH and DELETE",
)

DbSession = Annotated[Session, Depends(get_db)]
PathId = Annotated[int, Path(gt=0, le=2_147_483_647)]


def get_current_session(
    request: Request,
    db: DbSession,
    token: Annotated[str | None, Security(session_cookie)],
    csrf_token: Annotated[str | None, Security(csrf_header)],
) -> UserSession:
    session = crud.get_session(db, token) if token else None
    if session is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")

    # Another website can make the browser send the cookie, but it cannot read the CSRF token
    if request.method not in SAFE_METHODS and not secrets.compare_digest(
        (csrf_token or "").encode(), session.csrf_token.encode()
    ):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "CSRF token is missing or invalid")
    return session


CurrentSession = Annotated[UserSession, Depends(get_current_session)]


def get_current_user(session: CurrentSession) -> User:
    return session.user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_admin(user: CurrentUser) -> User:
    if user.role != "ADMIN":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Administrator access required")
    return user


def require_customer(user: CurrentUser) -> User:
    if user.role != "CUSTOMER":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only customers can rent lockers")
    return user


AdminUser = Annotated[User, Depends(require_admin)]
CustomerUser = Annotated[User, Depends(require_customer)]
