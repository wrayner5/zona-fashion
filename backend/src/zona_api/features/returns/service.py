from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from zona_api.features.auth.models import User
from zona_api.features.cash.models import CashMovement
from zona_api.features.cash.repository import CashRepository
from zona_api.features.inventory.models import InventoryMovement, Product
from zona_api.features.returns.models import SaleReturn, SaleReturnItem
from zona_api.features.returns.repository import ReturnsRepository
from zona_api.features.returns.schemas import SaleReturnCreate
from zona_api.features.sales.models import Sale, SaleItem
from zona_api.features.sales.repository import SaleRepository

_CENT = Decimal("0.01")


def _money(value: Decimal) -> Decimal:
    return Decimal(value).quantize(_CENT, rounding=ROUND_HALF_UP)


class ReturnsService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = ReturnsRepository(db)
        self.sales = SaleRepository(db)
        self.cash = CashRepository(db)

    @staticmethod
    def _read(item: SaleReturn) -> dict:
        return {
            "id": item.id,
            "sale_id": item.sale_id,
            "receipt_number": item.receipt_number,
            "registered_by_name": item.registered_by_name,
            "reason": item.reason,
            "refund_method": item.refund_method,
            "refund_total": item.refund_total,
            "created_at": item.created_at,
            "items": [
                {
                    "id": row.id,
                    "sale_item_id": row.sale_item_id,
                    "product_id": row.product_id,
                    "product_name": row.product.name if row.product else row.sale_item.product_name,
                    "sku": row.product.sku if row.product else row.sale_item.sku,
                    "quantity": row.quantity,
                    "unit_refund": row.unit_refund,
                    "line_total": row.line_total,
                    "restocked": row.restocked,
                }
                for row in item.items
            ],
        }

    def eligible_sales(self, search: str | None) -> dict:
        sales, total = self.sales.list_sales(search, "COMPLETED", None, None, 0, 30)
        result = []
        for sale in sales:
            returned = self.repository.returned_quantities(sale.id)
            lines = []
            for item in sale.items:
                already = returned.get(item.id, 0)
                available = max(0, item.quantity - already)
                if available:
                    lines.append({
                        "sale_item_id": item.id,
                        "product_id": item.product_id,
                        "sku": item.sku,
                        "product_name": item.product_name,
                        "size": item.size,
                        "color": item.color,
                        "sold_quantity": item.quantity,
                        "returned_quantity": already,
                        "available_quantity": available,
                        "refund_unit_price": _money(item.net_unit_price),
                    })
            if lines:
                result.append({
                    "id": sale.id,
                    "receipt_number": sale.receipt_number,
                    "sold_at": sale.sold_at,
                    "total_amount": sale.total_amount,
                    "items": lines,
                })
        return {"items": result, "total": len(result)}

    def create(self, payload: SaleReturnCreate, user: User) -> dict:
        sale = self.sales.get_sale_for_update(payload.sale_id)
        if sale is None:
            raise HTTPException(status_code=404, detail="La venta indicada no existe.")
        sale = self.sales.get_sale(payload.sale_id)
        if sale is None or sale.status != "COMPLETED":
            raise HTTPException(status_code=409, detail="Solo se pueden devolver ventas completadas.")

        sale_lines = {item.id: item for item in sale.items}
        returned = self.repository.returned_quantities(sale.id)
        requested = []
        refund_total = Decimal("0.00")
        product_ids = set()
        for request_line in payload.items:
            sale_item = sale_lines.get(request_line.sale_item_id)
            if sale_item is None:
                raise HTTPException(status_code=422, detail="Una de las prendas no pertenece a esta venta.")
            available = sale_item.quantity - returned.get(sale_item.id, 0)
            if request_line.quantity > available:
                raise HTTPException(status_code=409, detail=f"La cantidad disponible para {sale_item.sku} es {available}.")
            unit_refund = _money(sale_item.net_unit_price)
            line_total = _money(unit_refund * request_line.quantity)
            refund_total += line_total
            product_ids.add(sale_item.product_id)
            requested.append((sale_item, request_line.quantity, unit_refund, line_total))

        refund_total = _money(refund_total)
        products = self.db.scalars(
            select(Product).where(Product.id.in_(sorted(product_ids))).order_by(Product.id).with_for_update(of=Product.__table__)
        ).unique().all()
        product_map = {item.id: item for item in products}
        if len(product_map) != len(product_ids):
            raise HTTPException(status_code=409, detail="No se pudo bloquear una de las prendas para devolverla.")

        cash_session = None
        if payload.refund_method == "CASH":
            cash_session = self.cash.get_open_session_for_update(user.id)
            if cash_session is None:
                raise HTTPException(status_code=409, detail="Debes abrir tu caja para realizar un reembolso en efectivo.")
            incoming, outgoing = self.cash.movement_totals(cash_session.id)
            available_cash = Decimal(cash_session.opening_amount) + incoming - outgoing
            if refund_total > available_cash:
                raise HTTPException(status_code=409, detail=f"El efectivo disponible es insuficiente para el reembolso (${available_cash}).")

        try:
            record = SaleReturn(
                sale_id=sale.id,
                registered_by=user.id,
                reason=payload.reason,
                refund_method=payload.refund_method,
                refund_total=refund_total,
            )
            self.db.add(record)
            self.db.flush()
            for sale_item, quantity, unit_refund, line_total in requested:
                product = product_map[sale_item.product_id]
                self.db.add(SaleReturnItem(
                    return_id=record.id,
                    sale_item_id=sale_item.id,
                    product_id=product.id,
                    quantity=quantity,
                    unit_refund=unit_refund,
                    line_total=line_total,
                    restocked=payload.restock,
                ))
                if payload.restock:
                    before = product.stock
                    product.stock += quantity
                    self.db.add(InventoryMovement(
                        product_id=product.id,
                        user_id=user.id,
                        movement_type="ENTRY",
                        quantity=quantity,
                        stock_before=before,
                        stock_after=product.stock,
                        reason=f"Devolución #{record.id} · venta {sale.receipt_number}"[:255],
                    ))
            if cash_session is not None:
                self.db.add(CashMovement(
                    cash_session_id=cash_session.id,
                    registered_by=user.id,
                    movement_type="OUT",
                    source="MANUAL",
                    amount=refund_total,
                    description=f"Reembolso devolución #{record.id} · {sale.receipt_number}"[:255],
                ))
            self.db.commit()
            saved = self.repository.get_return(record.id)
            if saved is None:
                raise HTTPException(status_code=500, detail="La devolución se registró, pero no se pudo recuperar.")
            return self._read(saved)
        except HTTPException:
            self.db.rollback()
            raise
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail="La devolución entra en conflicto con el estado de la venta.") from None
        except Exception:
            self.db.rollback()
            raise

    def list(self, offset: int, limit: int) -> dict:
        rows, total = self.repository.list_returns(offset, limit)
        return {"items": [self._read(row) for row in rows], "total": total, "offset": offset, "limit": limit}
