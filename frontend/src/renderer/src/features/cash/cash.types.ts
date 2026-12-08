export type CashSessionStatus = 'OPEN' | 'CLOSED'
export type CashMovementType = 'IN' | 'OUT'
export type CashMovementSource = 'SALE' | 'MANUAL'
export type CashMoney = string | number

export interface CashMovement {
  id: number
  cash_session_id: number
  registered_by: number
  registered_by_name: string
  sale_payment_id: number | null
  movement_type: CashMovementType
  source: CashMovementSource
  amount: CashMoney
  description: string
  created_at: string
}

export interface CashSessionSummary {
  id: number
  user_id: number
  user_full_name: string
  status: CashSessionStatus
  opening_amount: CashMoney
  opening_notes: string | null
  current_cash_balance: CashMoney
  closing_cash_expected: CashMoney | null
  closing_cash_counted: CashMoney | null
  difference: CashMoney | null
  closing_notes: string | null
  opened_at: string
  closed_at: string | null
}

export interface CashSessionDetail extends CashSessionSummary {
  movements: CashMovement[]
}

export interface CashSessionListResponse {
  items: CashSessionSummary[]
  total: number
  offset: number
  limit: number
}

export interface CashSessionOpenPayload {
  opening_amount: string
  opening_notes?: string
}

export interface CashManualMovementPayload {
  movement_type: CashMovementType
  amount: string
  description: string
}

export interface CashSessionClosePayload {
  counted_cash: string
  closing_notes?: string
}
