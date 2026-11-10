# API Documentation

Base URL: `http://localhost:8000`
All requests and responses are JSON. Prices are returned as strings with 2 decimals (`"2500.00"`).

## Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| GET | `/cats` | Get all cats |
| POST | `/cats` | Create a cat |
| GET | `/cats/{id}` | Get a cat |
| PUT | `/cats/{id}` | Update a cat |
| DELETE | `/cats/{id}` | Delete a cat |
| GET | `/cats/{id}/orders` | Get orders of a cat |
| GET | `/dishes` | Get the menu |
| POST | `/dishes` | Create a dish |
| GET | `/dishes/{id}` | Get a dish |
| PATCH | `/dishes/{id}` | Update a dish |
| DELETE | `/dishes/{id}` | Delete a dish |
| GET | `/ingredients` | Get all ingredients |
| POST | `/ingredients` | Create an ingredient |
| DELETE | `/ingredients/{id}` | Delete an ingredient |
| GET | `/orders` | Get all orders |
| POST | `/orders` | Create an order |
| GET | `/orders/{id}` | Get an order |
| PATCH | `/orders/{id}/status` | Change order status |
| DELETE | `/orders/{id}` | Delete an order |

## Status codes

| Code | When |
|------|------|
| 200 | OK |
| 201 | Created |
| 204 | Deleted |
| 400 | Empty body in PATCH |
| 404 | Object not found (in URL or by id in body) |
| 409 | Conflict: allergy, dish not available, wrong status change, duplicate name, deleting something that is still used |
| 422 | Validation error: missing or wrong fields, wrong types, extra fields |

Error format:

```json
{ "detail": "Cat 999 not found" }
```

---

## Cats

### GET /cats

Response `200`:

```json
[
  {
    "id": 2,
    "name": "Murka",
    "breed": "British Shorthair",
    "age_years": 7,
    "address": "Dostyk St 22, windowsill",
    "allergies": [{ "id": 6, "name": "Cream" }, { "id": 5, "name": "Mozzarella" }],
    "orders_count": 1
  }
]
```

### POST /cats

Body:

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| name | string | yes | 1-50 chars |
| address | string | yes | 1-200 chars |
| breed | string | no | up to 50 chars |
| age_years | int | no | 0-30 |
| allergy_ids | int[] | no | ingredient ids |

```json
{
  "name": "Pushok",
  "breed": "Scottish Fold",
  "age_years": 3,
  "address": "Kabanbay Batyr 15, laundry basket",
  "allergy_ids": [4]
}
```

Response `201`: created cat (same format as in GET).
Errors: `404` ingredient not found, `422` validation error.

### GET /cats/{id}

Response `200`: one cat. Errors: `404`.

### PUT /cats/{id}

Body is the same as in POST (all fields are replaced). Response `200`: updated cat. Errors: `404`, `422`.

### DELETE /cats/{id}

Response `204`. Errors: `404`, `409` if the cat has orders.

### GET /cats/{id}/orders

Response `200`: list of orders of this cat (format as in GET /orders). Errors: `404`.

---

## Dishes

### GET /dishes

Query params (optional):

- `category` - `pizza`, `snack`, `drink` or `dessert`
- `max_price` - number

Example: `GET /dishes?category=pizza&max_price=3000`

Response `200`:

```json
[
  {
    "id": 1,
    "name": "Tuna Margherita",
    "category": "pizza",
    "description": "The classic. Extra tuna, no tomatoes.",
    "price": "2500.00",
    "is_available": true,
    "ingredients": [{ "id": 5, "name": "Mozzarella" }, { "id": 1, "name": "Tuna" }]
  }
]
```

### POST /dishes

Body:

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| name | string | yes | 1-100 chars, unique |
| category | string | yes | pizza / snack / drink / dessert |
| price | number | yes | > 0 |
| description | string | no | |
| is_available | bool | no | default true |
| ingredient_ids | int[] | no | ingredient ids |

```json
{
  "name": "Anchovy Pizza",
  "category": "pizza",
  "price": 2600,
  "ingredient_ids": [10, 5]
}
```

Response `201`: created dish. Errors: `404` ingredient not found, `409` name already exists, `422`.

### GET /dishes/{id}

Response `200`: one dish. Errors: `404`.

### PATCH /dishes/{id}

Body: any fields from POST.

```json
{ "price": 2800 }
```

Response `200`: updated dish. Errors: `400` empty body, `404`, `409`, `422`.

### DELETE /dishes/{id}

Response `204`. Errors: `404`, `409` if the dish was already ordered (use `"is_available": false` instead).

---

## Ingredients

### GET /ingredients

Response `200`:

```json
[{ "id": 7, "name": "Catnip" }, { "id": 3, "name": "Chicken" }]
```

### POST /ingredients

Body:

```json
{ "name": "Anchovy" }
```

Response `201`: `{ "id": 10, "name": "Anchovy" }`. Errors: `409` already exists, `422`.

### DELETE /ingredients/{id}

Response `204`. Errors: `404`, `409` if the ingredient is used in a dish.

---

## Orders

### GET /orders

Query params (optional): `status` - `pending`, `cooking`, `delivering`, `delivered`, `cancelled`.

Response `200`:

```json
[
  {
    "id": 1,
    "cat": { "id": 1, "name": "Barsik" },
    "status": "delivered",
    "delivery_address": "Abay Ave 10, apt 5, under the sofa",
    "comment": "Ring twice, I am napping",
    "created_at": "2026-11-10T14:16:47.009260Z",
    "items": [
      { "id": 1, "dish": { "id": 1, "name": "Tuna Margherita" }, "quantity": 1, "unit_price": "2500.00", "subtotal": "2500.00" },
      { "id": 2, "dish": { "id": 6, "name": "Cream Saucer" }, "quantity": 2, "unit_price": "800.00", "subtotal": "1600.00" }
    ],
    "total_price": "4100.00"
  }
]
```

### POST /orders

Body:

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| cat_id | int | yes | cat must exist |
| items | list | yes | 1-20 items, `dish_id` + `quantity` (1-20, default 1), each dish only once |
| delivery_address | string | no | default is the cat's address |
| comment | string | no | |

```json
{
  "cat_id": 1,
  "items": [{ "dish_id": 1, "quantity": 2 }, { "dish_id": 7 }],
  "comment": "Leave it near the door"
}
```

Response `201`: created order with status `pending`.
Errors:

- `404` cat or dish not found
- `409` the cat is allergic to the dish: `{ "detail": "Murka is allergic to Mozzarella in 'Tuna Margherita'" }`
- `409` the dish is not available
- `422` validation error

### GET /orders/{id}

Response `200`: one order. Errors: `404`.

### PATCH /orders/{id}/status

Body:

```json
{ "status": "cooking" }
```

Allowed changes:

```
pending -> cooking -> delivering -> delivered
pending -> cancelled
cooking -> cancelled
```

Response `200`: updated order. Errors: `404`, `409` wrong status change, `422` unknown status.

### DELETE /orders/{id}

Response `204`. Errors: `404`, `409` if the order is `cooking` or `delivering`.
