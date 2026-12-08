from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from zona_api.features.auth.models import User
from zona_api.features.inventory.models import InventoryMovement
from zona_api.features.purchases.models import AccountPayable, Purchase, PurchaseItem, SupplierPayment
from zona_api.features.purchases.repository import PurchaseRepository
from zona_api.features.purchases.schemas import (
    PurchaseConfirm,
    PurchaseCreate,
    SupplierPaymentCreate,
)

_CENT = Decimal("0.01")


def _money(value: Decimal) -> Decimal:
    return value.quantize(_CENT, rounding=ROUND_HALF_UP)


class PurchaseService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = PurchaseRepository(db)

    def _purchase_or_404(self, purchase_id: int) -> Purchase:
        purchase = self.repository.get_purchase(purchase_id)
        if purchase is None:
            raise HTTPException(status_code=404, detail="La compra solicitada no existe.")
        return purchase

    def list_purchases(
        self,
        search: str | None,
        purchase_status: str | None,
        supplier_id: int | None,
        date_from,
        date_to,
        offset: int,
        limit: int,
    ) -> dict:
        items, total = self.repository.list_purchases(
            search, purchase_status, supplier_id, date_from, date_to, offset, limit
        )
        return {"items": items, "total": total, "offset": offset, "limit": limit}

    def get_purchase(self, purchase_id: int) -> Purchase:
        return self._purchase_or_404(purchase_id)

    def create_draft(self, payload: PurchaseCreate, current_user: User) -> Purchase:
        supplier = self.repository.get_supplier(payload.supplier_id)
        if supplier is None:
            raise HTTPException(status_code=404, detail="El proveedor no existe.")
        if not supplier.is_active:
            raise HTTPException(status_code=409, detail="No puedes crear compras con un proveedor inactivo.")

        product_ids = [line.product_id for line in payload.items]
        products = self.repository.get_products(product_ids)
        missing = sorted(set(product_ids) - set(products))
        if missing:
            raise HTTPException(status_code=404, detail=f"No existen las prendas: {missing}.")
        inactive = [product_id for product_id, product in products.items() if not product.is_active]
        if inactive:
            raise HTTPException(status_code=409, detail=f"No puedes comprar prendas inactivas: {inactive}.")

        subtotal = _money(
            sum((_money(line.unit_cost * line.quantity) for line in payload.items), Decimal("0.00"))
        )
        purchase = Purchase(
            supplier_id=supplier.id,
            created_by=current_user.id,
            invoice_number=payload.invoice_number,
            purchase_date=payload.purchase_date,
            notes=payload.notes,
            status="DRAFT",
            subtotal=subtotal,
            total_amount=subtotal,
        )

        try:
            self.db.add(purchase)
            self.db.flush()

            for line in payload.items:
                product = products[line.product_id]
                line_total = _money(line.unit_cost * line.quantity)
                self.db.add(
                    PurchaseItem(
                        purchase_id=purchase.id,
                        product_id=product.id,
                        sku_snapshot=product.sku,
                        product_name_snapshot=product.name,
                        size_snapshot=product.size,
                        color_snapshot=product.color,
                        quantity=line.quantity,
                        unit_cost=_money(line.unit_cost),
                        line_total=line_total,
                    )
                )

            self.db.commit()
            return self._purchase_or_404(purchase.id)
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No se pudo guardar el borrador de compra. Verifica los datos.",
            ) from None
        except Exception:
            self.db.rollback()
            raise

    def confirm_purchase(
        self,
        purchase_id: int,
        payload: PurchaseConfirm,
        current_user: User,
    ) -> Purchase:
        purchase = self.repository.get_purchase_for_update(purchase_id)
        if purchase is None:
            raise HTTPException(status_code=404, detail="La compra solicitada no existe.")
        if purchase.status == "CONFIRMED":
            # La confirmación es idempotente: una segunda petición no vuelve a sumar stock.
            return self._purchase_or_404(purchase_id)
        if purchase.status != "DRAFT":
            raise HTTPException(status_code=409, detail="Solo se pueden confirmar compras en borrador.")

        try:
            if not purchase.items:
                raise HTTPException(status_code=409, detail="La compra no tiene líneas de detalle.")

            supplier = self.repository.get_supplier(purchase.supplier_id)
            if supplier is None or not supplier.is_active:
                raise HTTPException(
                    status_code=409,
                    detail="El proveedor ya no existe o está inactivo; no se puede confirmar la compra.",
                )

            # Verifica que el encabezado siga coincidiendo con el detalle guardado.
            calculated_total = _money(
                sum((item.line_total for item in purchase.items), Decimal("0.00"))
            )
            total = _money(purchase.total_amount)
            if calculated_total != total:
                raise HTTPException(
                    status_code=409,
                    detail="El total de la compra no coincide con el detalle. No se puede confirmar.",
                )
            initial_payment = _money(payload.initial_payment)
            if initial_payment > total:
                raise HTTPException(status_code=422, detail="El pago inicial no puede superar el total de la compra.")

            balance = _money(total - initial_payment)
            if balance > 0 and payload.due_date is None:
                raise HTTPException(status_code=422, detail="Indica la fecha de vencimiento de la deuda.")
            if payload.due_date is not None and payload.due_date < purchase.purchase_date:
                raise HTTPException(
                    status_code=422,
                    detail="La fecha de vencimiento no puede ser anterior a la fecha de compra.",
                )
            if initial_payment > 0 and payload.payment_method is None:
                raise HTTPException(status_code=422, detail="Selecciona el medio del pago inicial.")

            product_ids = sorted(item.product_id for item in purchase.items)
            products = self.repository.get_products_for_update(product_ids)
            if len(products) != len(product_ids):
                raise HTTPException(status_code=409, detail="Una o más prendas de la compra ya no existen.")

            now = datetime.now(timezone.utc)
            invoice_label = purchase.invoice_number or "sin número de factura"

            # Todo el stock, historial, cuenta por pagar y estado se confirma en la misma transacción.
            for item in purchase.items:
                product = products[item.product_id]
                if not product.is_active:
                    raise HTTPException(
                        status_code=409,
                        detail=f"La prenda {product.sku} está inactiva y no puede recibir existencias.",
                    )

                stock_before = product.stock
                stock_after = stock_before + item.quantity
                product.stock = stock_after
                product.purchase_price = item.unit_cost

                self.db.add(
                    InventoryMovement(
                        product_id=product.id,
                        user_id=current_user.id,
                        purchase_id=purchase.id,
                        movement_type="ENTRY",
                        quantity=item.quantity,
                        stock_before=stock_before,
                        stock_after=stock_after,
                        reason=f"Compra #{purchase.id} - Factura {invoice_label}"[:255],
                    )
                )

            payable_status = "PAID" if balance == 0 else ("PARTIAL" if initial_payment > 0 else "OPEN")
            payable = AccountPayable(
                purchase_id=purchase.id,
                supplier_id=purchase.supplier_id,
                total_amount=total,
                paid_amount=initial_payment,
                balance=balance,
                due_date=payload.due_date,
                status=payable_status,
            )
            self.db.add(payable)
            self.db.flush()

            if initial_payment > 0:
                self.db.add(
                    SupplierPayment(
                        account_payable_id=payable.id,
                        registered_by=current_user.id,
                        amount=initial_payment,
                        payment_method=payload.payment_method,
                        reference=payload.payment_reference,
                        paid_at=now,
                    )
                )

            purchase.status = "CONFIRMED"
            purchase.confirmed_at = now
            self.db.commit()
            return self._purchase_or_404(purchase.id)
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=409,
                detail="No se pudo confirmar la compra por una restricción de integridad.",
            ) from None
        except Exception:
            self.db.rollback()
            raise

    def cancel_draft(self, purchase_id: int) -> Purchase:
        purchase = self.repository.get_purchase_for_update(purchase_id)
        if purchase is None:
            raise HTTPException(status_code=404, detail="La compra solicitada no existe.")
        if purchase.status != "DRAFT":
            raise HTTPException(
                status_code=409,
                detail="Solo se pueden cancelar borradores. Las compras confirmadas requieren un proceso de reversión.",
            )
        try:
            purchase.status = "CANCELLED"
            self.db.commit()
            return self._purchase_or_404(purchase_id)
        except Exception:
            self.db.rollback()
            raise

    def list_payables(
        self,
        payable_status: str | None,
        supplier_id: int | None,
        overdue_only: bool,
        offset: int,
        limit: int,
    ) -> dict:
        items, total = self.repository.list_payables(
            payable_status, supplier_id, overdue_only, offset, limit
        )
        return {"items": items, "total": total, "offset": offset, "limit": limit}

    def register_payment(
        self,
        payable_id: int,
        payload: SupplierPaymentCreate,
        current_user: User,
    ) -> AccountPayable:
        payable = self.repository.get_payable_for_update(payable_id)
        if payable is None:
            raise HTTPException(status_code=404, detail="La cuenta por pagar no existe.")

        try:
            amount = _money(payload.amount)
            if payable.balance <= 0 or payable.status == "PAID":
                raise HTTPException(status_code=409, detail="Esta cuenta ya está pagada.")
            if amount <= 0:
                raise HTTPException(status_code=422, detail="El abono debe ser mayor que cero.")
            if amount > payable.balance:
                raise HTTPException(
                    status_code=422,
                    detail=f"El abono supera el saldo pendiente ({payable.balance}).",
                )

            now = datetime.now(timezone.utc)
            payable.paid_amount = _money(payable.paid_amount + amount)
            payable.balance = _money(payable.total_amount - payable.paid_amount)
            payable.status = "PAID" if payable.balance == 0 else "PARTIAL"

            self.db.add(
                SupplierPayment(
                    account_payable_id=payable.id,
                    registered_by=current_user.id,
                    amount=amount,
                    payment_method=payload.payment_method,
                    reference=payload.reference,
                    paid_at=now,
                )
            )
            self.db.commit()
            result = self.repository.get_payable(payable_id)
            if result is None:
                raise HTTPException(status_code=404, detail="La cuenta por pagar no existe.")
            return result
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail="No se pudo registrar el abono.") from None
        except Exception:
            self.db.rollback()
            raise
