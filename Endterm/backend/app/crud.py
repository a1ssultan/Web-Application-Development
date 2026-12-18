"""Database operations and business logic."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import ColumnElement, Row, Select, and_, delete, func, or_, select, update
from sqlalchemy.orm import Session, joinedload

from app.config import CANCELLATION_WINDOW_MINUTES, SESSION_LIFETIME_HOURS
from app.models import Location, Locker, Rental, User, UserSession
from app.schemas import (
    AvailableLockerQuery,
    LocationCreate,
    LocationQuery,
    LocationResponse,
    LockerCreate,
    LockerResponse,
    PageQuery,
    RentalCreate,
    RentalQuery,
    RentalResponse,
    RentalUpdate,
)
from app.security import generate_token, hash_password, hash_token


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def calculate_price(hourly_rate: Decimal, duration_hours: int) -> Decimal:
    return hourly_rate * duration_hours


# ---------- Query helpers ----------


def paginate(db: Session, query: Select, params: PageQuery) -> tuple[list[Row], int]:
    """Run COUNT(*) and LIMIT/OFFSET in the database. Returns (rows, total)."""
    total = db.scalar(select(func.count()).select_from(query.order_by(None).subquery()))
    offset = (params.page - 1) * params.page_size
    rows = db.execute(query.limit(params.page_size).offset(offset)).all()
    return list(rows), total


def sort(query: Select, column: ColumnElement, order: str, tie_breaker: ColumnElement) -> Select:
    """The ID is a second sort key, so equal values keep a stable order between pages."""
    if order == "desc":
        return query.order_by(column.desc(), tie_breaker.desc())
    return query.order_by(column.asc(), tie_breaker.asc())


# ---------- Expiration and availability ----------


def expire_overdue_rentals(db: Session) -> None:
    """Mark ACTIVE rentals whose end_time has passed as EXPIRED."""
    db.execute(
        update(Rental)
        .where(Rental.status == "ACTIVE", Rental.end_time <= utc_now())
        .values(status="EXPIRED", ended_at=Rental.end_time)
    )
    db.commit()


def has_ongoing_rental() -> ColumnElement[bool]:
    """SQL condition: the locker is occupied right now.

    Checks end_time too, so the answer is correct even before expire_overdue_rentals() runs.
    """
    return (
        select(Rental.id)
        .where(Rental.locker_id == Locker.id, Rental.status == "ACTIVE", Rental.end_time > utc_now())
        .correlate(Locker)
        .exists()
    )


def locker_is_available() -> ColumnElement[bool]:
    return and_(Locker.is_active, ~has_ongoing_rental())


def is_locker_occupied(db: Session, locker_id: int) -> bool:
    return bool(db.scalar(select(has_ongoing_rental()).where(Locker.id == locker_id)))


# ---------- Users and sessions ----------


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == email))


def create_user(db: Session, email: str, password: str, full_name: str, role: str = "CUSTOMER") -> User:
    user = User(email=email, password_hash=hash_password(password), full_name=full_name, role=role)
    db.add(user)
    db.commit()
    return user


def create_session(db: Session, user: User) -> tuple[str, UserSession]:
    """Returns the raw token for the cookie and the stored session."""
    db.execute(delete(UserSession).where(UserSession.expires_at <= utc_now()))  # clean up old sessions
    token = generate_token()
    session = UserSession(
        user_id=user.id,
        token_hash=hash_token(token),
        csrf_token=generate_token(),
        expires_at=utc_now() + timedelta(hours=SESSION_LIFETIME_HOURS),
    )
    db.add(session)
    db.commit()
    return token, session


def get_session(db: Session, token: str) -> UserSession | None:
    return db.scalar(
        select(UserSession)
        .options(joinedload(UserSession.user))
        .where(UserSession.token_hash == hash_token(token), UserSession.expires_at > utc_now())
    )


def delete_session(db: Session, session: UserSession) -> None:
    db.delete(session)
    db.commit()


def update_user(
    db: Session, session: UserSession, full_name: str | None, email: str | None, new_password: str | None
) -> User:
    user = session.user
    if full_name is not None:
        user.full_name = full_name
    if email is not None:
        user.email = email
    if new_password is not None:
        user.password_hash = hash_password(new_password)
        # A new password logs out every other browser
        db.execute(delete(UserSession).where(UserSession.user_id == user.id, UserSession.id != session.id))
    db.commit()
    return user


# ---------- Locations ----------


def locations_query() -> Select:
    """Each location together with statistics about its lockers."""
    total = select(func.count(Locker.id)).where(Locker.location_id == Location.id)
    available = total.where(locker_is_available())
    min_rate = select(func.min(Locker.hourly_rate)).where(Locker.location_id == Location.id, Locker.is_active)
    return select(
        Location,
        total.correlate(Location).scalar_subquery().label("total_lockers"),
        available.correlate(Location).scalar_subquery().label("available_lockers"),
        min_rate.correlate(Location).scalar_subquery().label("min_hourly_rate"),
    )


def to_location_response(row: Row) -> LocationResponse:
    location = row.Location
    return LocationResponse(
        id=location.id,
        name=location.name,
        address=location.address,
        city=location.city,
        description=location.description,
        created_at=location.created_at,
        updated_at=location.updated_at,
        total_lockers=row.total_lockers,
        available_lockers=row.available_lockers,
        min_hourly_rate=row.min_hourly_rate,
    )


def list_locations(db: Session, params: LocationQuery) -> tuple[list[LocationResponse], int]:
    query = locations_query()
    if params.search:
        query = query.where(
            or_(
                Location.name.icontains(params.search, autoescape=True),
                Location.address.icontains(params.search, autoescape=True),
                Location.city.icontains(params.search, autoescape=True),
            )
        )
    if params.city:
        query = query.where(func.lower(Location.city) == params.city.lower())

    sort_columns = {
        "name": Location.name,
        "city": Location.city,
        "created_at": Location.created_at,
        "available_lockers": query.selected_columns.available_lockers,
    }
    query = sort(query, sort_columns[params.sort_by], params.order, Location.id)
    rows, total = paginate(db, query, params)
    return [to_location_response(row) for row in rows], total


def list_cities(db: Session) -> list[str]:
    return list(db.scalars(select(Location.city).distinct().order_by(Location.city)))


def get_location(db: Session, location_id: int) -> Location | None:
    return db.get(Location, location_id)


def get_location_response(db: Session, location_id: int) -> LocationResponse | None:
    row = db.execute(locations_query().where(Location.id == location_id)).one_or_none()
    return to_location_response(row) if row else None


def find_location(db: Session, name: str, city: str) -> Location | None:
    return db.scalar(select(Location).where(Location.name == name, Location.city == city))


def create_location(db: Session, data: LocationCreate) -> Location:
    location = Location(**data.model_dump())
    db.add(location)
    db.commit()
    return location


def update_location(db: Session, location: Location, data: LocationCreate) -> Location:
    for field, value in data.model_dump().items():
        setattr(location, field, value)
    db.commit()
    return location


def location_has_lockers(db: Session, location_id: int) -> bool:
    return db.scalar(select(Locker.id).where(Locker.location_id == location_id).limit(1)) is not None


def delete_location(db: Session, location: Location) -> None:
    db.delete(location)
    db.commit()


# ---------- Lockers ----------


def to_locker_response(locker: Locker, is_available: bool) -> LockerResponse:
    return LockerResponse(
        id=locker.id,
        number=locker.number,
        size=locker.size,
        hourly_rate=locker.hourly_rate,
        is_active=locker.is_active,
        is_available=is_available,
        created_at=locker.created_at,
        updated_at=locker.updated_at,
        location=locker.location,
    )


def list_lockers(
    db: Session, params: AvailableLockerQuery, available: bool | None
) -> tuple[list[LockerResponse], int]:
    query = (
        select(Locker, locker_is_available().label("is_available"))
        .join(Locker.location)
        .options(joinedload(Locker.location))
    )
    if params.search:
        query = query.where(
            or_(
                Locker.number.icontains(params.search, autoescape=True),
                Location.name.icontains(params.search, autoescape=True),
                Location.city.icontains(params.search, autoescape=True),
            )
        )
    if params.size:
        query = query.where(Locker.size == params.size)
    if params.location_id:
        query = query.where(Locker.location_id == params.location_id)
    if params.city:
        query = query.where(func.lower(Location.city) == params.city.lower())
    if params.min_price is not None:
        query = query.where(Locker.hourly_rate >= params.min_price)
    if params.max_price is not None:
        query = query.where(Locker.hourly_rate <= params.max_price)
    if available is not None:
        query = query.where(locker_is_available() if available else ~locker_is_available())

    sort_columns = {
        "hourly_rate": Locker.hourly_rate,
        "number": Locker.number,
        "created_at": Locker.created_at,
    }
    query = sort(query, sort_columns[params.sort_by], params.order, Locker.id)
    rows, total = paginate(db, query, params)
    return [to_locker_response(row.Locker, row.is_available) for row in rows], total


def get_locker(db: Session, locker_id: int) -> Locker | None:
    return db.get(Locker, locker_id)


def get_locker_response(db: Session, locker: Locker) -> LockerResponse:
    available = locker.is_active and not is_locker_occupied(db, locker.id)
    return to_locker_response(locker, available)


def lock_locker(db: Session, locker_id: int) -> Locker | None:
    """SELECT ... FOR UPDATE: lock the locker row until this transaction commits.

    If two requests try to rent the same locker at the same time, the second one
    waits here until the first commits, and then sees the new ACTIVE rental.
    """
    return db.scalar(select(Locker).where(Locker.id == locker_id).with_for_update())


def find_locker(db: Session, location_id: int, number: str) -> Locker | None:
    return db.scalar(select(Locker).where(Locker.location_id == location_id, Locker.number == number))


def create_locker(db: Session, data: LockerCreate) -> Locker:
    locker = Locker(**data.model_dump())
    db.add(locker)
    db.commit()
    return locker


def update_locker(db: Session, locker: Locker, data: LockerCreate) -> Locker:
    for field, value in data.model_dump().items():
        setattr(locker, field, value)
    db.commit()
    return locker


def locker_has_rentals(db: Session, locker_id: int) -> bool:
    return db.scalar(select(Rental.id).where(Rental.locker_id == locker_id).limit(1)) is not None


def delete_locker(db: Session, locker: Locker) -> None:
    db.delete(locker)
    db.commit()


# ---------- Rentals ----------


def cancellable_until(rental: Rental) -> datetime:
    return rental.start_time + timedelta(minutes=CANCELLATION_WINDOW_MINUTES)


def to_rental_response(rental: Rental) -> RentalResponse:
    return RentalResponse(
        id=rental.id,
        status=rental.status,
        start_time=rental.start_time,
        end_time=rental.end_time,
        ended_at=rental.ended_at,
        cancellable_until=cancellable_until(rental),
        duration_hours=rental.duration_hours,
        hourly_rate=rental.hourly_rate,
        total_price=rental.total_price,
        note=rental.note,
        locker=rental.locker,
        customer=rental.user,
    )


def list_rentals(db: Session, params: RentalQuery, user: User) -> tuple[list[RentalResponse], int]:
    """Customers get only their own rentals, administrators get all of them."""
    query = (
        select(Rental)
        .join(Rental.locker)
        .join(Locker.location)
        .join(Rental.user)
        .options(joinedload(Rental.locker).joinedload(Locker.location), joinedload(Rental.user))
    )
    searchable = [Locker.number, Location.name, Location.city]
    if user.role == "ADMIN":
        searchable += [User.full_name, User.email]
    else:
        query = query.where(Rental.user_id == user.id)

    if params.search:
        query = query.where(or_(*(column.icontains(params.search, autoescape=True) for column in searchable)))
    if params.status:
        query = query.where(Rental.status.in_(params.status))
    if params.date_from:
        query = query.where(Rental.start_time >= params.date_from)
    if params.date_to:
        query = query.where(Rental.start_time <= params.date_to)

    sort_columns = {
        "start_time": Rental.start_time,
        "end_time": Rental.end_time,
        "total_price": Rental.total_price,
    }
    query = sort(query, sort_columns[params.sort_by], params.order, Rental.id)
    rows, total = paginate(db, query, params)
    return [to_rental_response(row.Rental) for row in rows], total


def get_rental(db: Session, rental_id: int) -> Rental | None:
    return db.get(Rental, rental_id)


def lock_rental(db: Session, rental_id: int) -> Rental | None:
    """Lock the row, so e.g. "extend" and "complete" cannot change one rental at the same time."""
    return db.scalar(select(Rental).where(Rental.id == rental_id).with_for_update())


def create_rental(db: Session, locker: Locker, user: User, data: RentalCreate) -> Rental:
    start = utc_now()
    rental = Rental(
        user_id=user.id,
        locker_id=locker.id,
        start_time=start,
        end_time=start + timedelta(hours=data.duration_hours),
        duration_hours=data.duration_hours,
        hourly_rate=locker.hourly_rate,
        total_price=calculate_price(locker.hourly_rate, data.duration_hours),
        status="ACTIVE",
        note=data.note,
    )
    db.add(rental)
    db.commit()  # commit also releases the row lock
    return rental


def update_rental(db: Session, rental: Rental, data: RentalUpdate) -> Rental:
    rental.duration_hours = data.duration_hours
    rental.end_time = rental.start_time + timedelta(hours=data.duration_hours)
    rental.total_price = calculate_price(rental.hourly_rate, data.duration_hours)
    rental.note = data.note
    db.commit()
    return rental


def finish_rental(db: Session, rental: Rental, status: str) -> Rental:
    """Complete or cancel a rental. The row is kept as history."""
    rental.status = status
    rental.ended_at = utc_now()
    db.commit()
    return rental


# ---------- Admin dashboard ----------


def get_stats(db: Session) -> dict:
    def count(query: Select) -> int:
        return db.scalar(query) or 0

    lockers = select(func.count(Locker.id))
    rentals = select(func.count(Rental.id))
    week_ago = utc_now() - timedelta(days=7)

    occupied_count = func.count(Locker.id).filter(has_ongoing_rental())
    busiest = db.execute(
        select(
            Location.id,
            Location.name,
            Location.city,
            func.count(Locker.id).label("total_lockers"),
            occupied_count.label("occupied_lockers"),
        )
        .join(Location.lockers)
        .group_by(Location.id)
        .order_by(occupied_count.desc(), Location.name)
        .limit(5)
    )
    return {
        "total_lockers": count(lockers),
        "available_lockers": count(lockers.where(locker_is_available())),
        "occupied_lockers": count(lockers.where(has_ongoing_rental())),
        "inactive_lockers": count(lockers.where(~Locker.is_active, ~has_ongoing_rental())),
        "total_locations": count(select(func.count(Location.id))),
        "total_customers": count(select(func.count(User.id)).where(User.role == "CUSTOMER")),
        "active_rentals": count(rentals.where(Rental.status == "ACTIVE")),
        "rentals_last_7_days": count(rentals.where(Rental.start_time >= week_ago)),
        "total_revenue": db.scalar(
            select(func.coalesce(func.sum(Rental.total_price), 0)).where(Rental.status != "CANCELLED")
        ),
        "busiest_locations": [dict(row._mapping) for row in busiest],
    }
