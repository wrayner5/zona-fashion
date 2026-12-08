from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import get_current_user
from zona_api.features.auth.models import User
from zona_api.features.auth.schemas import LoginRequest, TokenResponse, UserRead
from zona_api.features.auth.service import AuthService

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    return AuthService(db).login(payload.username, payload.password)


@router.get("/me", response_model=UserRead)
def read_current_user(current_user: User = Depends(get_current_user)) -> User:
    return current_user
