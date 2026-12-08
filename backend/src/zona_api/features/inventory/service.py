from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from zona_api.features.auth.models import User
from zona_api.features.inventory.models import Category, InventoryMovement, Product
from zona_api.features.inventory.repository import InventoryRepository
from zona_api.features.inventory.schemas import (
    CategoryCreate,
    CategoryUpdate,
    InventoryMovementCreate,
    ProductCreate,
    ProductStatusUpdate,
    ProductUpdate,
)


class InventoryService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = InventoryRepository(db)

    def _category_or_404(self, category_id: int) -> Category:
        category = self.repository.get_category(category_id)
        if category is None:
            raise HTTPException(status_code=404, detail="La categoría no existe.")
        return category

    def _product_or_404(self, product_id: int, for_update: bool = False) -> Product:
        product = self.repository.get_product(product_id, for_update=for_update)
        if product is None:
            raise HTTPException(status_code=404, detail="La prenda no existe.")
        return product

    def list_categories(self, include_inactive: bool = False) -> dict:
        items = self.repository.list_categories(include_inactive=include_inactive)
        return {"items": items, "total": len(items)}

    def create_category(self, payload: CategoryCreate) -> Category:
        name = " ".join(payload.name.strip().split())
        if self.repository.get_category_by_name(name):
            raise HTTPException(status_code=409, detail="Ya existe una categoría con ese nombre.")
        category = Category(name=name, description=payload.description, is_active=True)
        try:
            self.db.add(category)
            self.db.commit()
            self.db.refresh(category)
            return category
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail="Ya existe una categoría con ese nombre.") from None
        except Exception:
            self.db.rollback()
            raise

    def update_category(self, category_id: int, payload: CategoryUpdate) -> Category:
        category = self._category_or_404(category_id)
        changes = payload.model_dump(exclude_unset=True)
        if "name" in changes:
            existing = self.repository.get_category_by_name(changes["name"])
            if existing is not None and existing.id != category.id:
                raise HTTPException(status_code=409, detail="Ya existe una categoría con ese nombre.")
        try:
            for field, value in changes.items():
                setattr(category, field, value)
            self.db.commit()
            self.db.refresh(category)
            return category
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail="No se pudo actualizar la categoría.") from None
        except Exception:
            self.db.rollback()
            raise

    def list_products(
        self,
        search: str | None,
        category_id: int | None,
        stock_status: str | None,
        is_active: bool | None,
        offset: int,
        limit: int,
    ) -> dict:
        items, total = self.repository.list_products(
            search, category_id, stock_status, is_active, offset, limit
        )
        return {"items": items, "total": total, "offset": offset, "limit": limit}

    def get_product(self, product_id: int) -> Product:
        return self._product_or_404(product_id)

    def create_product(self, payload: ProductCreate, current_user: User) -> Product:
        if self.repository.get_product_by_sku(payload.sku):
            raise HTTPException(status_code=409, detail="Ya existe una prenda con ese SKU.")
        category = self._category_or_404(payload.category_id)
        if not category.is_active:
            raise HTTPException(status_code=409, detail="No puedes asignar una categoría inactiva.")

        product = Product(
            sku=payload.sku,
            name=payload.name,
            description=payload.description,
            category_id=payload.category_id,
            size=payload.size,
            color=payload.color,
            purchase_price=payload.purchase_price,
            sale_price=payload.sale_price,
            stock=payload.initial_stock,
            min_stock=payload.min_stock,
            is_active=True,
        )

        try:
            self.db.add(product)
            self.db.flush()

            if payload.initial_stock > 0:
                self.db.add(
                    InventoryMovement(
                        product_id=product.id,
                        user_id=current_user.id,
                        product=product,
                        movement_type="ENTRY",
                        quantity=payload.initial_stock,
                        stock_before=0,
                        stock_after=payload.initial_stock,
                        reason="Existencia inicial al registrar la prenda",
                    )
                )

            self.db.commit()
            return self._product_or_404(product.id)
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail="No se pudo registrar la prenda. Verifica el SKU.") from None
        except Exception:
            self.db.rollback()
            raise

    def update_product(self, product_id: int, payload: ProductUpdate) -> Product:
        product = self._product_or_404(product_id)
        changes = payload.model_dump(exclude_unset=True)

        if "sku" in changes:
            existing = self.repository.get_product_by_sku(changes["sku"])
            if existing is not None and existing.id != product.id:
                raise HTTPException(status_code=409, detail="Ese SKU ya está asignado a otra prenda.")
        if "category_id" in changes:
            category = self._category_or_404(changes["category_id"])
            if not category.is_active:
                raise HTTPException(status_code=409, detail="No puedes asignar una categoría inactiva.")

        try:
            for field, value in changes.items():
                setattr(product, field, value)
            self.db.commit()
            return self._product_or_404(product.id)
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail="No se pudo actualizar la prenda. Revisa el SKU.") from None
        except Exception:
            self.db.rollback()
            raise

    def update_product_status(self, product_id: int, payload: ProductStatusUpdate) -> Product:
        product = self._product_or_404(product_id)
        product.is_active = payload.is_active
        try:
            self.db.commit()
            return self._product_or_404(product.id)
        except Exception:
            self.db.rollback()
            raise

    def list_movements(self, product_id: int, offset: int, limit: int) -> dict:
        self._product_or_404(product_id)
        items, total = self.repository.list_movements(product_id, offset, limit)
        return {"items": items, "total": total, "offset": offset, "limit": limit}

    def create_movement(
        self,
        product_id: int,
        payload: InventoryMovementCreate,
        current_user: User,
    ) -> InventoryMovement:
        product = self._product_or_404(product_id, for_update=True)
        if not product.is_active:
            raise HTTPException(status_code=409, detail="No puedes mover existencias de una prenda inactiva.")

        if payload.movement_type == "ENTRY":
            delta = payload.quantity
        elif payload.movement_type == "EXIT":
            delta = -payload.quantity
        else:
            delta = payload.quantity

        stock_before = product.stock
        stock_after = stock_before + delta
        if stock_after < 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Existencias insuficientes. Stock actual: {stock_before}.",
            )

        movement = InventoryMovement(
            product_id=product.id,
            user_id=current_user.id,
            product=product,
            user=current_user,
            movement_type=payload.movement_type,
            quantity=delta,
            stock_before=stock_before,
            stock_after=stock_after,
            reason=payload.reason,
        )

        try:
            product.stock = stock_after
            self.db.add(movement)
            self.db.commit()
            self.db.refresh(movement)
            return movement
        except Exception:
            self.db.rollback()
            raise
