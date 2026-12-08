export type PurchaseStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED'
export type PayableStatus = 'OPEN' | 'PARTIAL' | 'PAID'
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'NEQUI' | 'BANCOLOMBIA' | 'OTHER'
export type NumericValue = number | string

export interface SupplierOption {
  id: number
  name: string
  tax_id: string | null
  is_active: boolean
}

export interface ProductOption {
  id: number
  sku: string
  name: string
  size: string | null
  color: string | null
  purchase_price: NumericValue
  stock: number
  category_name: string
  is_active: boolean
}

export interface PurchaseLinePayload {
  product_id: number
  quantity: number
  unit_cost: string
}

export interface PurchaseCreatePayload {
  supplier_id: number
  invoice_number: string | null
  purchase_date: string
  notes: string | null
  items: PurchaseLinePayload[]
}

export interface PurchaseConfirmPayload {
  initial_payment: string
  due_date: string | null
  payment_method: PaymentMethod | null
  payment_reference: string | null
}

export interface PurchaseItem {
  id: number
  product_id: number
  sku: string
  product_name: string
  size: string | null
  color: string | null
  quantity: number
  unit_cost: NumericValue
  line_total: NumericValue
}

export interface SupplierPayment {
  id: number
  account_payable_id: number
  registered_by: number
  registered_by_name: string
  amount: NumericValue
  payment_method: PaymentMethod
  reference: string | null
  paid_at: string
}

export interface AccountPayable {
  id: number
  purchase_id: number
  supplier_id: number
  supplier_name: string
  invoice_number: string | null
  total_amount: NumericValue
  paid_amount: NumericValue
  balance: NumericValue
  due_date: string | null
  status: PayableStatus
  is_overdue: boolean
  created_at: string
  updated_at: string
  payments: SupplierPayment[]
}

export interface Purchase {
  id: number
  supplier_id: number
  supplier_name: string
  created_by: number
  created_by_name: string
  invoice_number: string | null
  purchase_date: string
  notes: string | null
  status: PurchaseStatus
  subtotal: NumericValue
  total_amount: NumericValue
  confirmed_at: string | null
  created_at: string
  updated_at: string
  items: PurchaseItem[]
  account_payable: AccountPayable | null
}

export interface PurchaseListResponse {
  items: Purchase[]
  total: number
  offset: number
  limit: number
}

export interface AccountPayableListResponse {
  items: AccountPayable[]
  total: number
  offset: number
  limit: number
}

export interface PurchaseFilters {
  search?: string
  status?: PurchaseStatus
  supplier_id?: number
  date_from?: string
  date_to?: string
  offset?: number
  limit?: number
}

export interface PayableFilters {
  status?: PayableStatus
  supplier_id?: number
  overdue_only?: boolean
  offset?: number
  limit?: number
}

export interface SupplierPaymentPayload {
  amount: string
  payment_method: PaymentMethod
  reference: string | null
}
