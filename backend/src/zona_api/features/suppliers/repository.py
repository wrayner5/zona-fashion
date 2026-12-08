from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from zona_api.features.suppliers.models import Supplier


class SupplierRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, supplier_id: int) -> Supplier | None:
        return self.db.get(Supplier, supplier_id)

    def get_by_tax_id(self, tax_id: str) -> Supplier | None:
        statement = select(Supplier).where(
            func.lower(Supplier.tax_id) == tax_id.lower().strip()
        )
        return self.db.scalar(statement)

    def list_suppliers(
        self,
        search: str | None,
        is_active: bool | None,
        offset: int,
        limit: int,
    ) -> tuple[list[Supplier], int]:
        filters = []

        if search:
            term = f"%{search.strip()}%"
            filters.append(
                or_(
                    Supplier.name.ilike(term),
                    Supplier.tax_id.ilike(term),
                    Supplier.contact_name.ilike(term),
                    Supplier.phone.ilike(term),
                    Supplier.email.ilike(term),
                )
            )

        if is_active is not None:
            filters.append(Supplier.is_active.is_(is_active))

        total = self.db.scalar(
            select(func.count(Supplier.id)).where(*filters)
        ) or 0

        statement = (
            select(Supplier)
            .where(*filters)
            .order_by(Supplier.name.asc(), Supplier.id.asc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(statement).all()), total
