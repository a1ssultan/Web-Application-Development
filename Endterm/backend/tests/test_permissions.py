import pytest

LOCATION = {"name": "Mall", "city": "Almaty", "address": "Street 1"}
LOCKER = {"location_id": 1, "number": "Z-1", "size": "SMALL", "hourly_rate": "100.00"}
ADMIN_REQUESTS = [
    ("GET", "/admin/stats", None),
    ("POST", "/locations", LOCATION),
    ("PUT", "/locations/1", LOCATION),
    ("DELETE", "/locations/1", None),
    ("POST", "/lockers", LOCKER),
    ("PUT", "/lockers/1", LOCKER),
    ("DELETE", "/lockers/1", None),
]
PRIVATE_REQUESTS = [
    ("GET", "/rentals", None),
    ("GET", "/rentals/1", None),
    ("POST", "/rentals", {"locker_id": 1, "duration_hours": 1}),
    ("PUT", "/rentals/1", {"duration_hours": 5}),
    ("POST", "/rentals/1/complete", None),
    ("DELETE", "/rentals/1", None),
    ("PATCH", "/auth/me", {"full_name": "X"}),
    ("POST", "/auth/logout", None),
]


@pytest.mark.parametrize(("method", "url", "body"), ADMIN_REQUESTS + PRIVATE_REQUESTS)
def test_guest_gets_401(guest, locker, method, url, body):
    assert guest.request(method, url, json=body).status_code == 401


@pytest.mark.parametrize(("method", "url", "body"), ADMIN_REQUESTS)
def test_customer_gets_403_on_admin_endpoints(customer, locker, method, url, body):
    assert customer.request(method, url, json=body).status_code == 403


@pytest.mark.parametrize("url", ["/locations", "/locations/1", "/locations/cities", "/lockers", "/lockers/1"])
def test_guest_can_browse(guest, locker, url):
    assert guest.get(url).status_code == 200


def test_admin_cannot_rent(admin, locker):
    response = admin.post("/rentals", json={"locker_id": locker["id"], "duration_hours": 1})
    assert response.status_code == 403


def test_customer_cannot_access_rental_of_another_customer(customer, other_customer, locker, rent):
    url = f"/rentals/{rent(customer, locker['id'])['id']}"

    assert other_customer.get(url).status_code == 403
    assert other_customer.put(url, json={"duration_hours": 10}).status_code == 403
    assert other_customer.post(f"{url}/complete").status_code == 403
    assert other_customer.delete(url).status_code == 403
    assert other_customer.get("/rentals").json()["total"] == 0

    unchanged = customer.get(url).json()
    assert unchanged["status"] == "ACTIVE"
    assert unchanged["duration_hours"] == 3


def test_admin_can_manage_any_rental(admin, customer, locker, rent):
    rental = rent(customer, locker["id"])
    assert admin.get("/rentals").json()["items"][0]["customer"]["email"] == "first@example.com"
    assert admin.post(f"/rentals/{rental['id']}/complete").json()["status"] == "COMPLETED"


def test_secrets_never_appear_in_responses(admin, customer, locker, rent):
    rent(customer, locker["id"])
    for url in ["/auth/me", "/rentals", "/rentals/1", "/admin/stats"]:
        text = admin.get(url).text
        assert "argon2" not in text and "password" not in text and "token" not in text
