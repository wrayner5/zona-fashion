from datetime import date

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from zona_api.features.auth.models import User
from zona_api.features.inventory.models import Product
from zona_api.features.purchases.models import (
    AccountPayable,
    Purchase,
    PurchaseItem,
    SupplierPayment,
)
from zona_api.features.suppliers.models import Supplier


class PurchaseRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_supplier(self, supplier_id: int) -> Supplier | None:
        return self.db.get(Supplier, supplier_id)

    def get_product(self, product_id: int) -> Product | None:
        return self.db.get(Product, product_id)

    def get_products(self, product_ids: list[int]) -> dict[int, Product]:
        statement = select(Product).where(Product.id.in_(product_ids))
        products = self.db.scalars(statement).unique().all()
        return {product.id: product for product in products}

    def get_products_for_update(self, product_ids: list[int]) -> dict[int, Product]:
        statement = (
            select(Product)
            .where(Product.id.in_(product_ids))
            .order_by(Product.id.asc())
            .with_for_update(of=Product.__table__)
        )
        products = self.db.scalars(statement).unique().all()
        return {product.id: product for product in products}

    def _purchase_options(self):
        return (
            joinedload(Purchase.supplier),
            joinedload(Purchase.created_by_user),
            selectinload(Purchase.items),
            selectinload(Purchase.account_payable)
            .selectinload(AccountPayable.payments)
            .joinedload(SupplierPayment.registered_by_user),
        )

    def get_purchase(self, purchase_id: int) -> Purchase | None:
        statement = (
            select(Purchase)
            .options(*self._purchase_options())
            .where(Purchase.id == purchase_id)
        )
        return self.db.scalar(statement)

    def get_purchase_for_update(self, purchase_id: int) -> Purchase | None:
        statement = (
            select(Purchase)
            .where(Purchase.id == purchase_id)
            .with_for_update(of=Purchase.__table__)
        )
        return self.db.scalar(statement)

    def list_purchases(
        self,
        search: str | None,
        purchase_status: str | None,
        supplier_id: int | None,
        date_from: date | None,
        date_to: date | None,
        offset: int,
        limit: int,
    ) -> tuple[list[Purchase], int]:
        filters = []
        if search:
            term = f"%{search.strip()}%"
            filters.append(
                or_(
                    Purchase.invoice_number.ilike(term),
                    Supplier.name.ilike(term),
                )
            )
        if purchase_status:
            filters.append(Purchase.status == purchase_status)
        if supplier_id is not None:
            filters.append(Purchase.supplier_id == supplier_id)
        if date_from is not None:
            filters.append(Purchase.purchase_date >= date_from)
        if date_to is not None:
            filters.append(Purchase.purchase_date <= date_to)

        base = select(Purchase).join(Supplier, Supplier.id == Purchase.supplier_id).where(*filters)
        total = self.db.scalar(
            select(func.count(Purchase.id))
            .select_from(Purchase)
            .join(Supplier, Supplier.id == Purchase.supplier_id)
            .where(*filters)
        ) or 0
        statement = (
            base.options(*self._purchase_options())
            .order_by(Purchase.purchase_date.desc(), Purchase.id.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(statement).unique().all()), total

    def get_payable_for_update(self, payable_id: int) -> AccountPayable | None:
        statement = (
            select(AccountPayable)
            .where(AccountPayable.id == payable_id)
            .with_for_update(of=AccountPayable.__table__)
        )
        return self.db.scalar(statement)

    def get_payable(self, payable_id: int) -> AccountPayable | None:
        statement = (
            select(AccountPayable)
            .options(
                joinedload(AccountPayable.supplier),
                joinedload(AccountPayable.purchase),
                selectinload(AccountPayable.payments).joinedload(
                    SupplierPayment.registered_by_user
                ),
            )
            .where(AccountPayable.id == payable_id)
        )
        return self.db.scalar(statement)

    def list_payables(
        self,
        payable_status: str | None,
        supplier_id: int | None,
        overdue_only: bool,
        offset: int,
        limit: int,
    ) -> tuple[list[AccountPayable], int]:
        filters = []
        if payable_status:
            filters.append(AccountPayable.status == payable_status)
        if supplier_id is not None:
            filters.append(AccountPayable.supplier_id == supplier_id)
        if overdue_only:
            filters.extend(
                (
                    AccountPayable.balance > 0,
                    AccountPayable.due_date.is_not(None),
                    AccountPayable.due_date < date.today(),
                )
            )

        total = self.db.scalar(
            select(func.count(AccountPayable.id)).where(*filters)
        ) or 0
        statement = (
            select(AccountPayable)
            .options(
                joinedload(AccountPayable.supplier),
                joinedload(AccountPayable.purchase),
                selectinload(AccountPayable.payments).joinedload(
                    SupplierPayment.registered_by_user
                ),
            )
            .where(*filters)
            .order_by(AccountPayable.due_date.asc().nullslast(), AccountPayable.id.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(statement).unique().all()), total
