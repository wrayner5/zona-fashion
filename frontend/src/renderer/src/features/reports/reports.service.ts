import api from '../../services/http/api'
import type { ReportSummary } from './reports.types'

export async function getReportSummary(dateFrom: string, dateTo: string): Promise<ReportSummary> {
  const response = await api.get<ReportSummary>('/reports/summary', { params: { date_from: dateFrom, date_to: dateTo } })
  return response.data
}
