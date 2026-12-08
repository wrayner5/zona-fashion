import { useCallback, useEffect, useState, type FormEvent, type JSX } from 'react'
import axios from 'axios'
import { ArrowRight, CheckCircle2, LoaderCircle, Plus, RefreshCw, Wallet } from 'lucide-react'

import { getCurrentCashSession } from '../features/cash/cash.service'
import type { CashSessionDetail } from '../features/cash/cash.types'
import { createExpense, getFinanceOverview, listExpenses } from '../features/finance/finance.service'
import type { Expense, FinanceOverview, FinancePaymentMethod } from '../features/finance/finance.types'
import type { ModuleKey } from '../types/navigation'

import '../features/business-modules.css'
import '../features/finance/finance-enhancements.css'

interface FinancePageProps {
  onNavigate: (module: ModuleKey) => void
}

const money = (value: string | number | null | undefined): string =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(Number(value) || 0)

const today = (): string => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const firstOfMonth = (): string => `${today().slice(0, 7)}-01`

const methodName: Record<FinancePaymentMethod, string> = {
  CASH: 'Efectivo',
  BANK_TRANSFER: 'Transferencia',
  NEQUI: 'Nequi',
  BANCOLOMBIA: 'Bancolombia',
  OTHER: 'Otro'
}

function errorText(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data as
      | { detail?: unknown; message?: unknown }
      | undefined
    const detail = responseData?.detail

    if (typeof detail === 'string' && detail.trim()) return detail
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item: { msg?: string }) => item.msg ?? '')
        .filter(Boolean)
      if (messages.length > 0) return messages.join(' ')
    }
    if (typeof responseData?.message === 'string' && responseData.message.trim()) {
      return responseData.message
    }
    if (!error.response) return 'No se pudo conectar con FastAPI. Comprueba que el servidor esté iniciado.'
    if (error.response.status === 401) return 'La sesión expiró. Ingresa nuevamente.'
    if (error.response.status === 403) return 'Tu usuario no tiene permisos para registrar gastos o consultar finanzas.'
    if (error.response.status === 409) {
      return 'El gasto no se pudo registrar porque la caja o el efectivo disponible cambiaron. Actualiza la caja e inténtalo nuevamente.'
    }
    return `La API respondió con el código ${error.response.status}.`
  }

  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

