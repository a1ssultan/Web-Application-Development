from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app import crud
from app.config import CANCELLATION_WINDOW_MINUTES
from app.dependencies import CurrentUser, CustomerUser, DbSession, PathId
from app.models import Rental, User
from app.routers.common import errors, to_page
from app.schemas import Page, RentalCreate, RentalQuery, RentalResponse, RentalUpdate

router = APIRouter(prefix="/rentals", tags=["Rentals"])


def check_access(rental: Rental | None, rental_id: int, user: User) -> Rental:
    """Object-level permission: a customer can only reach their own rentals."""
    if rental is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Rental {rental_id} not found")
    if user.role != "ADMIN" and rental.user_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This rental belongs to another customer")
    return rental


def lock_active_rental(db: DbSession, rental_id: int, user: User) -> Rental:
    """Load a rental that is going to be changed; only ACTIVE rentals can be changed."""
    crud.expire_overdue_rentals(db)
    rental = check_access(crud.lock_rental(db, rental_id), rental_id, user)
    if rental.status != "ACTIVE":
        raise HTTPException(status.HTTP_409_CONFLICT, f"Rental is already {rental.status}")
    return rental


@router.get(
    "",
    response_model=Page[RentalResponse],
    responses=errors(400, 401),
    summary="List own rentals (customer) or all rentals (admin)",
)
def list_rentals(params: Annotated[RentalQuery, Query()], user: CurrentUser, db: DbSession):
    if params.date_from and params.date_to and params.date_from > params.date_to:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "date_from cannot be later than date_to")
    crud.expire_overdue_rentals(db)
    items, total = crud.list_rentals(db, params, user)
    return to_page(items, total, params)


@router.get(
    "/{rental_id}",
    response_model=RentalResponse,
    responses=errors(401, 403, 404),
    summary="Get a rental (owner or admin)",
)
def get_rental(rental_id: PathId, user: CurrentUser, db: DbSession):
    crud.expire_overdue_rentals(db)
    rental = check_access(crud.get_rental(db, rental_id), rental_id, user)
    return crud.to_rental_response(rental)


@router.post(
    "",
    response_model=RentalResponse,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401, 403, 404, 409),
    summary="Rent a locker (customer)",
)
def create_rental(data: RentalCreate, user: CustomerUser, db: DbSession):
    crud.expire_overdue_rentals(db)

    # Row lock on the locker: concurrent requests for the same locker run one after another
    locker = crud.lock_locker(db, data.locker_id)
    if locker is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Locker {data.locker_id} not found")
    if not locker.is_active:
        raise HTTPException(status.HTTP_409_CONFLICT, "Locker is not active")
    if crud.is_locker_occupied(db, locker.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Locker is already occupied")

    return crud.to_rental_response(crud.create_rental(db, locker, user, data))


@router.put(
    "/{rental_id}",
    response_model=RentalResponse,
    responses=errors(401, 403, 404, 409),
    summary="Extend an active rental or change its note (owner or admin)",
)
def update_rental(rental_id: PathId, data: RentalUpdate, user: CurrentUser, db: DbSession):
    rental = lock_active_rental(db, rental_id, user)
    if data.duration_hours < rental.duration_hours:
        raise HTTPException(status.HTTP_409_CONFLICT, "A rental can be extended but not shortened")
    return crud.to_rental_response(crud.update_rental(db, rental, data))


@router.post(
    "/{rental_id}/complete",
    response_model=RentalResponse,
    responses=errors(401, 403, 404, 409),
    summary="Complete an active rental and free the locker (owner or admin)",
)
def complete_rental(rental_id: PathId, user: CurrentUser, db: DbSession):
    rental = lock_active_rental(db, rental_id, user)
    return crud.to_rental_response(crud.finish_rental(db, rental, "COMPLETED"))


@router.delete(
    "/{rental_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=errors(401, 403, 404, 409),
    summary="Cancel an active rental (owner or admin)",
)
def cancel_rental(rental_id: PathId, user: CurrentUser, db: DbSession):
    """The rental is not removed from the database: it stays in the history as CANCELLED.

    Customers can cancel free of charge shortly after booking; administrators at any time.
    """
    rental = lock_active_rental(db, rental_id, user)
    if user.role != "ADMIN" and crud.utc_now() > crud.cancellable_until(rental):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"A rental can be cancelled only within {CANCELLATION_WINDOW_MINUTES} minutes after booking",
        )
    crud.finish_rental(db, rental, "CANCELLED")
