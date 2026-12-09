import { useEffect, useState, type JSX } from 'react'
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'

import api from '../services/http/api'

interface SaleChartRecord {
  sold_at: string
  total_amount: number | string
}

interface SalesResponse {
  items: SaleChartRecord[]
  total: number
}

interface ProductCountResponse {
  total: number
}

interface SalesPoint {
  date: string
  label: string
  total: number
}

interface StockPoint {
  name: string
  value: number
  color: string
}

const COP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0
})

const STOCK_COLORS = {
  normal: '#65816F',
  low: '#B58F62',
  out: '#A76467'
}

function bogotaDateKey(value: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(value)

  const part = (type: string): string =>
    parts.find((item) => item.type === type)?.value ?? ''

  return `${part('year')}-${part('month')}-${part('day')}`
}

function buildDateRange(): SalesPoint[] {
  const [year, month, day] = bogotaDateKey(new Date()).split('-').map(Number)
  const end = new Date(Date.UTC(year, month - 1, day, 12))

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(end)
    date.setUTCDate(end.getUTCDate() - (6 - index))
    const key = date.toISOString().slice(0, 10)
    const label = new Intl.DateTimeFormat('es-CO', {
      weekday: 'short',
      timeZone: 'UTC'
    }).format(date).replace('.', '')

    return { date: key, label: label.charAt(0).toUpperCase() + label.slice(1), total: 0 }
  })
}

async function loadSales(from: string, to: string, signal: AbortSignal): Promise<SaleChartRecord[]> {
  const params = {
    status: 'COMPLETED',
    date_from: from,
    date_to: to,
    offset: 0,
    limit: 100
  }

  const firstPage = await api.get<SalesResponse>('/sales', { params, signal })
  const sales = [...firstPage.data.items]
  const pageCount = Math.ceil(firstPage.data.total / 100)

  if (pageCount > 1) {
    const remainingPages = await Promise.all(
      Array.from({ length: pageCount - 1 }, (_, index) =>
        api.get<SalesResponse>('/sales', {
          params: { ...params, offset: (index + 1) * 100 },
          signal
        })
      )
    )

    for (const page of remainingPages) sales.push(...page.data.items)
  }

  return sales
}

