from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app import crud
from app.database import get_db
from app.models import Cat
from app.routers.common import conflict, get_cat_or_404, resolve_ingredients
from app.schemas import CatCreate, CatResponse, OrderResponse

router = APIRouter(prefix="/cats", tags=["Cats"])


def save_cat(db: Session, cat: Cat, data: CatCreate) -> Cat:
    fields = data.model_dump(exclude={"allergy_ids"})
    crud.apply_fields(cat, fields)
    cat.allergies = resolve_ingredients(db, data.allergy_ids)
    crud.save(db, cat)
    return crud.get_cat(db, cat.id)


@router.get("", response_model=list[CatResponse])
def list_cats(db: Session = Depends(get_db)):
    return crud.list_cats(db)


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


@router.get("/{cat_id}/orders", response_model=list[OrderResponse])
def get_cat_orders(cat_id: int, db: Session = Depends(get_db)):
    get_cat_or_404(db, cat_id)
    return crud.list_orders(db, cat_id=cat_id)
