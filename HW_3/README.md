# HW3 - Cat Pizzeria API

REST API for a pizzeria where the customers are cats. Cats have allergies, so the API does not allow ordering a dish with an ingredient the cat is allergic to.

Endpoints are described in [API_DOCUMENTATION.md](API_DOCUMENTATION.md).
Postman collection: [postman/Cat_Pizzeria_API.postman_collection.json](postman/Cat_Pizzeria_API.postman_collection.json)

## Stack

Python 3.12, FastAPI, SQLAlchemy 2.0, Pydantic, PostgreSQL 16, Docker Compose

## How to run

```bash
cd HW_3
cp .env.example .env
docker compose up --build
```

API: http://localhost:8000, Swagger: http://localhost:8000/docs

Tables are created on startup, and some demo data is added if the database is empty (4 cats, 9 ingredients, 9 dishes, 5 orders).

Without Docker the app uses SQLite (`pizzeria.db`):

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Project structure

```
app/
├── main.py          # app setup
├── database.py      # db connection
├── models.py        # SQLAlchemy models
├── schemas.py       # Pydantic schemas (validation)
├── crud.py          # db queries
├── seed.py          # demo data
└── routers/
    ├── common.py    # shared helpers (404 checks, allergy check)
    ├── cats.py
    ├── dishes.py
    ├── ingredients.py
    └── orders.py
```

## Database

| Table | Fields |
|-------|--------|
| cats | id, name, breed, age_years, address |
| ingredients | id, name (unique) |
| dishes | id, name (unique), category, description, price, is_available |
| orders | id, cat_id, status, delivery_address, comment, created_at |
| order_items | id, order_id, dish_id, quantity, unit_price |
| dish_ingredients | dish_id, ingredient_id |
| cat_allergies | cat_id, ingredient_id |

Relationships:

- Cat → Orders: one-to-many
- Order → OrderItems: one-to-many (items are deleted with the order)
- Dish → OrderItems: one-to-many
- Dish ↔ Ingredients: many-to-many
- Cat ↔ Ingredients (allergies): many-to-many

## Rules

- A cat cannot order a dish that contains its allergen or a dish that is not available (409).
- Order status: `pending → cooking → delivering → delivered`, and `pending/cooking → cancelled`. Other changes return 409.
- An order that is cooking or delivering cannot be deleted.
- A cat with orders, a dish that was ordered, or an ingredient used in a dish cannot be deleted (409).
- Order items save the price at the moment of ordering, `total_price` is calculated from them.

## Postman

Import the collection, `baseUrl` = `http://localhost:8000`. Run the folders in order (Cats → Ingredients → Dishes → Orders → Errors → Delete), because the create requests save IDs into collection variables that the next requests use.