export function DashboardCharts(): JSX.Element {
  const [sales, setSales] = useState<SalesPoint[]>([])
  const [stock, setStock] = useState<StockPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadDashboardCharts(): Promise<void> {
      const dateRange = buildDateRange()
      const dateFrom = dateRange[0].date
      const dateTo = dateRange[dateRange.length - 1].date

      try {
        const [salesRows, availableResponse, lowResponse, outResponse] = await Promise.all([
          loadSales(dateFrom, dateTo, controller.signal),
          api.get<ProductCountResponse>('/inventory/products', {
            params: { is_active: true, stock_status: 'AVAILABLE', offset: 0, limit: 1 },
            signal: controller.signal
          }),
          api.get<ProductCountResponse>('/inventory/products', {
            params: { is_active: true, stock_status: 'LOW', offset: 0, limit: 1 },
            signal: controller.signal
          }),
          api.get<ProductCountResponse>('/inventory/products', {
            params: { is_active: true, stock_status: 'OUT', offset: 0, limit: 1 },
            signal: controller.signal
          })
        ])

        if (controller.signal.aborted) return

        const dailySales = new Map(dateRange.map((item) => [item.date, 0]))
        for (const sale of salesRows) {
          const key = bogotaDateKey(new Date(sale.sold_at))
          if (dailySales.has(key)) {
            dailySales.set(key, (dailySales.get(key) ?? 0) + Number(sale.total_amount || 0))
          }
        }

        setSales(dateRange.map((item) => ({
          ...item,
          total: dailySales.get(item.date) ?? 0
        })))

        const available = availableResponse.data.total
        const low = lowResponse.data.total
        const out = outResponse.data.total

        setStock([
          { name: 'Stock normal', value: Math.max(available - low, 0), color: STOCK_COLORS.normal },
          { name: 'Stock bajo', value: low, color: STOCK_COLORS.low },
          { name: 'Agotado', value: out, color: STOCK_COLORS.out }
        ])
      } catch {
        if (!controller.signal.aborted) {
          setError('No fue posible consultar las gráficas. Verifica la conexión con FastAPI e inténtalo de nuevo.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadDashboardCharts()
    return () => controller.abort()
  }, [])

  const salesTotal = sales.reduce((sum, item) => sum + item.total, 0)
  const stockTotal = stock.reduce((sum, item) => sum + item.value, 0)

  return (
    <section className="dashboard-charts-section" aria-label="Gráficas del negocio">
      <div className="dashboard-charts-heading">
        <div>
          <span className="eyebrow">RESUMEN VISUAL</span>
          <h3>Gráficas del negocio</h3>
        </div>
        <span className="dashboard-charts-period">Últimos 7 días · Datos de PostgreSQL</span>
      </div>

      {error ? (
        <div className="dashboard-charts-error" role="status">{error}</div>
      ) : (
        <div className="dashboard-charts-grid">
          <article className="dashboard-chart-card">
            <div className="dashboard-chart-card-heading">
              <div>
                <h4>Ventas por día</h4>
                <p>Total vendido durante los últimos siete días</p>
              </div>
              <strong>{loading ? 'Consultando…' : COP.format(salesTotal)}</strong>
            </div>

            <div className="dashboard-chart-line">
              {loading ? (
                <div className="dashboard-chart-placeholder">Consultando ventas reales…</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sales} margin={{ top: 12, right: 12, left: 4, bottom: 0 }}>
                    <CartesianGrid stroke="#EAE3DA" strokeDasharray="4 5" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#8B8177', fontSize: 11 }} />
                    <YAxis width={58} tickLine={false} axisLine={false} tick={{ fill: '#8B8177', fontSize: 10 }} tickFormatter={(value: number) => `$${Number(value) >= 1000000 ? `${(Number(value) / 1000000).toFixed(1)}M` : `${Math.round(Number(value) / 1000)}k`}`} />
                    <Tooltip
                      formatter={(value) => COP.format(Number(value ?? 0))}
                      contentStyle={{ border: '1px solid #E5DED4', borderRadius: 10, background: '#FFFEFC', color: '#302B27' }}
                      labelStyle={{ color: '#7C746B', fontSize: 11 }}
                    />
                    <Line type="monotone" dataKey="total" name="Ventas" stroke="#85515C" strokeWidth={3} dot={{ r: 3, fill: '#85515C', strokeWidth: 0 }} activeDot={{ r: 5, fill: '#B58F62', stroke: '#FFFEFC', strokeWidth: 2 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
            {!loading && salesTotal === 0 && <p className="dashboard-chart-empty">No hay ventas completadas en este periodo.</p>}
          </article>

          <article className="dashboard-chart-card">
            <div className="dashboard-chart-card-heading">
              <div>
                <h4>Estado del inventario</h4>
                <p>Prendas activas según sus existencias</p>
              </div>
              <strong>{loading ? 'Consultando…' : `${stockTotal} productos`}</strong>
            </div>

            <div className="dashboard-chart-stock">
              {loading ? (
                <div className="dashboard-chart-placeholder">Consultando inventario real…</div>
              ) : stockTotal === 0 ? (
                <div className="dashboard-chart-placeholder">No hay productos activos para mostrar.</div>
              ) : (
                <>
                  <div className="dashboard-stock-donut">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={stock} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="88%" paddingAngle={3} stroke="none">
                          {stock.map((item) => <Cell key={item.name} fill={item.color} />)}
                        </Pie>
                        <Tooltip contentStyle={{ border: '1px solid #E5DED4', borderRadius: 10, background: '#FFFEFC' }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="dashboard-stock-donut-total">
                      <strong>{stockTotal}</strong>
                      <span>prendas</span>
                    </div>
                  </div>
                  <div className="dashboard-stock-legend">
                    {stock.map((item) => (
                      <div className="dashboard-stock-legend-item" key={item.name}>
                        <span className="dashboard-stock-legend-dot" style={{ backgroundColor: item.color }} />
                        <span>{item.name}</span>
                        <strong>{item.value}</strong>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </article>
        </div>
      )}
    </section>
  )
}
