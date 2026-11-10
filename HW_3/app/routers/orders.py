from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app import crud
from app.database import get_db
from app.models import Order, OrderItem
from app.routers.common import check_can_eat, conflict, get_cat_or_404, get_dish_or_404, get_order_or_404
from app.schemas import CatResponse, OrderCreate, OrderItemResponse, OrderResponse, OrderStatus, OrderStatusUpdate

router = APIRouter(prefix="/orders", tags=["Orders"])

# which status can go to which
NEXT_STATUS = {
    "pending": ["cooking", "cancelled"],
    "cooking": ["delivering", "cancelled"],
    "delivering": ["delivered"],
    "delivered": [],
    "cancelled": [],
}


@router.get("", response_model=list[OrderResponse])
def list_orders(
    order_status: OrderStatus | None = Query(None, alias="status"),
    cat_id: int | None = Query(None, gt=0, description="Only orders of this cat"),
    dish_id: int | None = Query(None, gt=0, description="Only orders that contain this dish"),
    db: Session = Depends(get_db),
):
    if cat_id is not None:
        get_cat_or_404(db, cat_id)
    if dish_id is not None:
        get_dish_or_404(db, dish_id)
    return crud.list_orders(db, cat_id=cat_id, status=order_status, dish_id=dish_id)


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_order(data: OrderCreate, db: Session = Depends(get_db)):
    cat = get_cat_or_404(db, data.cat_id)
    dish_ids = [item.dish_id for item in data.items]
    dishes = {d.id: d for d in crud.get_dishes_by_ids(db, dish_ids)}
    missing = [i for i in dish_ids if i not in dishes]
    if missing:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Dishes not found: {missing}")

    order = Order(cat=cat, status="pending", delivery_address=data.delivery_address or cat.address,
                  comment=data.comment)
    for item in data.items:
        dish = dishes[item.dish_id]
        check_can_eat(cat, dish)
        order.items.append(OrderItem(dish=dish, quantity=item.quantity, unit_price=dish.price))

    crud.save(db, order)
    return crud.get_order(db, order.id)


@router.get("/{order_id}", response_model=OrderResponse)
def get_order(order_id: int, db: Session = Depends(get_db)):
    return get_order_or_404(db, order_id)


@router.get("/{order_id}/items", response_model=list[OrderItemResponse])
def get_order_items(order_id: int, db: Session = Depends(get_db)):
    return get_order_or_404(db, order_id).items


@router.get("/{order_id}/cat", response_model=CatResponse)
def get_order_cat(order_id: int, db: Session = Depends(get_db)):
    order = get_order_or_404(db, order_id)
    return crud.get_cat(db, order.cat_id)


@router.patch("/{order_id}/status", response_model=OrderResponse)
def change_status(order_id: int, data: OrderStatusUpdate, db: Session = Depends(get_db)):
    order = get_order_or_404(db, order_id)
    if data.status not in NEXT_STATUS[order.status]:
        raise conflict(f"Cannot change status from '{order.status}' to '{data.status}'")
    order.status = data.status
    crud.save(db, order)
    return crud.get_order(db, order.id)


@router.delete("/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_order(order_id: int, db: Session = Depends(get_db)):
    order = get_order_or_404(db, order_id)
    if order.status in ("cooking", "delivering"):
        raise conflict(f"Order {order_id} is {order.status} and cannot be deleted")
    crud.delete(db, order)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
