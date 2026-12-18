from fastapi import APIRouter

from app import crud
from app.dependencies import AdminUser, DbSession
from app.routers.common import errors
from app.schemas import StatsResponse

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get(
    "/stats", response_model=StatsResponse, responses=errors(401, 403), summary="Dashboard statistics"
)
def get_stats(admin: AdminUser, db: DbSession):
    crud.expire_overdue_rentals(db)
    return crud.get_stats(db)
