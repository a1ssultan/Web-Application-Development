from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Numeric, String, Table, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

# Many-to-many: what a dish is made of
dish_ingredients = Table(
    "dish_ingredients",
    Base.metadata,
    Column("dish_id", ForeignKey("dishes.id", ondelete="CASCADE"), primary_key=True),
    Column("ingredient_id", ForeignKey("ingredients.id", ondelete="CASCADE"), primary_key=True),
)

# Many-to-many: which ingredients a cat is allergic to
cat_allergies = Table(
    "cat_allergies",
    Base.metadata,
    Column("cat_id", ForeignKey("cats.id", ondelete="CASCADE"), primary_key=True),
    Column("ingredient_id", ForeignKey("ingredients.id", ondelete="CASCADE"), primary_key=True),
)

ORDER_STATUSES = ("pending", "cooking", "delivering", "delivered", "cancelled")


class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)

    dishes: Mapped[list["Dish"]] = relationship(
        secondary=dish_ingredients, back_populates="ingredients", order_by="Dish.id"
    )


class Cat(Base):
    __tablename__ = "cats"
    __table_args__ = (CheckConstraint("age_years IS NULL OR age_years BETWEEN 0 AND 30", name="ck_cats_age"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50))
    breed: Mapped[str | None] = mapped_column(String(50))
    age_years: Mapped[int | None]
    address: Mapped[str] = mapped_column(String(200))

    allergies: Mapped[list[Ingredient]] = relationship(secondary=cat_allergies, order_by="Ingredient.name")
    # One-to-many: one cat places many orders. RESTRICT: a cat with orders cannot be deleted
    orders: Mapped[list["Order"]] = relationship(back_populates="cat", order_by="Order.id")

    @property
    def orders_count(self) -> int:
        return len(self.orders)


class Dish(Base):
    __tablename__ = "dishes"
    __table_args__ = (CheckConstraint("price > 0", name="ck_dishes_price_positive"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    category: Mapped[str] = mapped_column(String(20))  # pizza | snack | drink | dessert
    description: Mapped[str | None] = mapped_column(Text)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    is_available: Mapped[bool] = mapped_column(default=True)

    ingredients: Mapped[list[Ingredient]] = relationship(
        secondary=dish_ingredients, back_populates="dishes", order_by="Ingredient.name"
    )
    # One-to-many: a dish appears in many order lines
    order_items: Mapped[list["OrderItem"]] = relationship(back_populates="dish")


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    cat_id: Mapped[int] = mapped_column(ForeignKey("cats.id", ondelete="RESTRICT"), index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    delivery_address: Mapped[str] = mapped_column(String(200))
    comment: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    cat: Mapped[Cat] = relationship(back_populates="orders")
    # One-to-many: order lines are deleted together with the order
    items: Mapped[list["OrderItem"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", passive_deletes=True, order_by="OrderItem.id"
    )

    @property
    def total_price(self) -> Decimal:
        return sum((item.subtotal for item in self.items), Decimal("0"))


class OrderItem(Base):
    __tablename__ = "order_items"
    __table_args__ = (CheckConstraint("quantity BETWEEN 1 AND 20", name="ck_order_items_quantity"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    dish_id: Mapped[int] = mapped_column(ForeignKey("dishes.id", ondelete="RESTRICT"), index=True)
    quantity: Mapped[int]
    # Price is copied at order time, so later menu price changes do not alter old orders
    unit_price: Mapped[Decimal] = mapped_column(Numeric(10, 2))

    order: Mapped[Order] = relationship(back_populates="items")
    dish: Mapped[Dish] = relationship(back_populates="order_items")

    @property
    def subtotal(self) -> Decimal:
        return self.unit_price * self.quantity
