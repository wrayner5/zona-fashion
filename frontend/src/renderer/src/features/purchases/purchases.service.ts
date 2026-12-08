import api from '../../services/http/api'

import type {
  AccountPayableListResponse,
  PayableFilters,
  ProductOption,
  Purchase,
  PurchaseConfirmPayload,
  PurchaseCreatePayload,
  PurchaseFilters,
  PurchaseListResponse,
  SupplierOption,
  SupplierPaymentPayload,
  AccountPayable
} from './purchases.types'

export async function listPurchases(
  filters: PurchaseFilters = {}
): Promise<PurchaseListResponse> {
  const response = await api.get<PurchaseListResponse>('/purchases', {
    params: filters
  })
  return response.data
}

export async function getPurchase(purchaseId: number): Promise<Purchase> {
  const response = await api.get<Purchase>(`/purchases/${purchaseId}`)
  return response.data
}

export async function createPurchaseDraft(
  payload: PurchaseCreatePayload
): Promise<Purchase> {
  const response = await api.post<Purchase>('/purchases', payload)
  return response.data
}

export async function confirmPurchase(
  purchaseId: number,
  payload: PurchaseConfirmPayload
): Promise<Purchase> {
  const response = await api.post<Purchase>(
    `/purchases/${purchaseId}/confirm`,
    payload
  )
  return response.data
}

export async function cancelPurchaseDraft(purchaseId: number): Promise<Purchase> {
  const response = await api.post<Purchase>(`/purchases/${purchaseId}/cancel`)
  return response.data
}

export async function listAccountsPayable(
  filters: PayableFilters = {}
): Promise<AccountPayableListResponse> {
  const response = await api.get<AccountPayableListResponse>(
    '/purchases/accounts-payable',
    { params: filters }
  )
  return response.data
}

export async function registerSupplierPayment(
  payableId: number,
  payload: SupplierPaymentPayload
): Promise<AccountPayable> {
  const response = await api.post<AccountPayable>(
    `/purchases/accounts-payable/${payableId}/payments`,
    payload
  )
  return response.data
}

export async function listActiveSuppliers(): Promise<SupplierOption[]> {
  const response = await api.get<{ items: SupplierOption[] }>('/suppliers', {
    params: { is_active: true, offset: 0, limit: 100 }
  })
  return response.data.items
}

export async function listActiveProducts(): Promise<ProductOption[]> {
  const response = await api.get<{ items: ProductOption[] }>('/inventory/products', {
    params: { is_active: true, offset: 0, limit: 100 }
  })
  return response.data.items
}
