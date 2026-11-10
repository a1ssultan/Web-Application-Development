"""Demo data inserted on the first start, when the cats table is empty.

Each object is flushed right after it is created, so IDs follow the order written here
(Tuna = ingredient 1, Tuna Margherita = dish 1, Barsik = cat 1, ...).
"""

from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Cat, Dish, Ingredient, Order, OrderItem


def seed(db: Session) -> None:
    if db.scalar(select(Cat.id).limit(1)) is not None:
        return

    def add(obj):
        db.add(obj)
        db.flush()
        return obj

    ing = {name: add(Ingredient(name=name)) for name in [
        "Tuna", "Salmon", "Chicken", "Shrimp", "Mozzarella", "Cream", "Catnip", "Quail egg", "Pumpkin",
    ]}

    def dish(name, category, price, ingredients, description=None, available=True):
        return add(Dish(name=name, category=category, price=Decimal(price), description=description,
                        is_available=available, ingredients=[ing[i] for i in ingredients]))

    menu = {
        "tuna": dish("Tuna Margherita", "pizza", "2500", ["Tuna", "Mozzarella"], "The classic. Extra tuna, no tomatoes."),
        "salmon": dish("Salmon Supreme", "pizza", "3200", ["Salmon", "Cream", "Quail egg"], "For cats with taste."),
        "catnip": dish("Catnip Carnival", "pizza", "2900", ["Chicken", "Catnip", "Mozzarella"], "Guaranteed zoomies."),
        "chicken": dish("Chicken Purrperoni", "pizza", "2700", ["Chicken", "Mozzarella"]),
        "shrimp": dish("Shrimp Crunchies", "snack", "1200", ["Shrimp"], "Crispy dried shrimp."),
        "cream": dish("Cream Saucer", "drink", "800", ["Cream"], "Served in a flat saucer, of course."),
        "water": dish("Fresh Tap Water", "drink", "100", [], "Running, just how cats like it."),
        "mousse": dish("Pumpkin Mousse", "dessert", "1500", ["Pumpkin", "Cream"]),
        "cake": dish("Mouse-shaped Cake", "dessert", "1900", ["Chicken", "Quail egg"], "Seasonal.", available=False),
    }

    barsik = add(Cat(name="Barsik", breed="Siberian", age_years=4, address="Abay Ave 10, apt 5, under the sofa",
                     allergies=[ing["Shrimp"]]))
    murka = add(Cat(name="Murka", breed="British Shorthair", age_years=7, address="Dostyk St 22, windowsill",
                    allergies=[ing["Cream"], ing["Mozzarella"]]))
    snezhok = add(Cat(name="Snezhok", breed="Persian", age_years=2, address="Satpayev St 3, cardboard box"))
    kuzya = add(Cat(name="Kuzya", breed="Maine Coon", age_years=5, address="Tole Bi St 48, top of the fridge",
                    allergies=[ing["Catnip"]]))

    def order(cat, status, lines, comment=None):
        o = add(Order(cat=cat, status=status, delivery_address=cat.address, comment=comment))
        for key, quantity in lines:
            add(OrderItem(order=o, dish=menu[key], quantity=quantity, unit_price=menu[key].price))

    # Seed orders respect the allergy rules too
    order(barsik, "delivered", [("tuna", 1), ("cream", 2)], "Ring twice, I am napping")
    order(barsik, "cooking", [("catnip", 1)])
    order(murka, "pending", [("shrimp", 1), ("water", 3)], "Only cold water")
    order(snezhok, "delivering", [("salmon", 1), ("shrimp", 2), ("mousse", 1)])
    order(kuzya, "cancelled", [("chicken", 2)], "Changed my mind, the human feeds me anyway")
    db.commit()
