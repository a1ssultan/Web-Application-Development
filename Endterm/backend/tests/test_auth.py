from datetime import timedelta

import pytest
from sqlalchemy import select, update

from app.config import CSRF_COOKIE, SESSION_COOKIE
from app.crud import utc_now
from app.models import User, UserSession
from tests.conftest import PASSWORD, login

SIGNUP = {"email": "new@example.com", "password": PASSWORD, "full_name": "New User"}


def test_signup_creates_customer_and_hashes_password(guest, db):
    response = guest.post("/auth/signup", json=SIGNUP | {"email": "New@Example.com"})
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "new@example.com"
    assert body["role"] == "CUSTOMER"
    assert "password" not in response.text

    user = db.scalar(select(User))
    assert user.password_hash.startswith("$argon2id$")
    assert PASSWORD not in user.password_hash


def test_signup_duplicate_email_ignores_case(guest, customer):
    response = guest.post("/auth/signup", json=SIGNUP | {"email": "FIRST@example.com"})
    assert response.status_code == 409


@pytest.mark.parametrize(
    "change", [{"email": "not-an-email"}, {"password": "short"}, {"full_name": "   "}, {"full_name": None}]
)
def test_signup_validation(guest, change):
    assert guest.post("/auth/signup", json=SIGNUP | change).status_code == 422


def test_validation_error_does_not_echo_password(guest):
    response = guest.post("/auth/signup", json=SIGNUP | {"password": "abc123!"})
    assert response.status_code == 422
    assert "abc123!" not in response.text


def test_signup_cannot_choose_role(guest, db):
    assert guest.post("/auth/signup", json=SIGNUP | {"role": "ADMIN"}).status_code == 422
    assert db.scalar(select(User)) is None


def test_login_sets_secure_cookies(guest, customer, db):
    response = guest.post("/auth/login", json={"email": "first@example.com", "password": PASSWORD})
    assert response.status_code == 200
    cookies = response.headers.get_list("set-cookie")
    session_cookie = next(c for c in cookies if c.startswith(SESSION_COOKIE))
    csrf_cookie = next(c for c in cookies if c.startswith(CSRF_COOKIE))
    assert "HttpOnly" in session_cookie and "SameSite=lax" in session_cookie
    assert "HttpOnly" not in csrf_cookie

    # The raw token is never stored or returned in the body
    token = guest.cookies[SESSION_COOKIE]
    assert token not in response.text
    assert token not in db.scalars(select(UserSession.token_hash)).all()


@pytest.mark.parametrize("email", ["first@example.com", "unknown@example.com"])
def test_login_with_invalid_credentials(guest, customer, email):
    response = guest.post("/auth/login", json={"email": email, "password": "wrong-password"})
    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect email or password"


def test_current_user(guest, customer):
    assert customer.get("/auth/me").json()["email"] == "first@example.com"
    assert guest.get("/auth/me").status_code == 401


def test_logout_invalidates_session_on_the_server(guest, customer):
    stolen_token = customer.cookies[SESSION_COOKIE]
    assert customer.post("/auth/logout").status_code == 204
    assert customer.get("/auth/me").status_code == 401

    guest.cookies.set(SESSION_COOKIE, stolen_token)
    assert guest.get("/auth/me").status_code == 401


def test_expired_session_is_rejected(customer, db):
    db.execute(update(UserSession).values(expires_at=utc_now() - timedelta(seconds=1)))
    db.commit()
    assert customer.get("/auth/me").status_code == 401


def test_csrf_token_is_required_for_changes(customer):
    for token in ["", "wrong", "ключ".encode()]:
        response = customer.patch("/auth/me", json={"full_name": "X"}, headers={"X-CSRF-Token": token})
        assert response.status_code == 403
    assert customer.patch("/auth/me", json={"full_name": "X"}).status_code == 200


def test_update_profile_name(customer):
    response = customer.patch("/auth/me", json={"full_name": "Renamed"})
    assert response.status_code == 200
    assert customer.get("/auth/me").json()["full_name"] == "Renamed"


def test_customer_cannot_promote_themselves(customer):
    assert customer.patch("/auth/me", json={"role": "ADMIN"}).status_code == 422
    assert customer.get("/auth/me").json()["role"] == "CUSTOMER"


def test_change_email_requires_password_and_unique_email(customer, other_customer):
    assert customer.patch("/auth/me", json={"email": "x@example.com"}).status_code == 400
    body = {"email": "second@example.com", "current_password": PASSWORD}
    assert customer.patch("/auth/me", json=body).status_code == 409
    body["email"] = "x@example.com"
    assert customer.patch("/auth/me", json=body).json()["email"] == "x@example.com"


def test_change_password_logs_out_other_sessions(guest, customer):
    other_browser = login("first@example.com")
    body = {"new_password": "a-brand-new-one", "current_password": "wrong-password"}
    assert customer.patch("/auth/me", json=body).status_code == 400
    assert customer.patch("/auth/me", json=body | {"current_password": PASSWORD}).status_code == 200

    assert customer.get("/auth/me").status_code == 200
    assert other_browser.get("/auth/me").status_code == 401
    old = guest.post("/auth/login", json={"email": "first@example.com", "password": PASSWORD})
    assert old.status_code == 401
