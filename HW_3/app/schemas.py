from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, PositiveInt, StringConstraints, field_validator


def _text(max_length: int, min_length: int = 1):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)]


# Reusable field types
CatName = _text(50)
Breed = _text(50)
Address = _text(200)
IngredientName = _text(50)
DishName = _text(100)
LongText = _text(2000, min_length=0)
Age = Annotated[int, Field(ge=0, le=30)]
Price = Annotated[Decimal, Field(gt=0, le=100000, max_digits=8, decimal_places=2)]
Quantity = Annotated[int, Field(ge=1, le=20)]
IdList = Annotated[list[PositiveInt], Field(max_length=20)]
Category = Literal["pizza", "snack", "drink", "dessert"]
OrderStatus = Literal["pending", "cooking", "delivering", "delivered", "cancelled"]
# Money is returned as a string with exactly 2 decimals, e.g. "2500.00"
Money = Annotated[Decimal, PlainSerializer(lambda v: f"{v:.2f}", return_type=str)]


class InputModel(BaseModel):
    """Request bodies: unknown fields (e.g. "id", "status") are rejected with 422."""

    model_config = ConfigDict(extra="forbid")


class OutputModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


def _reject_null(value, info):
    """PATCH fields are optional, but a required column cannot be set to null."""
    if value is None:
        raise ValueError(f"{info.field_name} cannot be null")
    return value


# ---------- Ingredients ----------

class IngredientCreate(InputModel):
    name: IngredientName


class IngredientResponse(OutputModel):
    id: int
    name: str


# ---------- Cats ----------

class CatCreate(InputModel):
    name: CatName
    address: Address
    breed: Breed | None = None
    age_years: Age | None = None
    allergy_ids: IdList = []


class CatShort(OutputModel):
    id: int
    name: str


class CatResponse(CatShort):
    breed: str | None
    age_years: int | None
    address: str
    allergies: list[IngredientResponse]
    orders_count: int


# ---------- Dishes ----------

class DishCreate(InputModel):
    name: DishName
    category: Category
    price: Price
    description: LongText | None = None
    is_available: bool = True
    ingredient_ids: IdList = []


class DishUpdate(InputModel):
    name: DishName | None = None
    category: Category | None = None
    price: Price | None = None
    description: LongText | None = None
    is_available: bool | None = None
    ingredient_ids: IdList | None = None

    _required_not_null = field_validator("name", "category", "price", "is_available", "ingredient_ids")(_reject_null)


class DishShort(OutputModel):
    id: int
    name: str


class DishResponse(DishShort):
    category: str
    description: str | None
    price: Money
    is_available: bool
    ingredients: list[IngredientResponse]


# ---------- Orders ----------

class OrderItemCreate(InputModel):
    dish_id: PositiveInt
    quantity: Quantity = 1


class OrderCreate(InputModel):
    cat_id: PositiveInt
    items: Annotated[list[OrderItemCreate], Field(min_length=1, max_length=20)]
    delivery_address: Address | None = None  # defaults to the cat's address
    comment: LongText | None = None

    @field_validator("items")
    @classmethod
    def unique_dishes(cls, items: list[OrderItemCreate]) -> list[OrderItemCreate]:
        dish_ids = [item.dish_id for item in items]
        if len(dish_ids) != len(set(dish_ids)):
            raise ValueError("each dish can be added only once, use quantity")
        return items


class OrderStatusUpdate(InputModel):
    status: OrderStatus


class OrderItemResponse(OutputModel):
    id: int
    dish: DishShort
    quantity: int
    unit_price: Money
    subtotal: Money


class OrderResponse(OutputModel):
    id: int
    cat: CatShort
    status: str
    delivery_address: str
    comment: str | None
    created_at: datetime
    items: list[OrderItemResponse]
    total_price: Money
