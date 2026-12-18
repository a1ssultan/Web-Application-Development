from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app import crud
from app.dependencies import AdminUser, DbSession, PathId
from app.models import Location
from app.routers.common import errors, to_page
from app.schemas import LocationCreate, LocationQuery, LocationResponse, LocationUpdate, Page

router = APIRouter(prefix="/locations", tags=["Locations"])


def get_location_or_404(db: DbSession, location_id: int) -> Location:
    location = crud.get_location(db, location_id)
    if location is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Location {location_id} not found")
    return location


def check_name_is_free(db: DbSession, data: LocationCreate, location_id: int | None = None) -> None:
    existing = crud.find_location(db, data.name, data.city)
    if existing and existing.id != location_id:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Location '{data.name}' already exists in {data.city}")


@router.get("", response_model=Page[LocationResponse], summary="List locations")
def list_locations(params: Annotated[LocationQuery, Query()], db: DbSession):
    items, total = crud.list_locations(db, params)
    return to_page(items, total, params)


# Declared before "/{location_id}" so "cities" is not treated as an ID
@router.get("/cities", response_model=list[str], summary="List cities that have locations")
def list_cities(db: DbSession):
    return crud.list_cities(db)


@router.get(
    "/{location_id}", response_model=LocationResponse, responses=errors(404), summary="Get a location"
)
def get_location(location_id: PathId, db: DbSession):
    get_location_or_404(db, location_id)
    return crud.get_location_response(db, location_id)


@router.post(
    "",
    response_model=LocationResponse,
    status_code=status.HTTP_201_CREATED,
    responses=errors(401, 403, 409),
    summary="Create a location (admin)",
)
def create_location(data: LocationCreate, admin: AdminUser, db: DbSession):
    check_name_is_free(db, data)
    location = crud.create_location(db, data)
    return crud.get_location_response(db, location.id)


@router.put(
    "/{location_id}",
    response_model=LocationResponse,
    responses=errors(401, 403, 404, 409),
    summary="Update a location (admin)",
)
def update_location(location_id: PathId, data: LocationUpdate, admin: AdminUser, db: DbSession):
    location = get_location_or_404(db, location_id)
    check_name_is_free(db, data, location_id)
    crud.update_location(db, location, data)
    return crud.get_location_response(db, location_id)


@router.delete(
    "/{location_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=errors(401, 403, 404, 409),
    summary="Delete an empty location (admin)",
)
def delete_location(location_id: PathId, admin: AdminUser, db: DbSession):
    location = get_location_or_404(db, location_id)
    if crud.location_has_lockers(db, location_id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Location has lockers and cannot be deleted")
    crud.delete_location(db, location)
