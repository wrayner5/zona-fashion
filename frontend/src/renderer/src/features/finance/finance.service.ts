import api from '../../services/http/api'
import type { Expense, ExpenseCreatePayload, ExpenseListResponse, FinanceOverview } from './finance.types'

export async function getFinanceOverview(dateFrom: string, dateTo: string): Promise<FinanceOverview> {
  const response = await api.get<FinanceOverview>('/finance/overview', { params: { date_from: dateFrom, date_to: dateTo } })
  return response.data
}

export async function listExpenses(dateFrom: string, dateTo: string, offset = 0, limit = 50): Promise<ExpenseListResponse> {
  const response = await api.get<ExpenseListResponse>('/finance/expenses', { params: { date_from: dateFrom, date_to: dateTo, offset, limit } })
  return response.data
}

export async function createExpense(payload: ExpenseCreatePayload): Promise<Expense> {
  const response = await api.post<Expense>('/finance/expenses', payload)
  return response.data
}
