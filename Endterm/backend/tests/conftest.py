import secrets
from datetime import timedelta
from types import SimpleNamespace

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text, update

from app import crud
from app.config import CSRF_COOKIE
from app.database import SessionLocal, engine
from app.main import app
from app.models import Rental

PASSWORD = secrets.token_urlsafe(12)  # random for every test run


class ApiClient(TestClient):
    """A browser-like client: keeps cookies and sends the CSRF token like the frontend does."""

    def request(self, method, url, **kwargs):
        if csrf_token := self.cookies.get(CSRF_COOKIE):
            kwargs["headers"] = {"X-CSRF-Token": csrf_token} | (kwargs.get("headers") or {})
        return super().request(method, url, **kwargs)


@pytest.fixture(scope="session", autouse=True)
def database_schema():
    """Create the tables with the real Alembic migrations."""
    command.upgrade(Config("alembic.ini"), "head")


@pytest.fixture(autouse=True)
def clean_tables(database_schema):
    yield
    with engine.begin() as connection:
        connection.execute(
            text("TRUNCATE users, user_sessions, locations, lockers, rentals RESTART IDENTITY CASCADE")
        )


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


@pytest.fixture
def guest():
    return ApiClient(app)


def login(email: str) -> ApiClient:
    client = ApiClient(app)
    response = client.post("/auth/login", json={"email": email, "password": PASSWORD})
    assert response.status_code == 200
    return client


@pytest.fixture
def customer(guest):
    body = {"email": "first@example.com", "password": PASSWORD, "full_name": "First Customer"}
    assert guest.post("/auth/signup", json=body).status_code == 201
    return login("first@example.com")


@pytest.fixture
def other_customer(guest):
    body = {"email": "second@example.com", "password": PASSWORD, "full_name": "Second Customer"}
    assert guest.post("/auth/signup", json=body).status_code == 201
    return login("second@example.com")


@pytest.fixture
def admin(db):
    crud.create_user(db, "admin@example.com", PASSWORD, "Admin", role="ADMIN")
    return login("admin@example.com")


@pytest.fixture
def make_location(admin):
    def make(name="Airport", city="Almaty", **fields):
        body = {"name": name, "city": city, "address": "Main street 1"} | fields
        response = admin.post("/locations", json=body)
        assert response.status_code == 201
        return response.json()

    return make


@pytest.fixture
def make_locker(admin):
    def make(location_id, number="A-101", size="MEDIUM", hourly_rate="500.00", **fields):
        body = {"location_id": location_id, "number": number, "size": size, "hourly_rate": hourly_rate}
        response = admin.post("/lockers", json=body | fields)
        assert response.status_code == 201
        return response.json()

    return make


@pytest.fixture
def locker(make_location, make_locker):
    return make_locker(make_location()["id"])


@pytest.fixture
def rent():
    def make(client, locker_id, hours=3, **fields):
        response = client.post("/rentals", json={"locker_id": locker_id, "duration_hours": hours} | fields)
        assert response.status_code == 201
        return response.json()

    return make


@pytest.fixture
def shift_rental(db):
    """Move a rental into the past, as if it had been created earlier."""

    def shift(rental_id, **delta):
        change = timedelta(**delta)
        db.execute(
            update(Rental)
            .where(Rental.id == rental_id)
            .values(start_time=Rental.start_time - change, end_time=Rental.end_time - change)
        )
        db.commit()

    return shift


@pytest.fixture
def catalog(make_location, make_locker):
    """Two locations in different cities with four different lockers."""
    airport = make_location("Airport", "Almaty")
    station = make_location("Railway Station", "Astana")
    return SimpleNamespace(
        airport=airport,
        station=station,
        a1=make_locker(airport["id"], "A-1", "SMALL", "200.00"),
        a2=make_locker(airport["id"], "A-2", "LARGE", "900.00"),
        s1=make_locker(station["id"], "S-1", "SMALL", "300.00"),
        s2=make_locker(station["id"], "S-2", "MEDIUM", "500.00", is_active=False),
    )
