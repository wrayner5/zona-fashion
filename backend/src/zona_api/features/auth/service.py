from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from zona_api.core.security import create_access_token, verify_password
from zona_api.features.auth.repository import UserRepository
from zona_api.features.auth.schemas import TokenResponse


class AuthService:
    def __init__(self, db: Session) -> None:
        self.users = UserRepository(db)

    def login(self, username: str, password: str) -> TokenResponse:
        user = self.users.get_by_username(username)
        if user is None or not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Usuario o contraseña incorrectos.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Este usuario está desactivado. Contacta al administrador.",
            )

        return TokenResponse(
            access_token=create_access_token(user.id),
            user=user,
        )
