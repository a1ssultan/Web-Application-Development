import pytest


def body_of(locker, **changes):
    fields = {key: locker[key] for key in ("number", "size", "hourly_rate", "is_active")}
    return fields | {"location_id": locker["location"]["id"]} | changes


def test_locker_crud(admin, guest, make_location):
    location = make_location()
    body = {"location_id": location["id"], "number": "A-1", "size": "SMALL", "hourly_rate": "199.90"}
    created = admin.post("/lockers", json=body)
    assert created.status_code == 201
    assert created.json()["is_available"] is True
    assert created.json()["location"]["name"] == "Airport"
    url = f"/lockers/{created.json()['id']}"

    updated = admin.put(url, json=body | {"size": "LARGE", "hourly_rate": "750.00"})
    assert updated.status_code == 200
    public = guest.get(url).json()
    assert (public["size"], public["hourly_rate"]) == ("LARGE", "750.00")

    assert admin.delete(url).status_code == 204
    assert guest.get(url).status_code == 404


@pytest.mark.parametrize(
    "change",
    [
        {"number": " "},
        {"number": "x" * 21},
        {"number": "A\u0000"},
        {"size": "HUGE"},
        {"hourly_rate": "0"},
        {"hourly_rate": "-5"},
        {"hourly_rate": "1.999"},
        {"hourly_rate": "1000000.01"},
        {"location_id": 10**12},
    ],
)
def test_locker_validation(admin, locker, change):
    assert admin.post("/lockers", json=body_of(locker, number="B-1") | change).status_code == 422


def test_locker_needs_existing_location(admin, locker):
    assert admin.post("/lockers", json=body_of(locker, location_id=99)).status_code == 404
    assert admin.put(f"/lockers/{locker['id']}", json=body_of(locker, location_id=99)).status_code == 404


def test_number_is_unique_within_location(admin, locker, make_location, make_locker):
    assert admin.post("/lockers", json=body_of(locker)).status_code == 409
    second = make_locker(locker["location"]["id"], "A-102")
    assert admin.put(f"/lockers/{second['id']}", json=body_of(second, number="A-101")).status_code == 409
    make_locker(make_location("Mall")["id"], "A-101")  # the same number elsewhere is allowed


def test_locker_with_rentals_cannot_be_deleted(admin, customer, locker, rent):
    rental = rent(customer, locker["id"])
    assert admin.delete(f"/lockers/{locker['id']}").status_code == 409
    customer.post(f"/rentals/{rental['id']}/complete")
    assert admin.delete(f"/lockers/{locker['id']}").status_code == 409  # history is kept


def test_occupied_locker_cannot_be_moved_but_price_can_change(admin, customer, locker, rent):
    rental = rent(customer, locker["id"])
    url = f"/lockers/{locker['id']}"
    assert admin.put(url, json=body_of(locker, number="B-1")).status_code == 409
    assert admin.put(url, json=body_of(locker, hourly_rate="900.00")).status_code == 200
    assert customer.get(f"/rentals/{rental['id']}").json()["total_price"] == "1500.00"


def numbers(client, url="/lockers", **params):
    response = client.get(url, params=params)
    assert response.status_code == 200
    return [item["number"] for item in response.json()["items"]]


def test_filters(guest, customer, catalog, rent):
    rent(customer, catalog.a1["id"])
    assert numbers(guest) == ["A-1", "A-2", "S-1", "S-2"]
    assert numbers(guest, search="a-") == ["A-1", "A-2"]
    assert numbers(guest, search="railway") == ["S-1", "S-2"]
    assert numbers(guest, size="SMALL") == ["A-1", "S-1"]
    assert numbers(guest, location_id=catalog.station["id"]) == ["S-1", "S-2"]
    assert numbers(guest, city="Almaty") == ["A-1", "A-2"]
    assert numbers(guest, available=True) == ["A-2", "S-1"]
    assert numbers(guest, available=False) == ["A-1", "S-2"]
    assert numbers(guest, min_price=300, max_price=500) == ["S-1", "S-2"]
    assert numbers(guest, "/lockers/available") == ["A-2", "S-1"]
    # All filters are combined with AND
    assert numbers(guest, "/lockers/available", size="SMALL", city="Astana", max_price=300) == ["S-1"]


def test_search_treats_wildcards_as_text(guest, catalog):
    assert numbers(guest, search="%") == []
    assert numbers(guest, search="_") == []


def test_sorting(guest, catalog):
    assert numbers(guest, sort_by="hourly_rate") == ["A-1", "S-1", "S-2", "A-2"]
    assert numbers(guest, sort_by="hourly_rate", order="desc") == ["A-2", "S-2", "S-1", "A-1"]
    assert numbers(guest, sort_by="created_at", order="desc")[0] == "S-2"


def test_pagination(guest, catalog):
    page = guest.get("/lockers", params={"page": 2, "page_size": 3}).json()
    assert [item["number"] for item in page["items"]] == ["S-2"]
    assert {key: page[key] for key in page if key != "items"} == {
        "total": 4,
        "page": 2,
        "page_size": 3,
        "total_pages": 2,
    }
    assert guest.get("/lockers", params={"page": 50}).json()["items"] == []


@pytest.mark.parametrize(
    "params",
    [
        {"size": "HUGE"},
        {"available": "maybe"},
        {"sort_by": "id; DROP TABLE lockers"},
        {"order": "sideways"},
        {"page": -1},
        {"page_size": 1000},
        {"min_price": -1},
        {"location_id": "abc"},
    ],
)
def test_invalid_query_parameters(guest, params):
    assert guest.get("/lockers", params=params).status_code == 422


def test_reversed_price_range(guest):
    assert guest.get("/lockers", params={"min_price": 10, "max_price": 5}).status_code == 400


@pytest.mark.parametrize(("locker_id", "code"), [("99", 404), ("0", 422), ("abc", 422), ("99999999999", 422)])
def test_bad_locker_id(guest, locker_id, code):
    assert guest.get(f"/lockers/{locker_id}").status_code == code
