import api from '../../services/http/api'
import type { ReturnSaleOption, SaleReturn, SaleReturnCreatePayload, SaleReturnListResponse } from './returns.types'

export async function searchEligibleReturnSales(search?: string): Promise<ReturnSaleOption[]> {
  const response = await api.get<{ items: ReturnSaleOption[]; total: number }>('/returns/eligible-sales', { params: search?.trim() ? { search: search.trim() } : {} })
  return response.data.items
}

export async function listSaleReturns(offset = 0, limit = 20): Promise<SaleReturnListResponse> {
  const response = await api.get<SaleReturnListResponse>('/returns', { params: { offset, limit } })
  return response.data
}

export async function createSaleReturn(payload: SaleReturnCreatePayload): Promise<SaleReturn> {
  const response = await api.post<SaleReturn>('/returns', payload)
  return response.data
}
