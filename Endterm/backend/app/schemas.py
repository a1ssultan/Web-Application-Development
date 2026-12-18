from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from app.config import MAX_RENTAL_HOURS

Role = Literal["CUSTOMER", "ADMIN"]
LockerSize = Literal["SMALL", "MEDIUM", "LARGE"]
RentalStatus = Literal["ACTIVE", "COMPLETED", "EXPIRED", "CANCELLED"]
SortOrder = Literal["asc", "desc"]

T = TypeVar("T")


# ---------- Reusable field types ----------


def reject_null_character(value: str) -> str:
    if "\x00" in value:  # PostgreSQL cannot store it
        raise ValueError("Null characters are not allowed")
    return value


def as_utc(value: datetime) -> datetime:
    """Treat timestamps without a timezone as UTC."""
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


Text = Annotated[str, StringConstraints(strip_whitespace=True), AfterValidator(reject_null_character)]
Email = Annotated[EmailStr, Field(max_length=255), AfterValidator(str.lower)]
Password = Annotated[str, Field(min_length=8, max_length=128)]
Id = Annotated[int, Field(gt=0, le=2_147_483_647)]  # range of a PostgreSQL integer
Price = Annotated[Decimal, Field(gt=0, le=1_000_000, max_digits=10, decimal_places=2)]
UtcDatetime = Annotated[datetime, AfterValidator(as_utc)]


class RequestBody(BaseModel):
    """Unknown fields are rejected, so nobody can send e.g. "role": "ADMIN"."""

    model_config = ConfigDict(extra="forbid")


class ResponseBody(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ErrorResponse(BaseModel):
    detail: str


# ---------- Pagination ----------


class PageQuery(BaseModel):
    page: int = Field(1, ge=1, le=1_000_000)
    page_size: int = Field(12, ge=1, le=100)


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    total_pages: int


# ---------- Users ----------


class SignupRequest(RequestBody):
    email: Email = Field(examples=["user@example.com"])
    password: Password
    full_name: Text = Field(min_length=1, max_length=100, examples=["Aigerim S."])


class LoginRequest(RequestBody):
    email: Email = Field(examples=["user@example.com"])
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdate(RequestBody):
    """All fields are optional. Changing email or password requires current_password."""

    full_name: Text | None = Field(None, min_length=1, max_length=100)
    email: Email | None = None
    new_password: Password | None = None
    current_password: str | None = Field(None, max_length=128)


class UserResponse(ResponseBody):
    id: int
    email: str
    full_name: str
    role: Role
    created_at: datetime
    updated_at: datetime


# ---------- Locations ----------


class LocationCreate(RequestBody):
    name: Text = Field(min_length=1, max_length=120, examples=["Central Station"])
    address: Text = Field(min_length=1, max_length=200, examples=["1 Station Square"])
    city: Text = Field(min_length=1, max_length=80, examples=["Almaty"])
    description: Text = Field("", max_length=1000)


class LocationUpdate(LocationCreate):
    pass


class LocationSummary(ResponseBody):
    id: int
    name: str
    address: str
    city: str


class LocationResponse(LocationSummary):
    description: str
    created_at: datetime
    updated_at: datetime
    total_lockers: int
    available_lockers: int
    min_hourly_rate: Decimal | None


class LocationQuery(PageQuery):
    search: Text | None = Field(None, max_length=100)
    city: Text | None = Field(None, max_length=80)
    sort_by: Literal["name", "city", "created_at", "available_lockers"] = "name"
    order: SortOrder = "asc"


# ---------- Lockers ----------


class LockerCreate(RequestBody):
    location_id: Id = Field(examples=[1])
    number: Text = Field(min_length=1, max_length=20, examples=["A-101"])
    size: LockerSize = Field(examples=["MEDIUM"])
    hourly_rate: Price = Field(examples=["500.00"])
    is_active: bool = True


class LockerUpdate(LockerCreate):
    pass


class LockerResponse(ResponseBody):
    id: int
    number: str
    size: LockerSize
    hourly_rate: Decimal
    is_active: bool
    is_available: bool
    created_at: datetime
    updated_at: datetime
    location: LocationSummary


class AvailableLockerQuery(PageQuery):
    search: Text | None = Field(None, max_length=100)
    size: LockerSize | None = None
    location_id: Id | None = None
    city: Text | None = Field(None, max_length=80)
    min_price: Decimal | None = Field(None, ge=0, le=1_000_000)
    max_price: Decimal | None = Field(None, ge=0, le=1_000_000)
    sort_by: Literal["hourly_rate", "number", "created_at"] = "number"
    order: SortOrder = "asc"


class LockerQuery(AvailableLockerQuery):
    available: bool | None = None


# ---------- Rentals ----------

DurationHours = Annotated[int, Field(gt=0, le=MAX_RENTAL_HOURS, examples=[3])]


class RentalCreate(RequestBody):
    """The customer comes from the session and the price from the database, never from the client."""

    locker_id: Id = Field(examples=[1])
    duration_hours: DurationHours
    note: Text = Field("", max_length=200, examples=["Blue suitcase"])


class RentalUpdate(RequestBody):
    """duration_hours is the new total duration, counted from the original start time."""

    duration_hours: DurationHours
    note: Text = Field("", max_length=200)


class RentalCustomer(ResponseBody):
    id: int
    full_name: str
    email: str


class RentalLocker(ResponseBody):
    id: int
    number: str
    size: LockerSize
    location: LocationSummary


class RentalResponse(ResponseBody):
    id: int
    status: RentalStatus
    start_time: datetime
    end_time: datetime
    ended_at: datetime | None
    cancellable_until: datetime
    duration_hours: int
    hourly_rate: Decimal
    total_price: Decimal
    note: str
    locker: RentalLocker
    customer: RentalCustomer


class RentalQuery(PageQuery):
    search: Text | None = Field(None, max_length=100)
    status: list[RentalStatus] = Field([], description="Repeat the parameter to match several statuses")
    date_from: UtcDatetime | None = Field(None, description="Rentals started at or after this moment")
    date_to: UtcDatetime | None = Field(None, description="Rentals started at or before this moment")
    sort_by: Literal["start_time", "end_time", "total_price"] = "start_time"
    order: SortOrder = "desc"


# ---------- Admin dashboard ----------


class LocationOccupancy(BaseModel):
    id: int
    name: str
    city: str
    total_lockers: int
    occupied_lockers: int


class StatsResponse(BaseModel):
    total_lockers: int
    available_lockers: int
    occupied_lockers: int
    inactive_lockers: int
    total_locations: int
    total_customers: int
    active_rentals: int
    rentals_last_7_days: int
    total_revenue: Decimal
    busiest_locations: list[LocationOccupancy]
