from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class User(TimestampMixin, Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("role IN ('CUSTOMER', 'ADMIN')", name="ck_users_role"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)  # always stored in lower case
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(10), default="CUSTOMER")

    rentals: Mapped[list["Rental"]] = relationship(back_populates="user")


class UserSession(Base):
    """A logged-in browser. Deleting the row logs that browser out immediately."""

    __tablename__ = "user_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)  # SHA-256 of the cookie value
    csrf_token: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    user: Mapped[User] = relationship()


class Location(TimestampMixin, Base):
    __tablename__ = "locations"
    __table_args__ = (UniqueConstraint("name", "city", name="uq_locations_name_city"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    address: Mapped[str] = mapped_column(String(200))
    city: Mapped[str] = mapped_column(String(80), index=True)
    description: Mapped[str] = mapped_column(Text, default="", server_default="")

    # passive_deletes="all": let the database RESTRICT rule protect lockers
    lockers: Mapped[list["Locker"]] = relationship(back_populates="location", passive_deletes="all")


class Locker(TimestampMixin, Base):
    __tablename__ = "lockers"
    __table_args__ = (
        UniqueConstraint("location_id", "number", name="uq_lockers_location_number"),
        CheckConstraint("size IN ('SMALL', 'MEDIUM', 'LARGE')", name="ck_lockers_size"),
        CheckConstraint("hourly_rate > 0", name="ck_lockers_hourly_rate"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    location_id: Mapped[int] = mapped_column(ForeignKey("locations.id", ondelete="RESTRICT"))
    number: Mapped[str] = mapped_column(String(20))
    size: Mapped[str] = mapped_column(String(10))
    hourly_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    location: Mapped[Location] = relationship(back_populates="lockers")
    rentals: Mapped[list["Rental"]] = relationship(back_populates="locker", passive_deletes="all")


class Rental(Base):
    __tablename__ = "rentals"
    __table_args__ = (
        CheckConstraint(
            "status IN ('ACTIVE', 'COMPLETED', 'EXPIRED', 'CANCELLED')", name="ck_rentals_status"
        ),
        CheckConstraint("end_time > start_time", name="ck_rentals_period"),
        CheckConstraint("total_price >= 0", name="ck_rentals_total_price"),
        Index("ix_rentals_user_id_start_time", "user_id", "start_time"),
        Index("ix_rentals_locker_id", "locker_id"),
        # Last line of defence against double booking: one ACTIVE rental per locker
        Index(
            "uq_rentals_one_active_per_locker",
            "locker_id",
            unique=True,
            postgresql_where=text("status = 'ACTIVE'"),
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    locker_id: Mapped[int] = mapped_column(ForeignKey("lockers.id", ondelete="RESTRICT"))
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    end_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    duration_hours: Mapped[int] = mapped_column(Integer)
    # Rate at booking time, so later price changes never affect an existing rental
    hourly_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    total_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(String(10), default="ACTIVE")
    # When the rental was really finished (completed, cancelled or expired)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    note: Mapped[str] = mapped_column(String(200), default="", server_default="")

    user: Mapped[User] = relationship(back_populates="rentals")
    locker: Mapped[Locker] = relationship(back_populates="rentals")
