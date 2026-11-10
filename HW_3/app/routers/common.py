from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import crud
from app.models import Cat, Dish, Ingredient, Order


def not_found(entity: str, entity_id: int) -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, f"{entity} {entity_id} not found")


def conflict(message: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, message)


def get_cat_or_404(db: Session, cat_id: int) -> Cat:
    cat = crud.get_cat(db, cat_id)
    if cat is None:
        raise not_found("Cat", cat_id)
    return cat


def get_dish_or_404(db: Session, dish_id: int) -> Dish:
    dish = crud.get_dish(db, dish_id)
    if dish is None:
        raise not_found("Dish", dish_id)
    return dish


def get_ingredient_or_404(db: Session, ingredient_id: int) -> Ingredient:
    ingredient = crud.get_ingredient(db, ingredient_id)
    if ingredient is None:
        raise not_found("Ingredient", ingredient_id)
    return ingredient


def get_order_or_404(db: Session, order_id: int) -> Order:
    order = crud.get_order(db, order_id)
    if order is None:
        raise not_found("Order", order_id)
    return order


def require_changes(data: dict) -> dict:
    """PATCH with an empty body {} changes nothing and is treated as a client error."""
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Request body must contain at least one field to update")
    return data


def resolve_ingredients(db: Session, ids: list[int]) -> list[Ingredient]:
    ids = list(dict.fromkeys(ids))  # drop duplicates, keep order
    found = crud.get_ingredients_by_ids(db, ids)
    missing = sorted(set(ids) - {i.id for i in found})
    if missing:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Ingredient(s) not found: {missing}")
    return found


def check_can_eat(cat: Cat, dish: Dish) -> None:
    if not dish.is_available:
        raise conflict(f"Dish '{dish.name}' is not available right now")
    allergens = sorted({i.name for i in dish.ingredients} & {i.name for i in cat.allergies})
    if allergens:
        raise conflict(f"{cat.name} is allergic to {', '.join(allergens)} in '{dish.name}'")
