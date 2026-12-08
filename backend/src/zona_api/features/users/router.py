from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import require_roles
from zona_api.features.auth.models import User, UserRole
from zona_api.features.auth.schemas import UserRead
from zona_api.features.users.schemas import (
    UserCreate,
    UserListResponse,
    UserPasswordUpdate,
    UserStatusUpdate,
    UserUpdate,
)
from zona_api.features.users.service import UserService


router = APIRouter()


AdminUser = Annotated[
    User,
    Depends(require_roles(UserRole.ADMIN)),
]


@router.get("", response_model=UserListResponse)
def list_users(
    current_admin: AdminUser,
    db: Session = Depends(get_db),
    search: str | None = Query(default=None, max_length=120),
    role: Literal["ADMIN", "CASHIER"] | None = None,
    is_active: bool | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
) -> dict:
    return UserService(db).list_users(
        search=search,
        role=role,
        is_active=is_active,
        offset=offset,
        limit=limit,
    )


@router.get("/{user_id}", response_model=UserRead)
def get_user(
    user_id: int,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
) -> User:
    return UserService(db).get_user(user_id)


@router.post(
    "",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
)
def create_user(
    payload: UserCreate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
) -> User:
    return UserService(db).create_user(payload)


@router.patch("/{user_id}", response_model=UserRead)
def update_user(
    user_id: int,
    payload: UserUpdate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
) -> User:
    return UserService(db).update_user(
        user_id=user_id,
        payload=payload,
        current_admin=current_admin,
    )


@router.patch("/{user_id}/status", response_model=UserRead)
def update_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
) -> User:
    return UserService(db).update_status(
        user_id=user_id,
        payload=payload,
        current_admin=current_admin,
    )


@router.patch("/{user_id}/password", status_code=status.HTTP_204_NO_CONTENT)
def update_user_password(
    user_id: int,
    payload: UserPasswordUpdate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
) -> None:
    UserService(db).update_password(
        user_id=user_id,
        payload=payload,
        current_admin=current_admin,
    )

    return None
