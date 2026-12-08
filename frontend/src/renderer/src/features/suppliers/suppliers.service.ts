import api from '../../services/http/api'

import type {
  Supplier,
  SupplierCreatePayload,
  SupplierFilters,
  SupplierListResponse,
  SupplierStatusPayload,
  SupplierUpdatePayload
} from './suppliers.types'

export async function listSuppliers(
  filters: SupplierFilters = {}
): Promise<SupplierListResponse> {
  const response = await api.get<SupplierListResponse>('/suppliers', {
    params: filters
  })

  return response.data
}

export async function getSupplier(supplierId: number): Promise<Supplier> {
  const response = await api.get<Supplier>(`/suppliers/${supplierId}`)
  return response.data
}

export async function createSupplier(
  payload: SupplierCreatePayload
): Promise<Supplier> {
  const response = await api.post<Supplier>('/suppliers', payload)
  return response.data
}

export async function updateSupplier(
  supplierId: number,
  payload: SupplierUpdatePayload
): Promise<Supplier> {
  const response = await api.patch<Supplier>(
    `/suppliers/${supplierId}`,
    payload
  )

  return response.data
}

export async function updateSupplierStatus(
  supplierId: number,
  payload: SupplierStatusPayload
): Promise<Supplier> {
  const response = await api.patch<Supplier>(
    `/suppliers/${supplierId}/status`,
    payload
  )

  return response.data
}
