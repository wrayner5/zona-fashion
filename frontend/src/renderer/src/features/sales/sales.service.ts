import api from '../../services/http/api'

import type {
  ProductListResponse,
  Sale,
  SaleCreatePayload,
  SaleListParams,
  SaleListResponse
} from './sales.types'

export async function listSaleProducts(
  search = '',
  offset = 0,
  limit = 100
): Promise<ProductListResponse> {
  const response = await api.get<ProductListResponse>('/inventory/products', {
    params: {
      search: search.trim() || undefined,
      is_active: true,
      offset,
      limit
    }
  })

  return response.data
}

export async function createSale(payload: SaleCreatePayload): Promise<Sale> {
  const response = await api.post<Sale>('/sales', payload)
  return response.data
}

export async function listSales(
  params: SaleListParams = {}
): Promise<SaleListResponse> {
  const response = await api.get<SaleListResponse>('/sales', {
    params: {
      search: params.search?.trim() || undefined,
      status: params.status,
      offset: params.offset ?? 0,
      limit: params.limit ?? 10
    }
  })

  return response.data
}

export async function getSale(saleId: number): Promise<Sale> {
  const response = await api.get<Sale>(`/sales/${saleId}`)
  return response.data
}
