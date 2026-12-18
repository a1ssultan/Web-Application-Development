# LockerHub API documentation

- **Base URL:** `http://localhost:8080/api`
- **Swagger UI:** `http://localhost:8080/api/docs`
- **Format:** JSON. Requests with a body need `Content-Type: application/json`
- **Timestamps:** ISO 8601 in UTC, for example `2026-12-16T18:59:53.892079Z`
- **Money:** Kazakhstani tenge as a decimal string with 2 decimal places, for example `"1800.00"`

## Contents

- [Endpoints](#endpoints)
- [Authentication](#authentication)
- [Roles and permissions](#roles-and-permissions)
- [Common rules](#common-rules): pagination, errors, status codes
- [Auth endpoints](#auth-endpoints) · [Locations](#locations) · [Lockers](#lockers) · [Rentals](#rentals) · [Admin and health](#admin-and-health)
- [Business rules](#business-rules)

## Endpoints

| Method | Path | Purpose | Access | Success |
|---|---|---|---|---|
| POST | `/auth/signup` | Create a customer account | Public | 201 |
| POST | `/auth/login` | Log in | Public | 200 |
| POST | `/auth/logout` | Log out, invalidate the session | Logged in | 204 |
| GET | `/auth/me` | Current user | Logged in | 200 |
| PATCH | `/auth/me` | Update name, email or password | Logged in | 200 |
| GET | `/locations` | List locations | Public | 200 |
| GET | `/locations/cities` | Cities that have locations | Public | 200 |
| GET | `/locations/{id}` | Get a location | Public | 200 |
| POST | `/locations` | Create a location | Admin | 201 |
| PUT | `/locations/{id}` | Update a location | Admin | 200 |
| DELETE | `/locations/{id}` | Delete an empty location | Admin | 204 |
| GET | `/lockers` | List lockers | Public | 200 |
| GET | `/lockers/available` | List lockers that can be rented now | Public | 200 |
| GET | `/lockers/{id}` | Get a locker | Public | 200 |
| POST | `/lockers` | Create a locker | Admin | 201 |
| PUT | `/lockers/{id}` | Update or deactivate a locker | Admin | 200 |
| DELETE | `/lockers/{id}` | Delete a locker that was never rented | Admin | 204 |
| GET | `/rentals` | List own rentals (customer) or all (admin) | Logged in | 200 |
| GET | `/rentals/{id}` | Get a rental | Owner or admin | 200 |
| POST | `/rentals` | Rent a locker | Customer | 201 |
| PUT | `/rentals/{id}` | Extend a rental or change its note | Owner or admin | 200 |
| POST | `/rentals/{id}/complete` | Complete a rental, free the locker | Owner or admin | 200 |
| DELETE | `/rentals/{id}` | Cancel a rental (kept in the history) | Owner or admin | 204 |
| GET | `/admin/stats` | Dashboard statistics | Admin | 200 |
| GET | `/health` | API and database check | Public | 200 |

## Authentication

LockerHub uses **server-side sessions with cookies**. `POST /auth/login` sets two cookies:

| Cookie | HttpOnly | Purpose |
|---|---|---|
| `lockerhub_session` | yes | Random session token. JavaScript cannot read it. The database stores only its SHA-256 hash |
| `lockerhub_csrf` | no | CSRF token that the client sends back in a header |

Both have `SameSite=Lax` and `Path=/`, live for 7 days by default, and get `Secure` when `COOKIE_SECURE=true`.

**Every POST, PUT, PATCH and DELETE request of a logged-in user must contain the header `X-CSRF-Token`** with the value of the `lockerhub_csrf` cookie. Signup and login do not need it.

Logout deletes the session from the database, so a copied cookie stops working immediately. Changing the password ends all other sessions of the user.

Example with curl:

```bash
API=http://localhost:8080/api
# Read the password without showing it or saving it in the shell history
printf 'Password: '; read -rs PASSWORD; echo

curl -c cookies.txt "$API/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\": \"aliya@example.com\", \"password\": \"$PASSWORD\"}"

CSRF=$(awk '$6 == "lockerhub_csrf" {print $7}' cookies.txt)
curl -b cookies.txt "$API/rentals" -H "X-CSRF-Token: $CSRF" -H 'Content-Type: application/json' \
  -d '{"locker_id": 5, "duration_hours": 3}'
```

In Swagger UI: call `POST /auth/login`, then click **Authorize** and paste the value of the `lockerhub_csrf` cookie into `X-CSRF-Token`. The browser sends the session cookie by itself.

Nginx limits signup and login together to about 1 request per second per client, with a burst of 20. After that it answers `429 Too Many Requests` with an HTML body.

## Roles and permissions

| Role | Permissions |
|---|---|
| Guest | Read locations and lockers, sign up, log in |
| `CUSTOMER` | Also: rent lockers, read and change **own** rentals, edit own profile |
| `ADMIN` | Also: manage locations and lockers, read and change **all** rentals, see statistics. Administrators cannot rent lockers |

Signup always creates a `CUSTOMER`. A `role` field in a request is rejected with 422. Administrators are created only with the CLI command `python -m scripts.create_admin`.

## Common rules

### Pagination

`GET /locations`, `/lockers`, `/lockers/available` and `/rentals` accept `page` (from 1, default 1) and `page_size` (1 to 100, default 12) and return:

```json
{ "items": [], "total": 21, "page": 1, "page_size": 12, "total_pages": 2 }
```

A page after the last one returns an empty `items` list. Filters can be combined: all conditions must match. `search` ignores upper and lower case and finds parts of words.

### Errors

```json
{ "detail": "Locker is already occupied" }
```

Validation errors (422) contain a list. The rejected values are not repeated, so a password can never appear in a response.

```json
{
  "detail": [
    { "type": "greater_than", "loc": ["body", "duration_hours"], "msg": "Input should be greater than 0" }
  ]
}
```

### Status codes

| Code | Meaning |
|---|---|
| 200 / 201 / 204 | Success / created / success without a body |
| 400 | The request is well-formed but contradictory: reversed price or date range, wrong current password |
| 401 | Not logged in, session expired, or wrong email or password |
| 403 | Logged in, but not allowed. Also: CSRF token is missing or wrong |
| 404 | The record does not exist |
| 409 | Conflict with the current state: duplicate, occupied locker, finished rental, record in use |
| 422 | Validation failed. Unknown body fields are also rejected |
| 429 | Too many login or signup attempts |
| 503 | `/health` only: the database cannot be reached |

## Auth endpoints

### User object

```json
{
  "id": 2,
  "email": "aliya@example.com",
  "full_name": "Aliya S.",
  "role": "CUSTOMER",
  "created_at": "2026-12-16T18:59:53.834075Z",
  "updated_at": "2026-12-16T18:59:53.834075Z"
}
```

### POST `/auth/signup`

| Field | Rules |
|---|---|
| `email` | Required, valid address. Saved in lower case, must be unique |
| `password` | Required, 8 to 128 characters |
| `full_name` | Required, 1 to 100 characters |

**201**: user object. Signup does not log in; call `/auth/login` next. **409**: the email is taken. **422**: invalid data.

### POST `/auth/login`

Body: `email`, `password`. **200**: user object and two `Set-Cookie` headers. **401**: `Incorrect email or password`, the same answer for an unknown email and a wrong password.

### POST `/auth/logout`

No body. **204**: session deleted, cookies cleared. **401**, **403**.

### GET `/auth/me`

**200**: user object. **401**: not logged in.

### PATCH `/auth/me`

All fields are optional: `full_name`, `email`, `new_password`, `current_password`. A new email or password requires `current_password`.

```json
{ "full_name": "Aliya Serik" }
```

**200**: updated user. **400**: current password is missing or wrong. **401**, **403**. **409**: the email is taken. **422**.

## Locations

### Location object

```json
{
  "id": 1,
  "name": "Almaty International Airport",
  "address": "Mailin St 2",
  "city": "Almaty",
  "description": "Arrivals hall, next to the currency exchange. Open 24 hours.",
  "created_at": "2026-12-16T18:59:53.759333Z",
  "updated_at": "2026-12-16T18:59:53.759333Z",
  "total_lockers": 9,
  "available_lockers": 9,
  "min_hourly_rate": "400.00"
}
```

`total_lockers`, `available_lockers` and `min_hourly_rate` are calculated. `min_hourly_rate` is the lowest price of lockers in service, or `null`.

### GET `/locations`

| Parameter | Values | Default |
|---|---|---|
| `search` | Part of the name, address or city | |
| `city` | City name, upper or lower case | |
| `sort_by` | `name`, `city`, `created_at`, `available_lockers` | `name` |
| `order` | `asc`, `desc` | `asc` |
| `page`, `page_size` | See [pagination](#pagination) | 1, 12 |

Example: `GET /locations?city=Almaty&search=station&sort_by=available_lockers&order=desc`

**200**: page of location objects. **422**: invalid parameter.

### GET `/locations/cities`

**200**: `["Almaty", "Astana", "Shymkent"]`

### GET `/locations/{id}`

**200**: location object. **404**. **422**: the ID is not a positive number.

### POST `/locations` and PUT `/locations/{id}`

| Field | Rules |
|---|---|
| `name` | Required, 1 to 120 characters, unique within the city |
| `city` | Required, 1 to 80 characters |
| `address` | Required, 1 to 200 characters |
| `description` | Optional, up to 1000 characters |

PUT replaces all fields. **201** or **200**: location object. **401**, **403**. **404** (PUT). **409**: this name already exists in the city. **422**.

### DELETE `/locations/{id}`

**204**. **401**, **403**, **404**. **409**: `Location has lockers and cannot be deleted`.

## Lockers

### Locker object

```json
{
  "id": 5,
  "number": "A-105",
  "size": "MEDIUM",
  "hourly_rate": "600.00",
  "is_active": true,
  "is_available": true,
  "created_at": "2026-12-16T18:59:53.766027Z",
  "updated_at": "2026-12-16T18:59:53.766027Z",
  "location": {
    "id": 1,
    "name": "Almaty International Airport",
    "address": "Mailin St 2",
    "city": "Almaty"
  }
}
```

`is_active` is set by the administrator. `is_available` is calculated: the locker is active and has no ongoing rental.

### GET `/lockers`

| Parameter | Values | Default |
|---|---|---|
| `search` | Part of the locker number, location name or city | |
| `size` | `SMALL`, `MEDIUM`, `LARGE` | |
| `location_id` | Location ID | |
| `city` | City name, upper or lower case | |
| `available` | `true`, `false` | |
| `min_price`, `max_price` | Hourly rate, inclusive, 0 to 1000000 | |
| `sort_by` | `hourly_rate`, `number`, `created_at` | `number` |
| `order` | `asc`, `desc` | `asc` |
| `page`, `page_size` | See [pagination](#pagination) | 1, 12 |

Example: `GET /lockers?search=A-1&size=MEDIUM&available=true&location_id=1&sort_by=hourly_rate&order=asc&page=1&page_size=12`

**200**: page of locker objects. **400**: `min_price cannot be greater than max_price`. **422**: invalid parameter.

### GET `/lockers/available`

Only lockers that can be rented now. Same parameters as `GET /lockers`, except `available`.

### GET `/lockers/{id}`

**200**: locker object. **404**: `Locker 99 not found`. **422**.

### POST `/lockers` and PUT `/lockers/{id}`

```json
{ "location_id": 1, "number": "A-110", "size": "MEDIUM", "hourly_rate": "600.00", "is_active": true }
```

| Field | Rules |
|---|---|
| `location_id` | Required, existing location |
| `number` | Required, 1 to 20 characters, unique within the location |
| `size` | Required: `SMALL`, `MEDIUM` or `LARGE` |
| `hourly_rate` | Required, greater than 0, up to 1000000, at most 2 decimal places |
| `is_active` | Optional, default `true` |

PUT replaces all fields. While a locker is occupied, its number, size and location cannot change; price and `is_active` can. A new price does not affect existing rentals.

**201** or **200**: locker object. **401**, **403**. **404**: locker or location does not exist. **409**: duplicate number, or the locker is occupied. **422**.

### DELETE `/lockers/{id}`

**204**. **401**, **403**, **404**. **409**: the locker has rentals. Set `is_active` to `false` instead.

## Rentals

### Rental object

```json
{
  "id": 1,
  "status": "ACTIVE",
  "start_time": "2026-12-16T18:59:53.892079Z",
  "end_time": "2026-12-16T21:59:53.892079Z",
  "ended_at": null,
  "cancellable_until": "2026-12-16T19:14:53.892079Z",
  "duration_hours": 3,
  "hourly_rate": "600.00",
  "total_price": "1800.00",
  "note": "Blue suitcase",
  "locker": {
    "id": 5,
    "number": "A-105",
    "size": "MEDIUM",
    "location": { "id": 1, "name": "Almaty International Airport", "address": "Mailin St 2", "city": "Almaty" }
  },
  "customer": { "id": 2, "full_name": "Aliya S.", "email": "aliya@example.com" }
}
```

`hourly_rate` is the rate at booking time. `ended_at` is the moment when the rental was completed, cancelled or expired.

### GET `/rentals`

Customers receive only their own rentals, administrators receive all of them.

| Parameter | Values | Default |
|---|---|---|
| `search` | Part of the locker number, location name or city. For administrators also customer name or email | |
| `status` | `ACTIVE`, `COMPLETED`, `EXPIRED`, `CANCELLED`. Can be repeated: `status=EXPIRED&status=CANCELLED` | |
| `date_from`, `date_to` | Range of `start_time`, inclusive, ISO 8601. UTC is assumed without a timezone | |
| `sort_by` | `start_time`, `end_time`, `total_price` | `start_time` |
| `order` | `asc`, `desc` | `desc` |
| `page`, `page_size` | See [pagination](#pagination) | 1, 12 |

**200**: page of rental objects. **400**: `date_from cannot be later than date_to`. **401**. **422**.

### GET `/rentals/{id}`

**200**: rental object. **401**. **403**: `This rental belongs to another customer`. **404**.

### POST `/rentals`

```json
{ "locker_id": 5, "duration_hours": 3, "note": "Blue suitcase" }
```

`duration_hours` is a whole number from 1 to 720. `note` is optional, up to 200 characters. The customer is taken from the session and the price from the database. Fields such as `user_id` or `total_price` are rejected with 422.

**201**: rental object.

| Error | Reason |
|---|---|
| 401 | Not logged in |
| 403 | Administrators cannot rent; or wrong CSRF token |
| 404 | The locker does not exist |
| 409 | `Locker is not active` or `Locker is already occupied` |
| 422 | Invalid body |

### PUT `/rentals/{id}`

```json
{ "duration_hours": 5, "note": "Later train" }
```

`duration_hours` is the new **total** duration, counted from the original start. The end time and price are recalculated with the original hourly rate. Send the note again to keep it.

**200**: rental object. **401**, **403**, **404**. **409**: the rental is finished, or the new duration is shorter. **422**.

### POST `/rentals/{id}/complete`

No body. Sets the status to `COMPLETED` and frees the locker. The booked price does not change. **200**: rental object. **401**, **403**, **404**. **409**: `Rental is already COMPLETED`.

### DELETE `/rentals/{id}`

Cancels an active rental. The record is **not** removed: it stays in the history as `CANCELLED` and does not count as revenue. Customers can do this during the first 15 minutes, administrators at any time.

**204**. **401**, **403**, **404**. **409**: the rental is finished, or the 15 minutes have passed.

## Admin and health

### GET `/admin/stats`

```json
{
  "total_lockers": 63,
  "available_lockers": 62,
  "occupied_lockers": 1,
  "inactive_lockers": 0,
  "total_locations": 7,
  "total_customers": 1,
  "active_rentals": 1,
  "rentals_last_7_days": 1,
  "total_revenue": "1800.00",
  "busiest_locations": [
    { "id": 1, "name": "Almaty International Airport", "city": "Almaty", "total_lockers": 9, "occupied_lockers": 1 }
  ]
}
```

Up to 5 busiest locations. `total_revenue` is the sum of all rentals that were not cancelled. **401**, **403**.

### GET `/health`

**200**: `{ "status": "ok", "database": "connected" }`. **503**: `Database is not reachable`.

## Business rules

**Price.** `total_price = hourly_rate × duration_hours`, calculated by the server with `Decimal` and stored as `NUMERIC`. The rate is copied into the rental, so later price changes do not affect it.

**Availability** is never stored. A locker is available when it is active and has no `ACTIVE` rental with `end_time` in the future.

**Double booking.** Creating a rental locks the locker row with `SELECT … FOR UPDATE`. A second request for the same locker waits, then sees the new rental and gets 409. In addition, a partial unique index in PostgreSQL allows only one `ACTIVE` rental per locker.

**Expiration.** Before any rental is read or changed, rentals with a past `end_time` become `EXPIRED`. Availability also compares `end_time` with the current time, so an overdue rental never blocks a locker.

**Status changes**

```
ACTIVE ──► COMPLETED   by the customer or an administrator
       ──► CANCELLED   by the customer (first 15 minutes) or an administrator
       ──► EXPIRED     automatically, after end_time
```

Finished rentals cannot change any more.