export function FinancePage({ onNavigate }: FinancePageProps): JSX.Element {
  const [dateFrom, setDateFrom] = useState(firstOfMonth())
  const [dateTo, setDateTo] = useState(today())
  const [overview, setOverview] = useState<FinanceOverview | null>(null)
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [totalExpenses, setTotalExpenses] = useState(0)

  const [loading, setLoading] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loadingCash, setLoadingCash] = useState(true)
  const [cashSession, setCashSession] = useState<CashSessionDetail | null>(null)

  const [error, setError] = useState('')
  const [cashError, setCashError] = useState('')
  const [notice, setNotice] = useState('')

  const [category, setCategory] = useState('Arriendo')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<FinancePaymentMethod>('CASH')
  const [expenseDate, setExpenseDate] = useState(today())

  const loadOverview = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError('')
    try {
      const summary = await getFinanceOverview(dateFrom, dateTo)
      setOverview(summary)
    } catch (requestError: unknown) {
      setOverview(null)
      setError(errorText(requestError))
    } finally {
      setLoading(false)
    }
  }, [dateFrom, dateTo])

  const loadHistory = useCallback(async (): Promise<void> => {
    setLoadingHistory(true)
    try {
      const response = await listExpenses(dateFrom, dateTo, 0, 50)
      setExpenses(response.items)
      setTotalExpenses(response.total)
    } catch (requestError: unknown) {
      setError(errorText(requestError))
    } finally {
      setLoadingHistory(false)
    }
  }, [dateFrom, dateTo])

  const loadCash = useCallback(async (): Promise<void> => {
    setLoadingCash(true)
    setCashError('')
    try {
      const session = await getCurrentCashSession()
      setCashSession(session)
    } catch (requestError: unknown) {
      setCashSession(null)
      setCashError(errorText(requestError))
    } finally {
      setLoadingCash(false)
    }
  }, [])

  useEffect(() => {
    void loadOverview()
    void loadHistory()
  }, [loadOverview, loadHistory])

  useEffect(() => {
    void loadCash()
  }, [loadCash])

  async function refreshPeriod(): Promise<void> {
    await Promise.all([loadOverview(), loadHistory(), loadCash()])
  }

  async function submitExpense(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    setNotice('')

    const numericAmount = Number(amount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('El valor del gasto debe ser mayor que cero.')
      return
    }
    if (description.trim().length < 3) {
      setError('La descripción debe tener al menos tres caracteres.')
      return
    }
    if (paymentMethod === 'CASH') {
      if (loadingCash) {
        setError('Espera a que se compruebe el estado de tu caja antes de registrar el gasto.')
        return
      }
      if (!cashSession) {
        setError('Debes abrir tu caja para registrar un gasto pagado en efectivo. También puedes seleccionar otro método de pago.')
        return
      }
      const availableCash = Number(cashSession.current_cash_balance) || 0
      if (numericAmount > availableCash) {
        setError(`El efectivo disponible en tu caja es ${money(availableCash)}. Reduce el valor o selecciona otro método de pago.`)
        return
      }
    }

    setSaving(true)
    try {
      await createExpense({
        category,
        description: description.trim(),
        amount: numericAmount.toFixed(2),
        payment_method: paymentMethod,
        expense_date: expenseDate
      })

      setDescription('')
      setAmount('')
      setNotice('El gasto quedó registrado correctamente. El historial y el resumen financiero se actualizaron.')

      // La escritura y las consultas de refresco se realizan por separado para no
      // confundir una lectura fallida con un gasto que no se haya guardado.
      await Promise.all([loadOverview(), loadHistory(), loadCash()])
    } catch (requestError: unknown) {
      setError(errorText(requestError))
    } finally {
      setSaving(false)
    }
  }

  const numericAmount = Number(amount) || 0
  const availableCash = cashSession ? Number(cashSession.current_cash_balance) || 0 : 0
  const cashSessionMissing = paymentMethod === 'CASH' && !loadingCash && !cashSession
  const cashInsufficient = paymentMethod === 'CASH' && Boolean(cashSession) && numericAmount > availableCash
  const cashFormBlocked = paymentMethod === 'CASH' && (loadingCash || !cashSession || cashInsufficient)

  const metrics: Array<[string, string, string]> = overview
    ? [
        ['Ingresos netos', money(overview.net_revenue), 'Ventas menos devoluciones'],
        ['Costo de mercancía', money(overview.cost_of_goods_sold), 'Costo de prendas vendidas'],
        ['Utilidad bruta', money(overview.gross_profit), 'Ingresos netos menos costo'],
        ['Gastos operativos', money(overview.expenses_total), 'Gastos registrados en el periodo'],
        ['Utilidad neta', money(overview.net_profit), 'Utilidad bruta menos gastos'],
        ['Compras confirmadas', money(overview.purchases_total), 'Valor recibido de proveedores'],
        ['Abonos a proveedores', money(overview.supplier_payments_total), 'Pagos registrados en el periodo'],
        ['Cuentas por pagar', money(overview.outstanding_payables), 'Saldo pendiente acumulado']
      ]
    : []

  return (
    <main className="ops-page">
      <header className="ops-heading">
        <div>
          <span className="ops-eyebrow">RESULTADO Y MOVIMIENTO ECONÓMICO</span>
          <h1>Finanzas</h1>
          <p>Consulta ingresos, costo de mercancía, pagos a proveedores, gastos y resultado del negocio.</p>
        </div>
      </header>

      {notice && <div className="ops-alert finance-success" role="status"><CheckCircle2 size={16} />{notice}</div>}
      {error && <div className="ops-alert ops-alert-error" role="alert">{error}</div>}

      <section className="ops-panel">
        <div className="ops-toolbar">
          <label className="ops-field">Desde<input type="date" value={dateFrom} max={dateTo} onChange={(event) => setDateFrom(event.target.value)} /></label>
          <label className="ops-field">Hasta<input type="date" value={dateTo} min={dateFrom} onChange={(event) => setDateTo(event.target.value)} /></label>
          <button type="button" className="ops-button" onClick={() => void refreshPeriod()} disabled={loading || loadingHistory || loadingCash}>
            <RefreshCw size={14} />Actualizar periodo
          </button>
        </div>

        {loading ? (
          <div className="ops-empty">Consultando información financiera...</div>
        ) : overview ? (
          <>
            <div className="ops-grid">
              {metrics.map(([label, value, metricDescription]) => (
                <article className="ops-metric" key={label}>
                  <span>{label}</span><strong>{value}</strong><small>{metricDescription}</small>
                </article>
              ))}
            </div>
            <div className="ops-summary-inline" style={{ marginTop: 14 }}>
              <span>Inventario disponible: {overview.inventory_units.toLocaleString('es-CO')} unidades · Valor a costo</span>
              <strong>{money(overview.inventory_cost_value)}</strong>
            </div>
          </>
        ) : (
          <div className="ops-empty">No se pudo cargar el resumen financiero.</div>
        )}
      </section>

      <section className="ops-panel">
        <header className="ops-panel-head">
          <div><h2>Registrar gasto operativo</h2><p>Los gastos pagados en efectivo se descuentan de la caja abierta del usuario.</p></div>
          <Wallet size={20} />
        </header>

        <form className="ops-form" onSubmit={(event) => void submitExpense(event)}>
          <label className="ops-field">Categoría
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option>Arriendo</option><option>Servicios públicos</option><option>Nómina</option><option>Transporte</option><option>Publicidad</option><option>Insumos</option><option>Mantenimiento</option><option>Impuestos</option><option>Otros</option>
            </select>
          </label>
          <label className="ops-field">Fecha del gasto<input type="date" value={expenseDate} onChange={(event) => setExpenseDate(event.target.value)} required /></label>
          <label className="ops-field">Valor (COP)<input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Ej. 85000" required /></label>
          <label className="ops-field">Método de pago
            <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as FinancePaymentMethod)}>
              <option value="CASH">Efectivo</option><option value="BANK_TRANSFER">Transferencia bancaria</option><option value="NEQUI">Nequi</option><option value="BANCOLOMBIA">Bancolombia</option><option value="OTHER">Otro</option>
            </select>
          </label>

          {paymentMethod === 'CASH' && (
            <div className="finance-cash-gate ops-field-full" role="status">
              {loadingCash ? (
                <><LoaderCircle className="finance-spin" size={18} /><div><strong>Comprobando tu caja...</strong><span>Estamos consultando si tienes una sesión abierta.</span></div></>
              ) : cashError ? (
                <><div><strong>No se pudo consultar la caja.</strong><span>{cashError}</span></div><button type="button" className="ops-button" onClick={() => void loadCash()}>Reintentar</button></>
              ) : cashSessionMissing ? (
                <><div><strong>Debes abrir tu caja para registrar un gasto pagado en efectivo.</strong><span>Abre una caja a tu nombre o selecciona transferencia, Nequi u otro método de pago.</span></div><button type="button" className="ops-button ops-button-primary" onClick={() => onNavigate('cash')}>Abrir caja <ArrowRight size={14} /></button></>
              ) : cashInsufficient ? (
                <><div><strong>Efectivo insuficiente en caja.</strong><span>Disponible: {money(availableCash)}. Reduce el valor del gasto o selecciona otro método de pago.</span></div><button type="button" className="ops-button" onClick={() => onNavigate('cash')}>Ver caja</button></>
              ) : (
                <><div><strong>Caja abierta</strong><span>Disponible para gastos en efectivo: {money(availableCash)}</span></div><button type="button" className="ops-button" onClick={() => void loadCash()}><RefreshCw size={14} />Actualizar caja</button></>
              )}
            </div>
          )}

          <label className="ops-field ops-field-full">Descripción
            <input minLength={3} maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe el gasto y su finalidad..." required />
          </label>
          <div className="ops-actions ops-field-full">
            <button type="submit" className="ops-button ops-button-primary" disabled={saving || cashFormBlocked || Boolean(cashError && paymentMethod === 'CASH')}>
              {saving ? <LoaderCircle className="finance-spin" size={15} /> : <Plus size={15} />}
              {saving ? 'Registrando...' : 'Registrar gasto'}
            </button>
            {paymentMethod === 'CASH' && !cashSession && !loadingCash && !cashError && <span className="finance-form-hint">También puedes elegir un método distinto de efectivo.</span>}
          </div>
        </form>
      </section>

      <section className="ops-panel">
        <header className="ops-panel-head">
          <div><h2>Historial de gastos</h2><p>{totalExpenses} gastos encontrados en el periodo seleccionado.</p></div>
          <button type="button" className="ops-button" onClick={() => void loadHistory()} disabled={loadingHistory || saving} aria-label="Actualizar historial de gastos">
            <RefreshCw size={14} className={loadingHistory ? 'finance-spin' : undefined} />
            {loadingHistory ? 'Actualizando...' : 'Actualizar'}
          </button>
        </header>

        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead><tr><th>FECHA</th><th>CATEGORÍA</th><th>DESCRIPCIÓN</th><th>MÉTODO</th><th>REGISTRÓ</th><th>VALOR</th></tr></thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{expense.expense_date}</td><td><span className="ops-tag">{expense.category}</span></td><td>{expense.description}</td><td>{methodName[expense.payment_method]}</td><td>{expense.registered_by_name}</td><td><strong>{money(expense.amount)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
          {loadingHistory && expenses.length === 0 && <div className="ops-empty">Consultando historial de gastos...</div>}
          {!loadingHistory && expenses.length === 0 && <div className="ops-empty">No hay gastos para las fechas seleccionadas.</div>}
        </div>
      </section>
    </main>
  )
}
