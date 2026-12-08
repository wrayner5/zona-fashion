import api from '../../services/http/api'

import type {
  CategoryCreatePayload,
  CategoryListResponse,
  CategoryUpdatePayload,
  InventoryMovementCreatePayload,
  InventoryMovementListResponse,
  InventoryProduct,
  ProductCreatePayload,
  ProductFilters,
  ProductListResponse,
  ProductStatusPayload,
  ProductUpdatePayload
} from './inventory.types'

export async function listCategories(
  includeInactive = false
): Promise<CategoryListResponse> {
  const response = await api.get<CategoryListResponse>(
    '/inventory/categories',
    { params: { include_inactive: includeInactive } }
  )
  return response.data
}

export async function createCategory(
  payload: CategoryCreatePayload
): Promise<void> {
  await api.post('/inventory/categories', payload)
}

export async function updateCategory(
  categoryId: number,
  payload: CategoryUpdatePayload
): Promise<void> {
  await api.patch(`/inventory/categories/${categoryId}`, payload)
}

export async function listProducts(
  filters: ProductFilters = {}
): Promise<ProductListResponse> {
  const response = await api.get<ProductListResponse>(
    '/inventory/products',
    { params: filters }
  )
  return response.data
}

export async function getProduct(
  productId: number
): Promise<InventoryProduct> {
  const response = await api.get<InventoryProduct>(
    `/inventory/products/${productId}`
  )
  return response.data
}

export async function createProduct(
  payload: ProductCreatePayload
): Promise<InventoryProduct> {
  const response = await api.post<InventoryProduct>(
    '/inventory/products',
    payload
  )
  return response.data
}

export async function updateProduct(
  productId: number,
  payload: ProductUpdatePayload
): Promise<InventoryProduct> {
  const response = await api.patch<InventoryProduct>(
    `/inventory/products/${productId}`,
    payload
  )
  return response.data
}

export async function updateProductStatus(
  productId: number,
  payload: ProductStatusPayload
): Promise<InventoryProduct> {
  const response = await api.patch<InventoryProduct>(
    `/inventory/products/${productId}/status`,
    payload
  )
  return response.data
}

export async function createInventoryMovement(
  productId: number,
  payload: InventoryMovementCreatePayload
): Promise<void> {
  await api.post(
    `/inventory/products/${productId}/movements`,
    payload
  )
}

export async function listInventoryMovements(
  productId: number,
  offset = 0,
  limit = 25
): Promise<InventoryMovementListResponse> {
  const response = await api.get<InventoryMovementListResponse>(
    `/inventory/products/${productId}/movements`,
    { params: { offset, limit } }
  )
  return response.data
}
