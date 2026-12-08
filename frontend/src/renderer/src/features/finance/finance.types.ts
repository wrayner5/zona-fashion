export type FinancePaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'NEQUI' | 'BANCOLOMBIA' | 'OTHER'
export type Money = string | number

export interface FinanceOverview {
  date_from: string
  date_to: string
  sales_total: Money
  returns_total: Money
  net_revenue: Money
  cost_of_goods_sold: Money
  gross_profit: Money
  purchases_total: Money
  supplier_payments_total: Money
  expenses_total: Money
  net_profit: Money
  outstanding_payables: Money
  inventory_units: number
  inventory_cost_value: Money
}

export interface Expense {
  id: number
  category: string
  description: string
  amount: Money
  payment_method: FinancePaymentMethod
  expense_date: string
  registered_by: number
  registered_by_name: string
  created_at: string
}

export interface ExpenseCreatePayload {
  category: string
  description: string
  amount: string
  payment_method: FinancePaymentMethod
  expense_date: string
}

export interface ExpenseListResponse {
  items: Expense[]
  total: number
  offset: number
  limit: number
}
