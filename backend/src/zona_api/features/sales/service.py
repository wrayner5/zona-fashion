from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from zona_api.features.auth.models import User, UserRole
from zona_api.features.cash.models import CashMovement
from zona_api.features.cash.repository import CashRepository
from zona_api.features.inventory.models import InventoryMovement
from zona_api.features.sales.models import Sale, SaleItem, SalePayment
from zona_api.features.sales.repository import SaleRepository
from zona_api.features.sales.schemas import SaleCreate

_CENT = Decimal("0.01")
_MAX_TOTAL = Decimal("9999999999.99")


def _money(value: Decimal) -> Decimal:
    return value.quantize(_CENT, rounding=ROUND_HALF_UP)


class SaleService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = SaleRepository(db)
        self.cash_repository = CashRepository(db)

    def create_sale(self, payload: SaleCreate, current_user: User) -> Sale:
        product_ids = sorted(item.product_id for item in payload.items)
        products = self.repository.get_products_for_update(product_ids)

        if len(products) != len(product_ids):
            missing = sorted(set(product_ids) - set(products))
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No existen las prendas solicitadas: {missing}.",
            )

        lines: list[tuple[object, object, Decimal, Decimal, Decimal, Decimal, Decimal]] = []
        subtotal = Decimal("0.00")
        discount_total = Decimal("0.00")

        for requested_line in payload.items:
            product = products[requested_line.product_id]
            if not product.is_active:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"La prenda {product.sku} está inactiva y no se puede vender.",
                )
            if product.stock < requested_line.quantity:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        f"Existencias insuficientes para {product.sku}. "
                        f"Stock disponible: {product.stock}; solicitado: {requested_line.quantity}."
                    ),
                )

            # purchase_price es el costo base privado: define el mínimo real autorizado.
            # Se conserva un mínimo monetario de $0.01 porque la columna histórica exige > 0.
            minimum_price = max(_money(Decimal(product.purchase_price)), Decimal("0.01"))
            # sale_price se usa como precio sugerido; el cajero puede modificarlo.
            unit_price = _money(
                Decimal(requested_line.unit_price)
                if requested_line.unit_price is not None
                else Decimal(product.sale_price)
            )
            discount_per_unit = _money(Decimal(requested_line.discount_per_unit))

            if unit_price < minimum_price:
                detail = (
                    f"El precio ingresado para {product.sku} está por debajo del costo base autorizado ({minimum_price})."
                    if current_user.role == UserRole.ADMIN.value
                    else f"El precio ingresado para {product.sku} está por debajo del mínimo autorizado. Solicita apoyo al administrador."
                )
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=detail,
                )

            net_unit_price = _money(unit_price - discount_per_unit)
            if discount_per_unit < 0 or net_unit_price < minimum_price:
                if current_user.role == UserRole.ADMIN.value:
                    detail = (
                        f"El descuento de {product.sku} supera el permitido. "
                        f"El descuento máximo por unidad es {_money(unit_price - minimum_price)}; "
                        f"el precio final no puede ser inferior al costo base ({minimum_price})."
                    )
                else:
                    detail = (
                        f"El descuento aplicado a {product.sku} deja el precio por debajo del mínimo autorizado. "
                        "Reduce el descuento o aumenta el precio de venta."
                    )
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=detail,
                )

            gross_line_total = _money(unit_price * requested_line.quantity)
            line_discount_total = _money(discount_per_unit * requested_line.quantity)
            line_total = _money(net_unit_price * requested_line.quantity)
            unit_cost = _money(Decimal(product.purchase_price))

            if gross_line_total > _MAX_TOTAL or line_total > _MAX_TOTAL:
                raise HTTPException(
                    status_code=422,
                    detail=f"El importe de la prenda {product.sku} supera el máximo permitido.",
                )

            subtotal += gross_line_total
            discount_total += line_discount_total
            if subtotal > _MAX_TOTAL or discount_total > _MAX_TOTAL:
                raise HTTPException(
                    status_code=422,
                    detail="Los importes de la venta superan el máximo permitido.",
                )

            lines.append((
                requested_line,
                product,
                unit_price,
                minimum_price,
                discount_per_unit,
                unit_cost,
                line_total,
            ))

        subtotal = _money(subtotal)
        discount_total = _money(discount_total)
        total_amount = _money(subtotal - discount_total)
        if subtotal <= 0 or total_amount <= 0:
            raise HTTPException(status_code=422, detail="El total de la venta debe ser mayor que cero.")

        if discount_total > 0 and any(
            payment.payment_method != "CASH" for payment in payload.payments
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Los descuentos solo se permiten cuando toda la venta se paga en efectivo.",
            )

        payment_total = _money(
            sum((_money(payment.amount) for payment in payload.payments), Decimal("0.00"))
        )
        if payment_total != total_amount:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Los pagos deben cubrir exactamente el total de la venta "
                    f"({total_amount}). Total recibido como pago: {payment_total}."
                ),
            )

        normalized_payments: list[tuple[object, Decimal, Decimal, Decimal]] = []
        for payment in payload.payments:
            amount = _money(payment.amount)
            received = _money(payment.received_amount) if payment.received_amount is not None else amount

            if payment.payment_method == "CASH":
                if received < amount:
                    raise HTTPException(
                        status_code=422,
                        detail="El efectivo recibido no puede ser inferior al valor aplicado a la venta.",
                    )
            elif received != amount:
                raise HTTPException(
                    status_code=422,
                    detail="Solo los pagos en efectivo pueden generar cambio.",
                )

            change = _money(received - amount)
            normalized_payments.append((payment, amount, received, change))

        # El movimiento de efectivo debe pertenecer a una sesión abierta del cajero.
        # Se bloquea la fila de la sesión hasta confirmar la venta, evitando cierres concurrentes.
        cash_session = None
        has_cash_payment = any(payment.payment_method == "CASH" for payment in payload.payments)
        if has_cash_payment:
            cash_session = self.cash_repository.get_open_session_for_update(current_user.id)
            if cash_session is None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Debes abrir una caja antes de registrar una venta que incluya efectivo.",
                )

        now = datetime.now(timezone.utc)
        receipt_number = f"ZF-{now:%Y%m%d}-{uuid4().hex[:8].upper()}"
        sale = Sale(
            receipt_number=receipt_number,
            sold_by=current_user.id,
            status="COMPLETED",
            subtotal=subtotal,
            discount_total=discount_total,
            total_amount=total_amount,
            notes=payload.notes,
            sold_at=now,
        )

        try:
            self.db.add(sale)
            self.db.flush()

            for (
                requested_line,
                product,
                unit_price,
                minimum_price,
                discount_per_unit,
                unit_cost,
                line_total,
            ) in lines:
                stock_before = product.stock
                stock_after = stock_before - requested_line.quantity
                product.stock = stock_after

                self.db.add(
                    SaleItem(
                        sale_id=sale.id,
                        product_id=product.id,
                        sku_snapshot=product.sku,
                        product_name_snapshot=product.name,
                        size_snapshot=product.size,
                        color_snapshot=product.color,
                        quantity=requested_line.quantity,
                        unit_price=unit_price,
                        minimum_price_snapshot=minimum_price,
                        discount_per_unit=discount_per_unit,
                        unit_cost=unit_cost,
                        line_total=line_total,
                    )
                )

                self.db.add(
                    InventoryMovement(
                        product_id=product.id,
                        user_id=current_user.id,
                        sale_id=sale.id,
                        movement_type="EXIT",
                        quantity=-requested_line.quantity,
                        stock_before=stock_before,
                        stock_after=stock_after,
                        reason=f"Venta {sale.receipt_number}"[:255],
                    )
                )

            for payment, amount, received, change in normalized_payments:
                sale_payment = SalePayment(
                    sale_id=sale.id,
                    registered_by=current_user.id,
                    payment_method=payment.payment_method,
                    amount=amount,
                    received_amount=received,
                    change_amount=change,
                    reference=payment.reference,
                    paid_at=now,
                )
                self.db.add(sale_payment)

                if payment.payment_method == "CASH":
                    # amount es el efectivo neto aplicado a la venta; el cambio ya está descontado.
                    self.db.flush()
                    assert cash_session is not None
                    self.db.add(
                        CashMovement(
                            cash_session_id=cash_session.id,
                            registered_by=current_user.id,
                            sale_payment_id=sale_payment.id,
                            movement_type="IN",
                            source="SALE",
                            amount=amount,
                            description=f"Venta {sale.receipt_number} - pago en efectivo"[:255],
                        )
                    )

            self.db.commit()
            result = self.repository.get_sale(sale.id)
            if result is None:
                raise HTTPException(status_code=404, detail="La venta se registró, pero no se pudo recuperar.")
            return result
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="No se pudo registrar la venta por una restricción de integridad.",
            ) from None
        except Exception:
            self.db.rollback()
            raise

    def get_sale(self, sale_id: int) -> Sale:
        sale = self.repository.get_sale(sale_id)
        if sale is None:
            raise HTTPException(status_code=404, detail="La venta solicitada no existe.")
        return sale

    def list_sales(
        self,
        search: str | None,
        sale_status: str | None,
        date_from,
        date_to,
        offset: int,
        limit: int,
    ) -> dict:
        if date_from and date_to and date_from > date_to:
            raise HTTPException(
                status_code=422,
                detail="La fecha inicial no puede ser posterior a la fecha final.",
            )
        items, total = self.repository.list_sales(
            search, sale_status, date_from, date_to, offset, limit
        )
        return {"items": items, "total": total, "offset": offset, "limit": limit}
