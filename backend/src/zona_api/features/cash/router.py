from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import require_roles
from zona_api.features.auth.models import User, UserRole
from zona_api.features.cash.schemas import (
    CashManualMovementCreate,
    CashSessionClose,
    CashSessionDetailRead,
    CashSessionListResponse,
    CashSessionOpen,
)
from zona_api.features.cash.service import CashService

router = APIRouter()
StaffUser = Annotated[User, Depends(require_roles(UserRole.ADMIN, UserRole.CASHIER))]


@router.get("/current", response_model=CashSessionDetailRead | None)
def get_current_cash_session(
    current_user: StaffUser,
    db: Session = Depends(get_db),
) -> dict | None:
    return CashService(db).get_current_session(current_user)


@router.post(
    "/open",
    response_model=CashSessionDetailRead,
    status_code=status.HTTP_201_CREATED,
)
def open_cash_session(
    payload: CashSessionOpen,
    current_user: StaffUser,
    db: Session = Depends(get_db),
) -> dict:
    return CashService(db).open_session(payload, current_user)


@router.post("/movements", response_model=CashSessionDetailRead)
def register_cash_movement(
    payload: CashManualMovementCreate,
    current_user: StaffUser,
    db: Session = Depends(get_db),
) -> dict:
    return CashService(db).register_manual_movement(payload, current_user)


@router.get("", response_model=CashSessionListResponse)
def list_cash_sessions(
    current_user: StaffUser,
    db: Session = Depends(get_db),
    session_status: Literal["OPEN", "CLOSED"] | None = Query(default=None, alias="status"),
    user_id: int | None = Query(default=None, gt=0),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=25, ge=1, le=100),
) -> dict:
    return CashService(db).list_sessions(
        current_user, session_status, user_id, offset, limit
    )


@router.get("/{session_id}", response_model=CashSessionDetailRead)
def get_cash_session(
    session_id: int,
    current_user: StaffUser,
    db: Session = Depends(get_db),
) -> dict:
    return CashService(db).get_session(session_id, current_user)


@router.post("/{session_id}/close", response_model=CashSessionDetailRead)
def close_cash_session(
    session_id: int,
    payload: CashSessionClose,
    current_user: StaffUser,
    db: Session = Depends(get_db),
) -> dict:
    return CashService(db).close_session(session_id, payload, current_user)
