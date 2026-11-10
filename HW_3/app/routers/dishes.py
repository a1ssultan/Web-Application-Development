from decimal import Decimal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app import crud
from app.database import get_db
from app.models import Dish
from app.routers.common import (
    conflict, get_dish_or_404, get_ingredient_or_404, require_changes, resolve_ingredients,
)
from app.schemas import (
    Category, DishCreate, DishResponse, DishUpdate, IngredientResponse, OrderResponse, OrderStatus,
)

router = APIRouter(prefix="/dishes", tags=["Dishes"])


def save_dish(db: Session, dish: Dish, data: dict) -> Dish:
    if "name" in data:
        other = crud.get_dish_by_name(db, data["name"])
        if other is not None and other.id != dish.id:
            raise conflict(f"Dish '{data['name']}' already exists")
    if "ingredient_ids" in data:
        dish.ingredients = resolve_ingredients(db, data.pop("ingredient_ids"))
    crud.apply_fields(dish, data)
    crud.save(db, dish)
    return crud.get_dish(db, dish.id)


@router.get("", response_model=list[DishResponse])
def list_dishes(
    category: Category | None = None,
    max_price: Decimal | None = Query(None, gt=0),
    ingredient_id: int | None = Query(None, gt=0, description="Only dishes that contain this ingredient"),
    without_ingredient_id: int | None = Query(None, gt=0, description="Only dishes without this ingredient"),
    db: Session = Depends(get_db),
):
    for ingredient in (ingredient_id, without_ingredient_id):
        if ingredient is not None:
            get_ingredient_or_404(db, ingredient)
    return crud.list_dishes(
        db,
        category=category,
        max_price=max_price,
        ingredient_id=ingredient_id,
        exclude_ingredient_ids=[without_ingredient_id] if without_ingredient_id else None,
    )


@router.post("", response_model=DishResponse, status_code=status.HTTP_201_CREATED)
def create_dish(data: DishCreate, db: Session = Depends(get_db)):
    return save_dish(db, Dish(), data.model_dump())


@router.get("/{dish_id}", response_model=DishResponse)
def get_dish(dish_id: int, db: Session = Depends(get_db)):
    return get_dish_or_404(db, dish_id)


@router.patch("/{dish_id}", response_model=DishResponse)
def update_dish(dish_id: int, data: DishUpdate, db: Session = Depends(get_db)):
    dish = get_dish_or_404(db, dish_id)
    return save_dish(db, dish, require_changes(data.model_dump(exclude_unset=True)))


@router.delete("/{dish_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_dish(dish_id: int, db: Session = Depends(get_db)):
    dish = get_dish_or_404(db, dish_id)
    if dish.order_items:
        raise conflict(f"Dish {dish_id} was already ordered, set is_available=false instead")
    crud.delete(db, dish)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Related data ----------

@router.get("/{dish_id}/ingredients", response_model=list[IngredientResponse])
def get_dish_ingredients(dish_id: int, db: Session = Depends(get_db)):
    return get_dish_or_404(db, dish_id).ingredients


@router.get("/{dish_id}/orders", response_model=list[OrderResponse])
def get_dish_orders(
    dish_id: int,
    order_status: OrderStatus | None = Query(None, alias="status"),
    db: Session = Depends(get_db),
):
    """Orders that contain this dish."""
    get_dish_or_404(db, dish_id)
    return crud.list_orders(db, dish_id=dish_id, status=order_status)
