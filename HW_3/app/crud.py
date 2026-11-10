from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models import Cat, Dish, Ingredient, Order, OrderItem

# load related objects together with the main query (avoids N+1 queries)
CAT_LOAD = (selectinload(Cat.allergies), selectinload(Cat.orders))
DISH_LOAD = (selectinload(Dish.ingredients),)
ORDER_LOAD = (selectinload(Order.cat), selectinload(Order.items).selectinload(OrderItem.dish))


def save(db: Session, obj):
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


def delete(db: Session, obj) -> None:
    db.delete(obj)
    db.commit()


def apply_fields(obj, data: dict) -> None:
    for field, value in data.items():
        setattr(obj, field, value)


# Ingredients

def list_ingredients(db: Session) -> list[Ingredient]:
    return list(db.scalars(select(Ingredient).order_by(Ingredient.name)))


def get_ingredient(db: Session, ingredient_id: int) -> Ingredient | None:
    return db.get(Ingredient, ingredient_id)


def get_ingredient_by_name(db: Session, name: str) -> Ingredient | None:
    return db.scalar(select(Ingredient).where(func.lower(Ingredient.name) == name.lower()))


def get_ingredients_by_ids(db: Session, ids: list[int]) -> list[Ingredient]:
    if not ids:
        return []
    return list(db.scalars(select(Ingredient).where(Ingredient.id.in_(ids))))


# Cats

def list_cats(db: Session, allergic_to: int | None = None) -> list[Cat]:
    stmt = select(Cat).options(*CAT_LOAD).order_by(Cat.id)
    if allergic_to is not None:
        stmt = stmt.where(Cat.allergies.any(Ingredient.id == allergic_to))
    return list(db.scalars(stmt))


def get_cat(db: Session, cat_id: int) -> Cat | None:
    return db.get(Cat, cat_id, options=CAT_LOAD)


# Dishes

def list_dishes(
    db: Session,
    category: str | None = None,
    max_price=None,
    ingredient_id: int | None = None,
    exclude_ingredient_ids: list[int] | None = None,
    only_available: bool = False,
) -> list[Dish]:
    stmt = select(Dish).options(*DISH_LOAD).order_by(Dish.id)
    if category:
        stmt = stmt.where(Dish.category == category)
    if max_price is not None:
        stmt = stmt.where(Dish.price <= max_price)
    if ingredient_id is not None:
        # dishes that contain this ingredient (EXISTS over dish_ingredients)
        stmt = stmt.where(Dish.ingredients.any(Ingredient.id == ingredient_id))
    if exclude_ingredient_ids:
        # dishes that contain none of these ingredients
        stmt = stmt.where(~Dish.ingredients.any(Ingredient.id.in_(exclude_ingredient_ids)))
    if only_available:
        stmt = stmt.where(Dish.is_available.is_(True))
    return list(db.scalars(stmt))


def get_dish(db: Session, dish_id: int) -> Dish | None:
    return db.get(Dish, dish_id, options=DISH_LOAD)


def get_dish_by_name(db: Session, name: str) -> Dish | None:
    return db.scalar(select(Dish).where(func.lower(Dish.name) == name.lower()))


def get_dishes_by_ids(db: Session, ids: list[int]) -> list[Dish]:
    return list(db.scalars(select(Dish).options(*DISH_LOAD).where(Dish.id.in_(ids))))


# Orders

def list_orders(
    db: Session, cat_id: int | None = None, status: str | None = None, dish_id: int | None = None
) -> list[Order]:
    stmt = select(Order).options(*ORDER_LOAD).order_by(Order.id)
    if cat_id is not None:
        stmt = stmt.where(Order.cat_id == cat_id)
    if status:
        stmt = stmt.where(Order.status == status)
    if dish_id is not None:
        # orders that have at least one line with this dish
        stmt = stmt.where(Order.items.any(OrderItem.dish_id == dish_id))
    return list(db.scalars(stmt))


def get_order(db: Session, order_id: int) -> Order | None:
    return db.get(Order, order_id, options=ORDER_LOAD)
