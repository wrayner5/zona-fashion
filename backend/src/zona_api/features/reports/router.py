from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import require_roles
from zona_api.features.auth.models import User, UserRole
from zona_api.features.reports.service import ReportsService

router = APIRouter()
AdminUser = Annotated[User, Depends(require_roles(UserRole.ADMIN))]


@router.get("/summary")
def report_summary(current_user: AdminUser, db: Session = Depends(get_db), date_from: date = Query(...), date_to: date = Query(...)) -> dict:
    return ReportsService(db).summary(date_from, date_to)
