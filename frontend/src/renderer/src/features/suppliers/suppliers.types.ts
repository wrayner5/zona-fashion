export interface Supplier {
  id: number
  name: string
  tax_id: string | null
  contact_name: string | null
  phone: string | null
  email: string | null
  address: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface SupplierFilters {
  search?: string
  is_active?: boolean
  offset?: number
  limit?: number
}

export interface SupplierListResponse {
  items: Supplier[]
  total: number
  offset: number
  limit: number
}

export interface SupplierCreatePayload {
  name: string
  tax_id?: string | null
  contact_name?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  notes?: string | null
}

export type SupplierUpdatePayload = Partial<SupplierCreatePayload>

export interface SupplierStatusPayload {
  is_active: boolean
}
