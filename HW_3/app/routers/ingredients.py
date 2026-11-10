from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app import crud
from app.database import get_db
from app.models import Ingredient
from app.routers.common import conflict, get_ingredient_or_404
from app.schemas import CatResponse, DishResponse, IngredientCreate, IngredientResponse

router = APIRouter(prefix="/ingredients", tags=["Ingredients"])


@router.get("", response_model=list[IngredientResponse])
def list_ingredients(db: Session = Depends(get_db)):
    return crud.list_ingredients(db)


@router.post("", response_model=IngredientResponse, status_code=status.HTTP_201_CREATED)
def create_ingredient(data: IngredientCreate, db: Session = Depends(get_db)):
    if crud.get_ingredient_by_name(db, data.name):
        raise conflict(f"Ingredient '{data.name}' already exists")
    return crud.save(db, Ingredient(name=data.name))


@router.delete("/{ingredient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_ingredient(ingredient_id: int, db: Session = Depends(get_db)):
    ingredient = get_ingredient_or_404(db, ingredient_id)
    if ingredient.dishes:
        raise conflict(f"Ingredient '{ingredient.name}' is used in dishes")
    crud.delete(db, ingredient)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Related data ----------

@router.get("/{ingredient_id}/dishes", response_model=list[DishResponse])
def get_ingredient_dishes(ingredient_id: int, db: Session = Depends(get_db)):
    """Dishes that contain this ingredient."""
    get_ingredient_or_404(db, ingredient_id)
    return crud.list_dishes(db, ingredient_id=ingredient_id)


@router.get("/{ingredient_id}/allergic-cats", response_model=list[CatResponse])
def get_allergic_cats(ingredient_id: int, db: Session = Depends(get_db)):
    """Cats that are allergic to this ingredient."""
    get_ingredient_or_404(db, ingredient_id)
    return crud.list_cats(db, allergic_to=ingredient_id)
