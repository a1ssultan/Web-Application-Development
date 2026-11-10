from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from app.database import Base, SessionLocal, engine
from app.routers import cats, dishes, ingredients, orders
from app.seed import seed


@asynccontextmanager
async def lifespan(app: FastAPI):
    # create tables and add demo data on first start
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed(db)
    yield


app = FastAPI(title="Cat Pizzeria API", version="1.0.0", lifespan=lifespan)

app.include_router(cats.router)
app.include_router(dishes.router)
app.include_router(ingredients.router)
app.include_router(orders.router)


@app.exception_handler(IntegrityError)
async def integrity_error_handler(request: Request, exc: IntegrityError):
    return JSONResponse(status_code=status.HTTP_409_CONFLICT, content={"detail": "Database constraint violated"})
