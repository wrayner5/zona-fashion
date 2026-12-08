import type { FinanceOverview, Money } from '../finance/finance.types'

export interface DailySales {
  date: string
  total: Money
}

export interface TopProduct {
  product_name: string
  quantity: number
  total: Money
}

export interface ReportSummary extends FinanceOverview {
  daily_sales: DailySales[]
  top_products: TopProduct[]
}
