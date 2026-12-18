from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from decimal import Decimal

import pytest
from sqlalchemy.exc import IntegrityError

from app import crud
from app.models import Rental


def is_available(client, locker):
    return client.get(f"/lockers/{locker['id']}").json()["is_available"]


@pytest.mark.parametrize(
    ("rate", "hours", "total"), [("500.00", 1, "500.00"), ("0.10", 3, "0.30"), ("1000000", 720, "720000000")]
)
def test_calculate_price_is_exact(rate, hours, total):
    assert crud.calculate_price(Decimal(rate), hours) == Decimal(total)


def test_create_rental(customer, locker, rent):
    rental = rent(customer, locker["id"], hours=3, note="Blue suitcase")
    assert rental["status"] == "ACTIVE"
    assert rental["total_price"] == "1500.00"
    assert rental["customer"]["email"] == "first@example.com"
    assert rental["locker"]["location"]["name"] == "Airport"
    start, end = (datetime.fromisoformat(rental[key]) for key in ("start_time", "end_time"))
    assert end - start == timedelta(hours=3)
    assert start.tzinfo is not None
    assert not is_available(customer, locker)


@pytest.mark.parametrize("hours", [0, -1, 721, 1.5, "many", None])
def test_invalid_duration(customer, locker, hours):
    response = customer.post("/rentals", json={"locker_id": locker["id"], "duration_hours": hours})
    assert response.status_code == 422


@pytest.mark.parametrize("extra", [{"total_price": "1.00"}, {"user_id": 99}, {"customer_name": "X"}])
def test_client_cannot_send_price_or_owner(customer, locker, extra):
    body = {"locker_id": locker["id"], "duration_hours": 1} | extra
    assert customer.post("/rentals", json=body).status_code == 422


def test_cannot_rent_missing_inactive_or_occupied_locker(customer, other_customer, locker, make_locker, rent):
    inactive = make_locker(locker["location"]["id"], "A-102", is_active=False)
    rent(customer, locker["id"])
    for locker_id, code in [(99, 404), (inactive["id"], 409), (locker["id"], 409)]:
        body = {"locker_id": locker_id, "duration_hours": 1}
        assert other_customer.post("/rentals", json=body).status_code == code


def test_maximum_price_fits_in_the_database(customer, locker, make_locker, rent):
    expensive = make_locker(locker["location"]["id"], "VIP", hourly_rate="1000000.00")
    assert rent(customer, expensive["id"], hours=720)["total_price"] == "720000000.00"


def test_complete_rental_frees_the_locker(customer, locker, rent):
    url = f"/rentals/{rent(customer, locker['id'])['id']}"
    completed = customer.post(f"{url}/complete")
    assert completed.status_code == 200
    assert completed.json()["status"] == "COMPLETED"
    assert completed.json()["ended_at"] is not None
    assert is_available(customer, locker)

    # A finished rental cannot change any more
    assert customer.post(f"{url}/complete").status_code == 409
    assert customer.delete(url).status_code == 409
    assert customer.put(url, json={"duration_hours": 10}).status_code == 409


def test_extend_rental_uses_the_original_rate(admin, customer, locker, rent):
    rental = rent(customer, locker["id"], hours=3)
    new_rate = {"location_id": 1, "number": "A-101", "size": "MEDIUM", "hourly_rate": "900.00"}
    assert admin.put(f"/lockers/{locker['id']}", json=new_rate).status_code == 200

    url = f"/rentals/{rental['id']}"
    extended = customer.put(url, json={"duration_hours": 5, "note": "Later flight"}).json()
    assert extended["total_price"] == "2500.00"
    assert extended["note"] == "Later flight"
    start, end = (datetime.fromisoformat(extended[key]) for key in ("start_time", "end_time"))
    assert end - start == timedelta(hours=5)

    assert customer.put(url, json={"duration_hours": 4}).status_code == 409
    assert customer.put(url, json={"duration_hours": 721}).status_code == 422


def test_cancel_keeps_history(customer, locker, rent):
    url = f"/rentals/{rent(customer, locker['id'])['id']}"
    assert customer.delete(url).status_code == 204
    assert customer.get(url).json()["status"] == "CANCELLED"
    assert is_available(customer, locker)


def test_customer_cannot_cancel_after_the_window(admin, customer, locker, rent, shift_rental):
    rental = rent(customer, locker["id"])
    shift_rental(rental["id"], minutes=16)
    assert customer.delete(f"/rentals/{rental['id']}").status_code == 409
    assert admin.delete(f"/rentals/{rental['id']}").status_code == 204


def test_overdue_rental_expires_automatically(customer, other_customer, locker, rent, shift_rental):
    rental = rent(customer, locker["id"], hours=1)
    shift_rental(rental["id"], hours=2)

    assert is_available(customer, locker)
    expired = customer.get(f"/rentals/{rental['id']}").json()
    assert expired["status"] == "EXPIRED"
    assert expired["ended_at"] == expired["end_time"]
    assert customer.post(f"/rentals/{rental['id']}/complete").status_code == 409
    rent(other_customer, locker["id"])


def test_simultaneous_rentals_only_one_succeeds(customer, other_customer, locker):
    body = {"locker_id": locker["id"], "duration_hours": 1}
    clients = [customer, other_customer] * 4
    with ThreadPoolExecutor(len(clients)) as pool:
        codes = list(pool.map(lambda client: client.post("/rentals", json=body).status_code, clients))
    assert sorted(codes) == [201] + [409] * 7


def test_database_itself_rejects_double_booking(customer, locker, rent, db):
    rental = db.get(Rental, rent(customer, locker["id"])["id"])
    copy = {c.key: getattr(rental, c.key) for c in Rental.__table__.columns if c.key != "id"}
    db.add(Rental(**copy))
    with pytest.raises(IntegrityError):
        db.commit()


def test_list_filters_sorting_and_pagination(admin, customer, other_customer, catalog, rent, shift_rental):
    first = rent(customer, catalog.a1["id"], hours=1)  # 200
    customer.post(f"/rentals/{first['id']}/complete")
    shift_rental(first["id"], days=10)
    second = rent(customer, catalog.a2["id"], hours=2)  # 1800
    third = rent(other_customer, catalog.s1["id"], hours=1)  # 300

    def ids(client, **params):
        response = client.get("/rentals", params=params)
        assert response.status_code == 200
        return [item["id"] for item in response.json()["items"]]

    assert ids(customer) == [second["id"], first["id"]]
    assert ids(admin) == [third["id"], second["id"], first["id"]]
    assert ids(admin, status=["COMPLETED", "EXPIRED"]) == [first["id"]]
    assert ids(admin, search="railway") == [third["id"]]
    assert ids(admin, search="second@") == [third["id"]]
    assert ids(customer, search="first@") == []  # customers search lockers, not accounts
    week_ago = (crud.utc_now() - timedelta(days=7)).isoformat()
    assert ids(admin, date_to=week_ago) == [first["id"]]
    assert ids(admin, date_from=week_ago, status="ACTIVE", search="airport") == [second["id"]]
    assert ids(admin, sort_by="total_price", order="asc") == [first["id"], third["id"], second["id"]]
    assert ids(admin, page=2, page_size=2) == [first["id"]]

    assert admin.get("/rentals", params={"status": "LOST"}).status_code == 422
    reversed_dates = {"date_from": "2026-02-01", "date_to": "2026-01-01"}
    assert admin.get("/rentals", params=reversed_dates).status_code == 400
