export type RefundMethod = 'CASH' | 'NEQUI' | 'LLAVE' | 'BANCOLOMBIA' | 'ADDI' | 'SISTECREDITO' | 'DATAPHONE'

export interface ReturnSaleItemOption {
  sale_item_id: number
  product_id: number
  sku: string
  product_name: string
  size: string | null
  color: string | null
  sold_quantity: number
  returned_quantity: number
  available_quantity: number
  refund_unit_price: string | number
}

export interface ReturnSaleOption {
  id: number
  receipt_number: string
  sold_at: string
  total_amount: string | number
  items: ReturnSaleItemOption[]
}

export interface SaleReturnItem {
  id: number
  sale_item_id: number
  product_id: number
  product_name: string
  sku: string
  quantity: number
  unit_refund: string | number
  line_total: string | number
  restocked: boolean
}

export interface SaleReturn {
  id: number
  sale_id: number
  receipt_number: string
  registered_by_name: string
  reason: string
  refund_method: RefundMethod
  refund_total: string | number
  created_at: string
  items: SaleReturnItem[]
}

export interface SaleReturnCreatePayload {
  sale_id: number
  reason: string
  refund_method: RefundMethod
  restock: boolean
  items: Array<{ sale_item_id: number; quantity: number }>
}

export interface SaleReturnListResponse {
  items: SaleReturn[]
  total: number
  offset: number
  limit: number
}
