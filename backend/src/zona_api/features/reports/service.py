from datetime import date, datetime, time, timezone
from decimal import Decimal
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import Date, cast, func, select
from sqlalchemy.orm import Session

from zona_api.features.finance.models import Expense
from zona_api.features.inventory.models import Product
from zona_api.features.purchases.models import AccountPayable, Purchase, SupplierPayment
from zona_api.features.returns.models import SaleReturn, SaleReturnItem
from zona_api.features.sales.models import Sale, SaleItem

_LOCAL = ZoneInfo("America/Bogota")
_ZERO = Decimal("0.00")


def _utc_bounds(date_from: date, date_to: date):
    start = datetime.combine(date_from, time.min, tzinfo=_LOCAL).astimezone(timezone.utc)
    end = datetime.combine(date_to, time.max, tzinfo=_LOCAL).astimezone(timezone.utc)
    return start, end


def _decimal(value) -> Decimal:
    return Decimal(value or 0).quantize(Decimal("0.01"))


class ReportsService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def summary(self, date_from: date, date_to: date) -> dict:
        if date_from > date_to:
            raise HTTPException(status_code=422, detail="La fecha inicial no puede ser posterior a la final.")
        start, end = _utc_bounds(date_from, date_to)

        sales_total = _decimal(self.db.scalar(select(func.coalesce(func.sum(Sale.total_amount), 0)).where(
            Sale.status == "COMPLETED", Sale.sold_at >= start, Sale.sold_at <= end)))
        returns_total = _decimal(self.db.scalar(select(func.coalesce(func.sum(SaleReturn.refund_total), 0)).where(
            SaleReturn.created_at >= start, SaleReturn.created_at <= end)))
        sold_cost = _decimal(self.db.scalar(select(func.coalesce(func.sum(SaleItem.unit_cost * SaleItem.quantity), 0))
            .join(Sale, Sale.id == SaleItem.sale_id).where(Sale.status == "COMPLETED", Sale.sold_at >= start, Sale.sold_at <= end)))
        restocked_cost = _decimal(self.db.scalar(select(func.coalesce(func.sum(SaleItem.unit_cost * SaleReturnItem.quantity), 0))
            .join(SaleReturnItem, SaleReturnItem.sale_item_id == SaleItem.id)
            .join(SaleReturn, SaleReturn.id == SaleReturnItem.return_id)
            .join(Sale, Sale.id == SaleItem.sale_id)
            .where(SaleReturnItem.restocked.is_(True), SaleReturn.created_at >= start, SaleReturn.created_at <= end, Sale.status == "COMPLETED")))
        cost_of_goods = sold_cost - restocked_cost

        purchases_total = _decimal(self.db.scalar(select(func.coalesce(func.sum(Purchase.total_amount), 0)).where(
            Purchase.status == "CONFIRMED", Purchase.purchase_date >= date_from, Purchase.purchase_date <= date_to)))
        supplier_payments = _decimal(self.db.scalar(select(func.coalesce(func.sum(SupplierPayment.amount), 0)).where(
            SupplierPayment.paid_at >= start, SupplierPayment.paid_at <= end)))
        expenses_total = _decimal(self.db.scalar(select(func.coalesce(func.sum(Expense.amount), 0)).where(
            Expense.expense_date >= date_from, Expense.expense_date <= date_to)))
        outstanding = _decimal(self.db.scalar(select(func.coalesce(func.sum(AccountPayable.balance), 0)).where(AccountPayable.balance > 0)))
        inventory_units = int(self.db.scalar(select(func.coalesce(func.sum(Product.stock), 0)).where(Product.is_active.is_(True))) or 0)
        inventory_value = _decimal(self.db.scalar(select(func.coalesce(func.sum(Product.stock * Product.purchase_price), 0)).where(Product.is_active.is_(True))))

        daily_rows = self.db.execute(select(
            cast(Sale.sold_at.op("AT TIME ZONE")("America/Bogota"), Date).label("day"),
            func.coalesce(func.sum(Sale.total_amount), 0).label("total"),
        ).where(Sale.status == "COMPLETED", Sale.sold_at >= start, Sale.sold_at <= end)
          .group_by("day").order_by("day")).all()
        daily_sales = [{"date": row.day.isoformat(), "total": _decimal(row.total)} for row in daily_rows]

        top_rows = self.db.execute(select(
            SaleItem.product_name_snapshot,
            func.coalesce(func.sum(SaleItem.quantity), 0).label("quantity"),
            func.coalesce(func.sum(SaleItem.line_total), 0).label("total"),
        ).join(Sale, Sale.id == SaleItem.sale_id)
         .where(Sale.status == "COMPLETED", Sale.sold_at >= start, Sale.sold_at <= end)
         .group_by(SaleItem.product_name_snapshot).order_by(func.sum(SaleItem.quantity).desc()).limit(10)).all()
        top_products = [{"product_name": row.product_name_snapshot, "quantity": int(row.quantity), "total": _decimal(row.total)} for row in top_rows]

        net_revenue = sales_total - returns_total
        gross_profit = net_revenue - cost_of_goods
        net_profit = gross_profit - expenses_total
        return {
            "date_from": date_from, "date_to": date_to,
            "sales_total": sales_total, "returns_total": returns_total,
            "net_revenue": net_revenue, "cost_of_goods_sold": cost_of_goods,
            "gross_profit": gross_profit, "purchases_total": purchases_total,
            "supplier_payments_total": supplier_payments, "expenses_total": expenses_total,
            "net_profit": net_profit, "outstanding_payables": outstanding,
            "inventory_units": inventory_units, "inventory_cost_value": inventory_value,
            "daily_sales": daily_sales, "top_products": top_products,
        }
