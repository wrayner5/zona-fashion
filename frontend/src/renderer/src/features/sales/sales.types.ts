export type PaymentMethod =
  | 'CASH'
  | 'NEQUI'
  | 'LLAVE'
  | 'BANCOLOMBIA'
  | 'ADDI'
  | 'SISTECREDITO'
  | 'DATAPHONE'

export type SaleStatus = 'COMPLETED' | 'VOIDED'

export interface ProductOption {
  id: number
  sku: string
  name: string
  category_name: string
  size: string | null
  color: string | null
  sale_price: string | number
  /** Solo llega al frontend del administrador; el backend omite este valor para cajeros. */
  purchase_price?: string | number | null
  stock: number
  is_active: boolean
}

export interface ProductListResponse {
  items: ProductOption[]
  total: number
  offset: number
  limit: number
}

export interface SaleItemCreate {
  product_id: number
  quantity: number
  /** Precio unitario acordado, antes del descuento y nunca inferior al mínimo de Inventario. */
  unit_price: string
  /** Descuento monetario en COP aplicado a cada unidad. */
  discount_per_unit: string
}

export interface SalePaymentCreate {
  payment_method: PaymentMethod
  amount: string
  received_amount?: string
  reference?: string
}

export interface SaleCreatePayload {
  items: SaleItemCreate[]
  payments: SalePaymentCreate[]
  notes?: string
}

export interface SaleItemRead {
  id: number
  product_id: number
  sku: string
  product_name: string
  size: string | null
  color: string | null
  quantity: number
  unit_price: string | number
  minimum_price?: string | number | null
  discount_per_unit: string | number
  net_unit_price: string | number
  unit_cost?: string | number | null
  line_total: string | number
}

export interface SalePaymentRead {
  id: number
  registered_by: number
  registered_by_name: string
  payment_method: PaymentMethod
  amount: string | number
  received_amount: string | number
  change_amount: string | number
  reference: string | null
  paid_at: string
}

export interface Sale {
  id: number
  receipt_number: string
  sold_by: number
  sold_by_name: string
  status: SaleStatus
  subtotal: string | number
  discount_total: string | number
  total_amount: string | number
  change_amount: string | number
  notes: string | null
  sold_at: string
  created_at: string
  items: SaleItemRead[]
  payments: SalePaymentRead[]
}

export interface SaleListResponse {
  items: Sale[]
  total: number
  offset: number
  limit: number
}

export interface SaleListParams {
  search?: string
  status?: SaleStatus
  offset?: number
  limit?: number
}

export interface CartLine {
  product: ProductOption
  quantity: number
  unit_price: string
  discount_per_unit: string
}

export interface PaymentDraft {
  key: string
  payment_method: PaymentMethod
  amount: string
  received_amount: string
  reference: string
}
