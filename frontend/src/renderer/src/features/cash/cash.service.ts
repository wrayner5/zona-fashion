import api from '../../services/http/api'

import type {
  CashManualMovementPayload,
  CashSessionClosePayload,
  CashSessionDetail,
  CashSessionListResponse,
  CashSessionOpenPayload
} from './cash.types'

export async function getCurrentCashSession(): Promise<CashSessionDetail | null> {
  const response = await api.get<CashSessionDetail | null>('/cash/current')
  return response.data
}

export async function openCashSession(
  payload: CashSessionOpenPayload
): Promise<CashSessionDetail> {
  const response = await api.post<CashSessionDetail>('/cash/open', payload)
  return response.data
}

export async function registerCashMovement(
  payload: CashManualMovementPayload
): Promise<CashSessionDetail> {
  const response = await api.post<CashSessionDetail>('/cash/movements', payload)
  return response.data
}

export async function listCashSessions(
  offset = 0,
  limit = 20
): Promise<CashSessionListResponse> {
  const response = await api.get<CashSessionListResponse>('/cash', {
    params: { offset, limit }
  })
  return response.data
}

export async function getCashSession(sessionId: number): Promise<CashSessionDetail> {
  const response = await api.get<CashSessionDetail>(`/cash/${sessionId}`)
  return response.data
}

export async function closeCashSession(
  sessionId: number,
  payload: CashSessionClosePayload
): Promise<CashSessionDetail> {
  const response = await api.post<CashSessionDetail>(`/cash/${sessionId}/close`, payload)
  return response.data
}
