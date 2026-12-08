from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from zona_api.features.auth.models import User
from zona_api.features.cash.models import CashMovement, CashSession


class CashRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_open_session(self, user_id: int) -> CashSession | None:
        statement = (
            select(CashSession)
            .options(joinedload(CashSession.user))
            .where(CashSession.user_id == user_id, CashSession.status == "OPEN")
        )
        return self.db.scalar(statement)

    def get_open_session_for_update(self, user_id: int) -> CashSession | None:
        statement = (
            select(CashSession)
            .where(CashSession.user_id == user_id, CashSession.status == "OPEN")
            .with_for_update(of=CashSession.__table__)
        )
        return self.db.scalar(statement)

    def get_session_for_update(self, session_id: int) -> CashSession | None:
        statement = (
            select(CashSession)
            .where(CashSession.id == session_id)
            .with_for_update(of=CashSession.__table__)
        )
        return self.db.scalar(statement)

    def get_session(self, session_id: int) -> CashSession | None:
        statement = (
            select(CashSession)
            .options(
                joinedload(CashSession.user),
                selectinload(CashSession.movements).joinedload(CashMovement.registered_by_user),
            )
            .where(CashSession.id == session_id)
        )
        return self.db.scalar(statement)

    def list_sessions(
        self,
        user_id: int | None,
        session_status: str | None,
        offset: int,
        limit: int,
    ) -> tuple[list[CashSession], int]:
        filters = []
        if user_id is not None:
            filters.append(CashSession.user_id == user_id)
        if session_status is not None:
            filters.append(CashSession.status == session_status)

        total = self.db.scalar(
            select(func.count(CashSession.id)).where(*filters)
        ) or 0
        statement = (
            select(CashSession)
            .options(joinedload(CashSession.user))
            .where(*filters)
            .order_by(CashSession.opened_at.desc(), CashSession.id.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(statement).unique().all()), total

    def movement_totals(self, session_id: int) -> tuple[Decimal, Decimal]:
        incoming = self.db.scalar(
            select(func.coalesce(func.sum(CashMovement.amount), 0)).where(
                CashMovement.cash_session_id == session_id,
                CashMovement.movement_type == "IN",
            )
        ) or Decimal("0.00")
        outgoing = self.db.scalar(
            select(func.coalesce(func.sum(CashMovement.amount), 0)).where(
                CashMovement.cash_session_id == session_id,
                CashMovement.movement_type == "OUT",
            )
        ) or Decimal("0.00")
        return Decimal(incoming), Decimal(outgoing)

    def movement_totals_many(self, session_ids: list[int]) -> dict[int, tuple[Decimal, Decimal]]:
        if not session_ids:
            return {}
        statement = (
            select(
                CashMovement.cash_session_id,
                CashMovement.movement_type,
                func.coalesce(func.sum(CashMovement.amount), 0),
            )
            .where(CashMovement.cash_session_id.in_(session_ids))
            .group_by(CashMovement.cash_session_id, CashMovement.movement_type)
        )
        totals: dict[int, list[Decimal]] = {
            session_id: [Decimal("0.00"), Decimal("0.00")]
            for session_id in session_ids
        }
        for session_id, movement_type, amount in self.db.execute(statement).all():
            totals[session_id][0 if movement_type == "IN" else 1] = Decimal(amount)
        return {session_id: (values[0], values[1]) for session_id, values in totals.items()}
