from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from zona_api.features.inventory.models import Category, InventoryMovement, Product


class InventoryRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_category(self, category_id: int) -> Category | None:
        return self.db.get(Category, category_id)

    def get_category_by_name(self, name: str) -> Category | None:
        statement = select(Category).where(
            func.lower(Category.name) == name.lower().strip()
        )
        return self.db.scalar(statement)

    def list_categories(self, include_inactive: bool = False) -> list[Category]:
        statement = select(Category).order_by(Category.name.asc())
        if not include_inactive:
            statement = statement.where(Category.is_active.is_(True))
        return list(self.db.scalars(statement).all())

    def get_product(self, product_id: int, for_update: bool = False) -> Product | None:
        statement = (
            select(Product)
            .options(joinedload(Product.category))
            .where(Product.id == product_id)
        )
        if for_update:
            # Bloquea solo la fila de products, no la fila de categories del JOIN.
            statement = statement.with_for_update(of=Product.__table__)
        return self.db.scalar(statement)

    def get_product_by_sku(self, sku: str) -> Product | None:
        statement = select(Product).where(Product.sku == sku.upper().strip())
        return self.db.scalar(statement)

    def list_products(
        self,
        search: str | None,
        category_id: int | None,
        stock_status: str | None,
        is_active: bool | None,
        offset: int,
        limit: int,
    ) -> tuple[list[Product], int]:
        filters = []

        if search:
            term = f"%{search.strip()}%"
            filters.append(
                or_(
                    Product.sku.ilike(term),
                    Product.name.ilike(term),
                    Product.color.ilike(term),
                    Product.size.ilike(term),
                )
            )
        if category_id is not None:
            filters.append(Product.category_id == category_id)
        if is_active is not None:
            filters.append(Product.is_active.is_(is_active))
        if stock_status == "LOW":
            filters.extend((Product.stock > 0, Product.stock <= Product.min_stock))
        elif stock_status == "OUT":
            filters.append(Product.stock == 0)
        elif stock_status == "AVAILABLE":
            filters.append(Product.stock > 0)

        total = self.db.scalar(select(func.count(Product.id)).where(*filters)) or 0
        statement = (
            select(Product)
            .options(joinedload(Product.category))
            .where(*filters)
            .order_by(Product.name.asc(), Product.sku.asc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(statement).unique().all()), total

    def list_movements(
        self,
        product_id: int,
        offset: int,
        limit: int,
    ) -> tuple[list[InventoryMovement], int]:
        base_filter = InventoryMovement.product_id == product_id
        total = self.db.scalar(
            select(func.count(InventoryMovement.id)).where(base_filter)
        ) or 0
        statement = (
            select(InventoryMovement)
            .options(
                joinedload(InventoryMovement.product),
                joinedload(InventoryMovement.user),
            )
            .where(base_filter)
            .order_by(InventoryMovement.created_at.desc(), InventoryMovement.id.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.db.scalars(statement).unique().all()), total
