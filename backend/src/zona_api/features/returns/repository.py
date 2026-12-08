from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from zona_api.features.returns.models import SaleReturn, SaleReturnItem


class ReturnsRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def returned_quantities(self, sale_id: int) -> dict[int, int]:
        rows = self.db.execute(
            select(SaleReturnItem.sale_item_id, func.sum(SaleReturnItem.quantity))
            .join(SaleReturn, SaleReturn.id == SaleReturnItem.return_id)
            .where(SaleReturn.sale_id == sale_id)
            .group_by(SaleReturnItem.sale_item_id)
        ).all()
        return {int(item_id): int(quantity) for item_id, quantity in rows}

    def get_return(self, return_id: int) -> SaleReturn | None:
        statement = (
            select(SaleReturn)
            .options(
                joinedload(SaleReturn.sale),
                joinedload(SaleReturn.registered_by_user),
                selectinload(SaleReturn.items).joinedload(SaleReturnItem.sale_item),
                selectinload(SaleReturn.items).joinedload(SaleReturnItem.product),
            )
            .where(SaleReturn.id == return_id)
        )
        return self.db.scalar(statement)

    def list_returns(self, offset: int, limit: int) -> tuple[list[SaleReturn], int]:
        total = self.db.scalar(select(func.count(SaleReturn.id))) or 0
        statement = (
            select(SaleReturn)
            .options(
                joinedload(SaleReturn.sale),
                joinedload(SaleReturn.registered_by_user),
                selectinload(SaleReturn.items).joinedload(SaleReturnItem.sale_item),
                selectinload(SaleReturn.items).joinedload(SaleReturnItem.product),
            )
            .order_by(SaleReturn.created_at.desc(), SaleReturn.id.desc())
            .offset(offset).limit(limit)
        )
        return list(self.db.scalars(statement).unique().all()), int(total)
