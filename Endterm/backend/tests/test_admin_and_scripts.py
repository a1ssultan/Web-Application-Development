import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import func, select

from app.models import Location, Locker, Rental, User
from scripts import create_admin, seed


def test_health(guest):
    assert guest.get("/health").json() == {"status": "ok", "database": "connected"}


def test_migrations_match_models():
    command.check(Config("alembic.ini"))  # fails if models.py has changes without a migration


def test_stats(admin, customer, catalog, rent):
    rent(customer, catalog.a1["id"], hours=2)
    cancelled = rent(customer, catalog.a2["id"])
    customer.delete(f"/rentals/{cancelled['id']}")

    stats = admin.get("/admin/stats").json()
    busiest = stats.pop("busiest_locations")
    assert stats == {
        "total_lockers": 4,
        "available_lockers": 2,
        "occupied_lockers": 1,
        "inactive_lockers": 1,
        "total_locations": 2,
        "total_customers": 1,
        "active_rentals": 1,
        "rentals_last_7_days": 2,
        "total_revenue": "400.00",  # cancelled rentals are not charged
    }
    assert busiest[0]["name"] == "Airport"
    assert (busiest[0]["occupied_lockers"], busiest[0]["total_lockers"]) == (1, 2)


def test_seed_is_idempotent_and_creates_no_users(db):
    def counts():
        return [db.scalar(select(func.count()).select_from(m)) for m in (Location, Locker, User, Rental)]

    seed.main()
    first = counts()
    seed.main()
    assert counts() == first == [7, 63, 0, 0]


@pytest.fixture
def admin_env(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", "Boss@example.com")
    monkeypatch.setenv("ADMIN_FULL_NAME", "Boss")
    monkeypatch.setenv("ADMIN_PASSWORD", "long-enough-value")
    return monkeypatch


def test_create_admin_command(admin_env, db, capsys):
    create_admin.main()
    user = db.scalar(select(User))
    assert (user.email, user.role) == ("boss@example.com", "ADMIN")
    assert "long-enough-value" not in capsys.readouterr().out

    with pytest.raises(SystemExit, match="already exists"):
        create_admin.main()


def test_create_admin_rejects_weak_password(admin_env, db):
    admin_env.setenv("ADMIN_PASSWORD", "weak")
    with pytest.raises(SystemExit, match="password") as error:
        create_admin.main()
    assert "weak" not in str(error.value)
    assert db.scalar(select(User)) is None
