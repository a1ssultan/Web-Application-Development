import os

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# PostgreSQL in Docker (set in .env); falls back to a local SQLite file for quick runs without Docker
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./pizzeria.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, pool_pre_ping=True, connect_args=connect_args)

if engine.dialect.name == "sqlite":
    # SQLite ignores foreign keys unless they are switched on for every connection
    @event.listens_for(engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    """Give each request its own database session and close it afterwards."""
    with SessionLocal() as db:
        yield db
