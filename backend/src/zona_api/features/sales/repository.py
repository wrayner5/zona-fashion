from datetime import date, datetime, time, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from zona_api.features.auth.models import User
from zona_api.features.inventory.models import Product
from zona_api.features.sales.models import Sale, SaleItem, SalePayment

_LOCAL_TIMEZONE = ZoneInfo("America/Bogota")


class SaleRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_products_for_update(self, product_ids: list[int]) -> dict[int, Product]:
        statement = (
            select(Product)
            .where(Product.id.in_(product_ids))
            .order_by(Product.id.asc())
            .with_for_update(of=Product.__table__)
        )
        products = self.db.scalars(statement).unique().all()
        return {product.id: product for product in products}

    def _sale_options(self):
        return (
            joinedload(Sale.sold_by_user),
            selectinload(Sale.items),
            selectinload(Sale.payments).joinedload(SalePayment.registered_by_user),
        )

    def get_sale(self, sale_id: int) -> Sale | None:
        statement = (
            select(Sale)
            .options(*self._sale_options())
            .where(Sale.id == sale_id)
        )
        return self.db.scalar(statement)

    def get_sale_for_update(self, sale_id: int) -> Sale | None:
        statement = (
            select(Sale)
            .where(Sale.id == sale_id)
            .with_for_update(of=Sale.__table__)
        )
        return self.db.scalar(statement)

    def list_sales(
        self,
        search: str | None,
        sale_status: str | None,
        date_from: date | None,
        date_to: date | None,
        offset: int,
        limit: int,
    ) -> tuple[list[Sale], int]:
        filters = []

        if search:
            term = f"%{search.strip()}%"
            conditions = [Sale.receipt_number.ilike(term), User.full_name.ilike(term)]
            if search.strip().isdigit():
                conditions.append(Sale.id == int(search.strip()))
            filters.append(or_(*conditions))

        if sale_status:
            filters.append(Sale.status == sale_status)
        if date_from is not None:
            start_local = datetime.combine(date_from, time.min, tzinfo=_LOCAL_TIMEZONE)
            filters.append(Sale.sold_at >= start_local.astimezone(timezone.utc))
        if date_to is not None:
            end_local = datetime.combine(date_to, time.max, tzinfo=_LOCAL_TIMEZONE)
            filters.append(Sale.sold_at <= end_local.astimezone(timezone.utc))

        base = select(Sale).join(User, User.id == Sale.sold_by).where(*filters)
        total = self.db.scalar(
            select(func.count(Sale.id))
            .select_from(Sale)
            .join(User, User.id == Sale.sold_by)
            .where(*filters)
        ) or 0

        statement = (
            base.options(*self._sale_options())
            .order_by(Sale.sold_at.desc(), Sale.id.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(statement).unique().all()), total
