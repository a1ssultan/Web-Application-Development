import pytest


def test_location_crud(admin, guest):
    body = {"name": " Airport ", "city": "Almaty", "address": "Street 1", "description": "Hall A"}
    created = admin.post("/locations", json=body)
    assert created.status_code == 201
    assert created.json()["name"] == "Airport"  # whitespace is trimmed
    url = f"/locations/{created.json()['id']}"

    updated = admin.put(url, json=body | {"address": "Street 2"})
    assert updated.status_code == 200
    assert guest.get(url).json()["address"] == "Street 2"

    assert admin.delete(url).status_code == 204
    assert guest.get(url).status_code == 404


def test_location_statistics(guest, customer, catalog, rent):
    rent(customer, catalog.a1["id"])
    airport = guest.get(f"/locations/{catalog.airport['id']}").json()
    assert (airport["total_lockers"], airport["available_lockers"]) == (2, 1)
    assert airport["min_hourly_rate"] == "200.00"
    station = guest.get(f"/locations/{catalog.station['id']}").json()
    assert (station["total_lockers"], station["available_lockers"]) == (2, 1)  # S-2 is inactive


def test_duplicate_location(admin, make_location):
    first = make_location("Airport", "Almaty")
    make_location("Airport", "Astana")  # same name in another city is fine
    body = {"name": "Airport", "city": "Almaty", "address": "X"}
    assert admin.post("/locations", json=body).status_code == 409
    assert admin.put(f"/locations/{first['id'] + 1}", json=body).status_code == 409
    assert admin.put(f"/locations/{first['id']}", json=body).status_code == 200


def test_location_with_lockers_cannot_be_deleted(admin, locker):
    assert admin.delete(f"/locations/{locker['location']['id']}").status_code == 409


def test_missing_location(admin, guest):
    assert guest.get("/locations/99").status_code == 404
    assert admin.delete("/locations/99").status_code == 404


def test_search_filter_sort(guest, catalog):
    def names(**params):
        return [item["name"] for item in guest.get("/locations", params=params).json()["items"]]

    assert names() == ["Airport", "Railway Station"]
    assert names(order="desc") == ["Railway Station", "Airport"]
    assert names(search="rail") == ["Railway Station"]
    assert names(city="almaty") == ["Airport"]
    assert names(search="rail", city="Almaty") == []
    assert names(sort_by="available_lockers", order="desc") == ["Airport", "Railway Station"]
    assert guest.get("/locations/cities").json() == ["Almaty", "Astana"]


@pytest.mark.parametrize(
    "params", [{"sort_by": "password"}, {"order": "up"}, {"page": 0}, {"page_size": 101}]
)
def test_invalid_query_parameters(guest, params):
    assert guest.get("/locations", params=params).status_code == 422
