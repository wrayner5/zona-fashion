from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from zona_api.features.auth.models import User


class UserRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, user_id: int) -> User | None:
        return self.db.get(User, user_id)

    def get_by_username(self, username: str) -> User | None:
        statement = select(User).where(
            User.username == username.lower().strip()
        )
        return self.db.scalar(statement)

    def list_users(
        self,
        search: str | None,
        role: str | None,
        is_active: bool | None,
        offset: int,
        limit: int,
    ) -> tuple[list[User], int]:
        filters = []

        if search:
            term = f"%{search.strip()}%"
            filters.append(
                or_(
                    User.username.ilike(term),
                    User.full_name.ilike(term),
                )
            )

        if role:
            filters.append(User.role == role)

        if is_active is not None:
            filters.append(User.is_active.is_(is_active))

        count_statement = (
            select(func.count(User.id))
            .where(*filters)
        )

        total = self.db.scalar(count_statement) or 0

        statement = (
            select(User)
            .where(*filters)
            .order_by(User.full_name.asc(), User.id.asc())
            .offset(offset)
            .limit(limit)
        )

        users = list(self.db.scalars(statement).all())

        return users, total

    def count_active_admins(self) -> int:
        statement = (
            select(func.count(User.id))
            .where(
                User.role == "ADMIN",
                User.is_active.is_(True),
            )
        )

        return self.db.scalar(statement) or 0
