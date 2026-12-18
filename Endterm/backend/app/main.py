from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.config import ROOT_PATH
from app.dependencies import DbSession
from app.routers import admin, auth, locations, lockers, rentals

app = FastAPI(
    title="LockerHub API",
    description="Find, rent and manage storage lockers in airports, railway stations and shopping malls.",
    version="2.0.0",
    root_path=ROOT_PATH,
    redirect_slashes=False,
)

app.include_router(auth.router)
app.include_router(locations.router)
app.include_router(lockers.router)
app.include_router(rentals.router)
app.include_router(admin.router)


@app.exception_handler(RequestValidationError)
def handle_validation_error(request: Request, exc: RequestValidationError):
    """Same format as FastAPI's default, but without "input": it could echo a password back."""
    detail = [{key: error[key] for key in ("type", "loc", "msg")} for error in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": detail})


@app.exception_handler(IntegrityError)
def handle_integrity_error(request: Request, exc: IntegrityError):
    """Two simultaneous requests can both pass the checks; the database constraint stops the second."""
    return JSONResponse(
        status_code=409, content={"detail": "The request conflicts with existing data. Please try again"}
    )


@app.get("/health", tags=["Health"], summary="API and database health check")
def health(db: DbSession):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Database is not reachable") from exc
    return {"status": "ok", "database": "connected"}
