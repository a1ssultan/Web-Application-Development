from decimal import Decimal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app import crud
from app.database import get_db
from app.models import Cat
from app.routers.common import conflict, get_cat_or_404, get_ingredient_or_404, resolve_ingredients
from app.schemas import (
    CatCreate, CatResponse, Category, DishResponse, IngredientResponse, OrderResponse, OrderStatus,
)

router = APIRouter(prefix="/cats", tags=["Cats"])


def save_cat(db: Session, cat: Cat, data: CatCreate) -> Cat:
    fields = data.model_dump(exclude={"allergy_ids"})
    crud.apply_fields(cat, fields)
    cat.allergies = resolve_ingredients(db, data.allergy_ids)
    crud.save(db, cat)
    return crud.get_cat(db, cat.id)


@router.get("", response_model=list[CatResponse])
def list_cats(
    allergic_to: int | None = Query(None, gt=0, description="Only cats allergic to this ingredient id"),
    db: Session = Depends(get_db),
):
    if allergic_to is not None:
        get_ingredient_or_404(db, allergic_to)
    return crud.list_cats(db, allergic_to=allergic_to)


@router.post("", response_model=CatResponse, status_code=status.HTTP_201_CREATED)
def create_cat(data: CatCreate, db: Session = Depends(get_db)):
    return save_cat(db, Cat(), data)


@router.get("/{cat_id}", response_model=CatResponse)
def get_cat(cat_id: int, db: Session = Depends(get_db)):
    return get_cat_or_404(db, cat_id)


@router.put("/{cat_id}", response_model=CatResponse)
def update_cat(cat_id: int, data: CatCreate, db: Session = Depends(get_db)):
    return save_cat(db, get_cat_or_404(db, cat_id), data)


@router.delete("/{cat_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cat(cat_id: int, db: Session = Depends(get_db)):
    cat = get_cat_or_404(db, cat_id)
    if cat.orders:
        raise conflict(f"Cat {cat_id} has orders and cannot be deleted")
    crud.delete(db, cat)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Related data ----------

@router.get("/{cat_id}/orders", response_model=list[OrderResponse])
def get_cat_orders(
    cat_id: int,
    order_status: OrderStatus | None = Query(None, alias="status"),
    db: Session = Depends(get_db),
):
    get_cat_or_404(db, cat_id)
    return crud.list_orders(db, cat_id=cat_id, status=order_status)


@router.get("/{cat_id}/allergies", response_model=list[IngredientResponse])
def get_cat_allergies(cat_id: int, db: Session = Depends(get_db)):
    return get_cat_or_404(db, cat_id).allergies


@router.get("/{cat_id}/safe-dishes", response_model=list[DishResponse])
def get_safe_dishes(
    cat_id: int,
    category: Category | None = None,
    max_price: Decimal | None = Query(None, gt=0),
    db: Session = Depends(get_db),
):
    """Available dishes without any ingredient this cat is allergic to."""
    cat = get_cat_or_404(db, cat_id)
    return crud.list_dishes(
        db,
        category=category,
        max_price=max_price,
        exclude_ingredient_ids=[i.id for i in cat.allergies],
        only_available=True,
    )
