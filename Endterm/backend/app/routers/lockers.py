from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app import crud
from app.dependencies import AdminUser, DbSession, PathId
from app.models import Locker
from app.routers.common import errors, to_page
from app.routers.locations import get_location_or_404
from app.schemas import (
    AvailableLockerQuery,
    LockerCreate,
    LockerQuery,
    LockerResponse,
    LockerUpdate,
    Page,
)

router = APIRouter(prefix="/lockers", tags=["Lockers"])


def found_or_404(locker: Locker | None, locker_id: int) -> Locker:
    if locker is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Locker {locker_id} not found")
    return locker


def check_number_is_free(db: DbSession, data: LockerCreate, locker_id: int | None = None) -> None:
    existing = crud.find_locker(db, data.location_id, data.number)
    if existing and existing.id != locker_id:
        raise HTTPException(
            status.HTTP_409_CONFLICT, f"Locker number '{data.number}' already exists at this location"
        )


def check_price_range(params: AvailableLockerQuery) -> None:
    if params.min_price is not None and params.max_price is not None and params.min_price > params.max_price:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "min_price cannot be greater than max_price")


@router.get("", response_model=Page[LockerResponse], responses=errors(400), summary="List lockers")
def list_lockers(params: Annotated[LockerQuery, Query()], db: DbSession):
    check_price_range(params)
    items, total = crud.list_lockers(db, params, params.available)
    return to_page(items, total, params)


# Declared before "/{locker_id}" so "available" is not treated as an ID
@router.get(
    "/available",
    response_model=Page[LockerResponse],
    responses=errors(400),
    summary="List lockers that can be rented now",
)
def list_available_lockers(params: Annotated[AvailableLockerQuery, Query()], db: DbSession):
    check_price_range(params)
    items, total = crud.list_lockers(db, params, available=True)
    return to_page(items, total, params)


@router.get("/{locker_id}", response_model=LockerResponse, responses=errors(404), summary="Get a locker")
def get_locker(locker_id: PathId, db: DbSession):
    locker = found_or_404(crud.get_locker(db, locker_id), locker_id)
    return crud.get_locker_response(db, locker)


@router.post(
    "",
    response_model=LockerResponse,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401, 403, 404, 409),
    summary="Create a locker (admin)",
)
def create_locker(data: LockerCreate, admin: AdminUser, db: DbSession):
    get_location_or_404(db, data.location_id)
    check_number_is_free(db, data)
    locker = crud.create_locker(db, data)
    return crud.get_locker_response(db, locker)


@router.put(
    "/{locker_id}",
    response_model=LockerResponse,
    responses=errors(401, 403, 404, 409),
    summary="Update a locker (admin)",
)
def update_locker(locker_id: PathId, data: LockerUpdate, admin: AdminUser, db: DbSession):
    # The row lock prevents a new rental from starting in the middle of this update
    locker = found_or_404(crud.lock_locker(db, locker_id), locker_id)
    get_location_or_404(db, data.location_id)
    check_number_is_free(db, data, locker_id)

    moved = (data.location_id, data.number, data.size) != (locker.location_id, locker.number, locker.size)
    if moved and crud.is_locker_occupied(db, locker_id):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Locker is occupied: its number, size and location cannot change until the rental ends",
        )
    locker = crud.update_locker(db, locker, data)
    return crud.get_locker_response(db, locker)


@router.delete(
    "/{locker_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=errors(401, 403, 404, 409),
    summary="Delete a locker without rentals (admin)",
)
def delete_locker(locker_id: PathId, admin: AdminUser, db: DbSession):
    locker = found_or_404(crud.lock_locker(db, locker_id), locker_id)
    if crud.locker_has_rentals(db, locker_id):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Locker has rental history and cannot be deleted. Deactivate it instead",
        )
    crud.delete_locker(db, locker)
