from fastapi import HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from zona_api.core.security import hash_password
from zona_api.features.auth.models import User
from zona_api.features.users.repository import UserRepository
from zona_api.features.users.schemas import (
    UserCreate,
    UserPasswordUpdate,
    UserStatusUpdate,
    UserUpdate,
)


class UserService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def _get_user_or_404(self, user_id: int) -> User:
        user = self.users.get_by_id(user_id)

        if user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="El usuario solicitado no existe.",
            )

        return user

    def _lock_admin_changes(self) -> None:
        """
        Serializa las operaciones que podrían dejar el sistema
        sin ningún administrador activo.

        PostgreSQL mantiene este bloqueo hasta finalizar
        la transacción.
        """
        self.db.execute(
            text("SELECT pg_advisory_xact_lock(20261127, 1)")
        )

    def _ensure_another_active_admin(self) -> None:
        self._lock_admin_changes()

        active_admins = self.users.count_active_admins()

        if active_admins <= 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "No se puede realizar esta operación porque "
                    "dejaría el sistema sin administradores activos."
                ),
            )

    def list_users(
        self,
        search: str | None,
        role: str | None,
        is_active: bool | None,
        offset: int,
        limit: int,
    ) -> dict:
        users, total = self.users.list_users(
            search=search,
            role=role,
            is_active=is_active,
            offset=offset,
            limit=limit,
        )

        return {
            "items": users,
            "total": total,
            "offset": offset,
            "limit": limit,
        }

    def get_user(self, user_id: int) -> User:
        return self._get_user_or_404(user_id)

    def create_user(self, payload: UserCreate) -> User:
        username = payload.username.strip().lower()

        existing = self.users.get_by_username(username)

        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ya existe un usuario con ese nombre de usuario.",
            )

        user = User(
            username=username,
            full_name=payload.full_name,
            password_hash=hash_password(payload.password),
            role=payload.role,
            is_active=True,
        )

        try:
            self.db.add(user)
            self.db.commit()
            self.db.refresh(user)

            return user

        except IntegrityError:
            self.db.rollback()

            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="El nombre de usuario ya está registrado.",
            ) from None

        except Exception:
            self.db.rollback()
            raise

    def update_user(
        self,
        user_id: int,
        payload: UserUpdate,
        current_admin: User,
    ) -> User:
        user = self._get_user_or_404(user_id)
        changes = payload.model_dump(exclude_unset=True)

        if (
            user.id == current_admin.id
            and "role" in changes
            and changes["role"] != user.role
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No puedes cambiar tu propio rol.",
            )

        if "username" in changes:
            username = changes["username"]

            existing = self.users.get_by_username(username)

            if existing is not None and existing.id != user.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Ese nombre de usuario ya está ocupado.",
                )

        is_removing_active_admin = (
            user.role == "ADMIN"
            and user.is_active
            and changes.get("role") == "CASHIER"
        )

        try:
            if is_removing_active_admin:
                self._ensure_another_active_admin()

            for field, value in changes.items():
                setattr(user, field, value)

            self.db.commit()
            self.db.refresh(user)

            return user

        except IntegrityError:
            self.db.rollback()

            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No se pudo actualizar el usuario. Verifica el nombre de usuario.",
            ) from None

        except Exception:
            self.db.rollback()
            raise

    def update_status(
        self,
        user_id: int,
        payload: UserStatusUpdate,
        current_admin: User,
    ) -> User:
        user = self._get_user_or_404(user_id)

        if user.id == current_admin.id and not payload.is_active:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No puedes desactivar tu propia cuenta.",
            )

        is_deactivating_admin = (
            user.role == "ADMIN"
            and user.is_active
            and not payload.is_active
        )

        try:
            if is_deactivating_admin:
                self._ensure_another_active_admin()

            user.is_active = payload.is_active

            self.db.commit()
            self.db.refresh(user)

            return user

        except Exception:
            self.db.rollback()
            raise

    def update_password(
        self,
        user_id: int,
        payload: UserPasswordUpdate,
        current_admin: User,
    ) -> None:
        user = self._get_user_or_404(user_id)

        if user.id == current_admin.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Para cambiar tu propia contraseña necesitamos "
                    "implementar la verificación de tu contraseña actual."
                ),
            )

        try:
            user.password_hash = hash_password(payload.new_password)

            self.db.commit()

        except Exception:
            self.db.rollback()
            raise
