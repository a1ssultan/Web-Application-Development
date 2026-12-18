from fastapi import APIRouter, HTTPException, Response, status

from app import crud
from app.config import COOKIE_SECURE, CSRF_COOKIE, SESSION_COOKIE, SESSION_LIFETIME_HOURS
from app.dependencies import CurrentSession, CurrentUser, DbSession
from app.routers.common import errors
from app.schemas import LoginRequest, ProfileUpdate, SignupRequest, UserResponse
from app.security import verify_password

router = APIRouter(prefix="/auth", tags=["Authentication"])


def set_auth_cookies(response: Response, token: str, csrf_token: str) -> None:
    options = {
        "max_age": SESSION_LIFETIME_HOURS * 3600,
        "secure": COOKIE_SECURE,
        "samesite": "lax",
        "path": "/",
    }
    # HttpOnly: JavaScript cannot read the session token
    response.set_cookie(SESSION_COOKIE, token, httponly=True, **options)
    # Readable on purpose: the frontend copies this value into the X-CSRF-Token header
    response.set_cookie(CSRF_COOKIE, csrf_token, httponly=False, **options)


@router.post(
    "/signup",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    responses=errors(409),
    summary="Create a customer account",
)
def signup(data: SignupRequest, db: DbSession):
    if crud.get_user_by_email(db, data.email):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    # The role is never taken from the request: public signup always creates a CUSTOMER
    return crud.create_user(db, data.email, data.password, data.full_name, role="CUSTOMER")


@router.post("/login", response_model=UserResponse, responses=errors(401), summary="Log in")
def login(data: LoginRequest, response: Response, db: DbSession):
    user = crud.get_user_by_email(db, data.email)
    if not verify_password(data.password, user.password_hash if user else None):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    token, session = crud.create_session(db, user)
    set_auth_cookies(response, token, session.csrf_token)
    return user


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=errors(401, 403),
    summary="Log out and invalidate the session",
)
def logout(session: CurrentSession, response: Response, db: DbSession):
    crud.delete_session(db, session)
    response.delete_cookie(SESSION_COOKIE, path="/")
    response.delete_cookie(CSRF_COOKIE, path="/")


@router.get("/me", response_model=UserResponse, responses=errors(401), summary="Get the current user")
def get_me(user: CurrentUser):
    return user


@router.patch(
    "/me",
    response_model=UserResponse,
    responses=errors(400, 401, 403, 409),
    summary="Update the profile, email or password",
)
def update_me(data: ProfileUpdate, session: CurrentSession, db: DbSession):
    user = session.user
    changes_email = data.email is not None and data.email != user.email

    if changes_email or data.new_password is not None:
        if not data.current_password:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "Enter your current password to change email or password"
            )
        if not verify_password(data.current_password, user.password_hash):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    if changes_email and crud.get_user_by_email(db, data.email):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")

    return crud.update_user(db, session, data.full_name, data.email, data.new_password)
