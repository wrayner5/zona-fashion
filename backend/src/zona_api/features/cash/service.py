from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from zona_api.features.auth.models import User, UserRole
from zona_api.features.cash.models import CashMovement, CashSession
from zona_api.features.cash.repository import CashRepository
from zona_api.features.cash.schemas import (
    CashManualMovementCreate,
    CashSessionClose,
    CashSessionOpen,
)


class CashService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = CashRepository(db)

    @staticmethod
    def _balance(session: CashSession, incoming: Decimal, outgoing: Decimal) -> Decimal:
        return Decimal(session.opening_amount) + incoming - outgoing

    def _summary(
        self,
        session: CashSession,
        incoming: Decimal | None = None,
        outgoing: Decimal | None = None,
    ) -> dict:
        if incoming is None or outgoing is None:
            incoming, outgoing = self.repository.movement_totals(session.id)
        balance = self._balance(session, incoming, outgoing)
        return {
            "id": session.id,
            "user_id": session.user_id,
            "user_full_name": session.user.full_name if session.user else "",
            "status": session.status,
            "opening_amount": session.opening_amount,
            "opening_notes": session.opening_notes,
            "current_cash_balance": balance,
            "closing_cash_expected": session.closing_cash_expected,
            "closing_cash_counted": session.closing_cash_counted,
            "difference": session.difference,
            "closing_notes": session.closing_notes,
            "opened_at": session.opened_at,
            "closed_at": session.closed_at,
        }

    def _detail(self, session: CashSession) -> dict:
        incoming, outgoing = self.repository.movement_totals(session.id)
        result = self._summary(session, incoming, outgoing)
        result["movements"] = [
            {
                "id": movement.id,
                "cash_session_id": movement.cash_session_id,
                "registered_by": movement.registered_by,
                "registered_by_name": (
                    movement.registered_by_user.full_name
                    if movement.registered_by_user else ""
                ),
                "sale_payment_id": movement.sale_payment_id,
                "movement_type": movement.movement_type,
                "source": movement.source,
                "amount": movement.amount,
                "description": movement.description,
                "created_at": movement.created_at,
            }
            for movement in session.movements
        ]
        return result

    def get_current_session(self, current_user: User) -> dict | None:
        session = self.repository.get_open_session(current_user.id)
        if session is None:
            return None
        detailed = self.repository.get_session(session.id)
        return self._detail(detailed) if detailed else None

    def open_session(self, payload: CashSessionOpen, current_user: User) -> dict:
        existing = self.repository.get_open_session(current_user.id)
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ya tienes una caja abierta. Debes cerrarla antes de abrir otra.",
            )

        session = CashSession(
            user_id=current_user.id,
            status="OPEN",
            opening_amount=payload.opening_amount,
            opening_notes=payload.opening_notes,
        )
        try:
            self.db.add(session)
            self.db.commit()
            detailed = self.repository.get_session(session.id)
            if detailed is None:
                raise HTTPException(status_code=404, detail="No se pudo recuperar la caja abierta.")
            return self._detail(detailed)
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ya existe una caja abierta para este usuario.",
            ) from None
        except Exception:
            self.db.rollback()
            raise

    def register_manual_movement(
        self,
        payload: CashManualMovementCreate,
        current_user: User,
    ) -> dict:
        session = self.repository.get_open_session_for_update(current_user.id)
        if session is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Debes abrir una caja antes de registrar movimientos.",
            )

        incoming, outgoing = self.repository.movement_totals(session.id)
        current_balance = self._balance(session, incoming, outgoing)
        if payload.movement_type == "OUT" and payload.amount > current_balance:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"No puedes retirar más efectivo del disponible (${current_balance}).",
            )

        movement = CashMovement(
            cash_session_id=session.id,
            registered_by=current_user.id,
            movement_type=payload.movement_type,
            source="MANUAL",
            amount=payload.amount,
            description=payload.description,
        )
        try:
            self.db.add(movement)
            self.db.commit()
            detailed = self.repository.get_session(session.id)
            if detailed is None:
                raise HTTPException(status_code=404, detail="No se pudo recuperar la caja.")
            return self._detail(detailed)
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail="No se pudo registrar el movimiento de caja.") from None
        except Exception:
            self.db.rollback()
            raise

    def close_session(
        self,
        session_id: int,
        payload: CashSessionClose,
        current_user: User,
    ) -> dict:
        session = self.repository.get_session_for_update(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="La caja solicitada no existe.")
        if session.user_id != current_user.id and current_user.role != UserRole.ADMIN.value:
            raise HTTPException(status_code=404, detail="La caja solicitada no existe.")
        if session.status != "OPEN":
            raise HTTPException(status_code=409, detail="Esta caja ya está cerrada.")

        incoming, outgoing = self.repository.movement_totals(session.id)
        expected_cash = self._balance(session, incoming, outgoing)
        now = datetime.now(timezone.utc)
        session.status = "CLOSED"
        session.closing_cash_expected = expected_cash
        session.closing_cash_counted = payload.counted_cash
        session.difference = payload.counted_cash - expected_cash
        session.closing_notes = payload.closing_notes
        session.closed_at = now

        try:
            self.db.commit()
            detailed = self.repository.get_session(session.id)
            if detailed is None:
                raise HTTPException(status_code=404, detail="No se pudo recuperar el cierre de caja.")
            return self._detail(detailed)
        except HTTPException:
            self.db.rollback()
            raise
        except Exception:
            self.db.rollback()
            raise

    def get_session(self, session_id: int, current_user: User) -> dict:
        session = self.repository.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="La caja solicitada no existe.")
        if session.user_id != current_user.id and current_user.role != UserRole.ADMIN.value:
            raise HTTPException(status_code=404, detail="La caja solicitada no existe.")
        return self._detail(session)

    def list_sessions(
        self,
        current_user: User,
        session_status: str | None,
        user_id: int | None,
        offset: int,
        limit: int,
    ) -> dict:
        # Los cajeros solo consultan sus cajas; el administrador puede consultar todas.
        effective_user_id = user_id if current_user.role == UserRole.ADMIN.value else current_user.id
        sessions, total = self.repository.list_sessions(
            effective_user_id, session_status, offset, limit
        )
        totals = self.repository.movement_totals_many([session.id for session in sessions])
        items = [
            self._summary(session, *totals.get(session.id, (Decimal("0.00"), Decimal("0.00"))))
            for session in sessions
        ]
        return {"items": items, "total": total, "offset": offset, "limit": limit}
