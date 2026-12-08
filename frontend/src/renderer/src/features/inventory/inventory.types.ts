export type MovementType = 'ENTRY' | 'EXIT' | 'ADJUSTMENT'
export type StockStatus = 'LOW' | 'OUT' | 'AVAILABLE'

export interface InventoryCategory {
  id: number
  name: string
  description: string | null
  is_active: boolean
  created_at: string
}

export interface CategoryListResponse {
  items: InventoryCategory[]
  total: number
}

export interface CategoryCreatePayload {
  name: string
  description?: string | null
}

export interface CategoryUpdatePayload {
  name?: string
  description?: string | null
  is_active?: boolean
}

export interface InventoryProduct {
  id: number
  sku: string
  name: string
  description: string | null
  category_id: number
  category_name: string
  last_supplier_name: string | null
  size: string | null
  color: string | null
  purchase_price: number | string
  sale_price: number | string
  stock: number
  min_stock: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ProductListResponse {
  items: InventoryProduct[]
  total: number
  offset: number
  limit: number
}

export interface ProductFilters {
  search?: string
  category_id?: number
  stock_status?: StockStatus
  is_active?: boolean
  offset?: number
  limit?: number
}

export interface ProductCreatePayload {
  sku: string
  name: string
  description: string | null
  category_id: number
  size: string | null
  color: string | null
  purchase_price: number
  sale_price: number
  initial_stock: number
  min_stock: number
}

export interface ProductUpdatePayload {
  sku?: string
  name?: string
  description?: string | null
  category_id?: number
  size?: string | null
  color?: string | null
  purchase_price?: number
  sale_price?: number
  min_stock?: number
}

export interface ProductStatusPayload {
  is_active: boolean
}

export interface InventoryMovementCreatePayload {
  movement_type: MovementType
  quantity: number
  reason: string
}

export interface InventoryMovement {
  id: number
  product_id: number
  product_sku: string
  product_name: string
  user_id: number
  user_full_name: string
  movement_type: MovementType
  quantity: number
  stock_before: number
  stock_after: number
  reason: string
  created_at: string
}

export interface InventoryMovementListResponse {
  items: InventoryMovement[]
  total: number
  offset: number
  limit: number
}
