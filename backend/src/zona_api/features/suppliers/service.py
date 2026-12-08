from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from zona_api.features.suppliers.models import Supplier
from zona_api.features.suppliers.repository import SupplierRepository
from zona_api.features.suppliers.schemas import (
    SupplierCreate,
    SupplierStatusUpdate,
    SupplierUpdate,
)


class SupplierService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.suppliers = SupplierRepository(db)

    def _get_or_404(self, supplier_id: int) -> Supplier:
        supplier = self.suppliers.get_by_id(supplier_id)
        if supplier is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="El proveedor solicitado no existe.",
            )
        return supplier

    def list_suppliers(
        self,
        search: str | None,
        is_active: bool | None,
        offset: int,
        limit: int,
    ) -> dict:
        items, total = self.suppliers.list_suppliers(
            search=search,
            is_active=is_active,
            offset=offset,
            limit=limit,
        )
        return {"items": items, "total": total, "offset": offset, "limit": limit}

    def get_supplier(self, supplier_id: int) -> Supplier:
        return self._get_or_404(supplier_id)

    def create_supplier(self, payload: SupplierCreate) -> Supplier:
        data = payload.model_dump()
        tax_id = data.get("tax_id")
        if tax_id and self.suppliers.get_by_tax_id(tax_id):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ya existe un proveedor con ese NIT o documento.",
            )

        supplier = Supplier(**data, is_active=True)
        try:
            self.db.add(supplier)
            self.db.commit()
            self.db.refresh(supplier)
            return supplier
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="El NIT o documento ya está registrado.",
            ) from None
        except Exception:
            self.db.rollback()
            raise

    def update_supplier(self, supplier_id: int, payload: SupplierUpdate) -> Supplier:
        supplier = self._get_or_404(supplier_id)
        changes = payload.model_dump(exclude_unset=True)

        new_tax_id = changes.get("tax_id", supplier.tax_id)
        if new_tax_id:
            existing = self.suppliers.get_by_tax_id(new_tax_id)
            if existing is not None and existing.id != supplier.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Ese NIT o documento pertenece a otro proveedor.",
                )

        try:
            for field, value in changes.items():
                setattr(supplier, field, value)
            self.db.commit()
            self.db.refresh(supplier)
            return supplier
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No se pudo actualizar el proveedor por un dato duplicado.",
            ) from None
        except Exception:
            self.db.rollback()
            raise

    def update_status(
        self,
        supplier_id: int,
        payload: SupplierStatusUpdate,
    ) -> Supplier:
        supplier = self._get_or_404(supplier_id)
        try:
            supplier.is_active = payload.is_active
            self.db.commit()
            self.db.refresh(supplier)
            return supplier
        except Exception:
            self.db.rollback()
            raise
