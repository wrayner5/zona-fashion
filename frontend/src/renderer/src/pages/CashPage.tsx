import { useCallback, useEffect, useState, type FormEvent, type JSX } from 'react'
import axios from 'axios'
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Calculator,
  CheckCircle2,
  Clock3,
  History,
  LockKeyhole,
  RefreshCw,
  Wallet,
  X
} from 'lucide-react'

import { useAuth } from '../features/auth/AuthContext'
import {
  closeCashSession,
  getCashSession,
  getCurrentCashSession,
  listCashSessions,
  openCashSession,
  registerCashMovement
} from '../features/cash/cash.service'
import type {
  CashMovementType,
  CashSessionDetail,
  CashSessionSummary
} from '../features/cash/cash.types'

import '../features/cash/cash.css'

function money(value: string | number | null | undefined): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2
  }).format(Number(value) || 0)
}

function dateTime(value: string): string {
  return new Date(value).toLocaleString('es-CO')
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail.map((item: { msg?: string }) => item.msg ?? '').filter(Boolean).join(' ')
    }
    if (!error.response) return 'No se pudo conectar con FastAPI.'
    if (error.response.status === 401) return 'La sesión expiró. Ingresa nuevamente.'
    if (error.response.status === 403) return 'No tienes permisos para esta operación.'
    return `La API respondió con el código ${error.response.status}.`
  }
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

export function CashPage(): JSX.Element {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const [currentSession, setCurrentSession] = useState<CashSessionDetail | null>(null)
  const [history, setHistory] = useState<CashSessionSummary[]>([])
  const [selectedHistory, setSelectedHistory] = useState<CashSessionDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [openingAmount, setOpeningAmount] = useState('')
  const [openingNotes, setOpeningNotes] = useState('')
  const [movementType, setMovementType] = useState<CashMovementType>('IN')
  const [movementAmount, setMovementAmount] = useState('')
  const [movementDescription, setMovementDescription] = useState('')
  const [countedCash, setCountedCash] = useState('')
  const [closingNotes, setClosingNotes] = useState('')

  const loadCurrent = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError('')
    try {
      const result = await getCurrentCashSession()
      setCurrentSession(result)
      setCountedCash(result ? String(result.current_cash_balance) : '')
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadHistory = useCallback(async (): Promise<void> => {
    setLoadingHistory(true)
    try {
      const response = await listCashSessions(0, 20)
      setHistory(response.items)
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    void loadCurrent()
    void loadHistory()
  }, [loadCurrent, loadHistory])

  function showNotice(message: string): void {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 4500)
  }

  async function handleOpen(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    const amount = Number(openingAmount)
    if (!Number.isFinite(amount) || amount < 0) {
      setError('Ingresa un fondo inicial válido.')
      return
    }
    setSaving(true)
    try {
      const result = await openCashSession({
        opening_amount: amount.toFixed(2),
        ...(openingNotes.trim() ? { opening_notes: openingNotes.trim() } : {})
      })
      setCurrentSession(result)
      setCountedCash(String(result.current_cash_balance))
      setOpeningAmount('')
      setOpeningNotes('')
      showNotice('La caja se abrió correctamente.')
      await loadHistory()
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function handleMovement(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!currentSession) return
    setError('')
    const amount = Number(movementAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('El valor del movimiento debe ser mayor que cero.')
      return
    }
    if (movementDescription.trim().length < 3) {
      setError('Describe el motivo del movimiento.')
      return
    }
    setSaving(true)
    try {
      const result = await registerCashMovement({
        movement_type: movementType,
        amount: amount.toFixed(2),
        description: movementDescription.trim()
      })
      setCurrentSession(result)
      setCountedCash(String(result.current_cash_balance))
      setMovementAmount('')
      setMovementDescription('')
      showNotice(movementType === 'IN' ? 'Entrada de efectivo registrada.' : 'Salida de efectivo registrada.')
      await loadHistory()
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function handleClose(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!currentSession) return
    setError('')
    const amount = Number(countedCash)
    if (!Number.isFinite(amount) || amount < 0) {
      setError('Ingresa el efectivo contado en caja.')
      return
    }
    if (!window.confirm('¿Confirmas el cierre de esta caja? Después del cierre no podrás registrar más movimientos en esta sesión.')) {
      return
    }
    setSaving(true)
    try {
      const closed = await closeCashSession(currentSession.id, {
        counted_cash: amount.toFixed(2),
        ...(closingNotes.trim() ? { closing_notes: closingNotes.trim() } : {})
      })
      setSelectedHistory(closed)
      setCurrentSession(null)
      setClosingNotes('')
      showNotice(`Caja cerrada. Diferencia: ${money(closed.difference)}.`)
      await loadHistory()
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function openHistory(session: CashSessionSummary): Promise<void> {
    try {
      const detail = await getCashSession(session.id)
      setSelectedHistory(detail)
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    }
  }

  return (
    <div className="cash-page">
      <header className="cash-page-heading">
        <div>
          <span className="eyebrow">EFECTIVO Y ARQUEO DIARIO</span>
          <h1>Control de caja</h1>
          <p>Administra aperturas, movimientos de efectivo, arqueos y cierres por usuario.</p>
        </div>
        <div className="cash-user-chip">
          <span>{user?.full_name?.trim().charAt(0).toUpperCase() || 'ZF'}</span>
          <div><strong>{user?.full_name ?? 'Usuario'}</strong><small>{isAdmin ? 'Administrador' : 'Cajero'}</small></div>
        </div>
      </header>

      {notice && <div className="cash-notice" role="status"><CheckCircle2 size={16}/>{notice}</div>}
      {error && <div className="cash-error" role="alert"><strong>No se pudo completar la operación.</strong><span>{error}</span></div>}

      {loading ? (
        <div className="cash-empty-state"><span className="cash-spinner"/><strong>Consultando caja...</strong></div>
      ) : currentSession ? (
        <>
          <section className="cash-status-card">
            <div className="cash-status-card-heading">
              <div><span className="cash-live-dot"/> CAJA ABIERTA</div>
              <span>Sesión #{currentSession.id}</span>
            </div>
            <div className="cash-balance-main">
              <span>Efectivo esperado disponible</span>
              <strong>{money(currentSession.current_cash_balance)}</strong>
            </div>
            <div className="cash-stat-grid">
              <div><span>Fondo inicial</span><strong>{money(currentSession.opening_amount)}</strong></div>
              <div><span>Responsable</span><strong>{currentSession.user_full_name}</strong></div>
              <div><span>Apertura</span><strong>{dateTime(currentSession.opened_at)}</strong></div>
            </div>
          </section>

          <div className="cash-work-grid">
            <section className="cash-panel">
              <header className="cash-panel-heading"><div><h2>Registrar movimiento</h2><p>Solo entradas o salidas manuales de efectivo.</p></div><Wallet size={20}/></header>
              <form className="cash-form" onSubmit={(event) => void handleMovement(event)}>
                <label>Tipo de movimiento<select value={movementType} onChange={(event) => setMovementType(event.target.value as CashMovementType)}><option value="IN">Entrada de efectivo</option><option value="OUT">Salida de efectivo</option></select></label>
                <label>Valor (COP)<input type="number" min="0.01" step="0.01" value={movementAmount} onChange={(event) => setMovementAmount(event.target.value)} placeholder="Ej. 20000" required/></label>
                <label>Motivo<input type="text" minLength={3} maxLength={255} value={movementDescription} onChange={(event) => setMovementDescription(event.target.value)} placeholder="Ej. Compra de elementos de aseo" required/></label>
                <button className="cash-button cash-button-primary" type="submit" disabled={saving}><Wallet size={16}/>{saving ? 'Guardando...' : 'Registrar movimiento'}</button>
              </form>
            </section>

            <section className="cash-panel">
              <header className="cash-panel-heading"><div><h2>Arqueo y cierre</h2><p>Cuenta el efectivo físico antes de cerrar la jornada.</p></div><Calculator size={20}/></header>
              <div className="cash-closing-expected"><span>Saldo esperado por el sistema</span><strong>{money(currentSession.current_cash_balance)}</strong></div>
              <form className="cash-form" onSubmit={(event) => void handleClose(event)}>
                <label>Efectivo contado (COP)<input type="number" min="0" step="0.01" value={countedCash} onChange={(event) => setCountedCash(event.target.value)} placeholder="Valor contado" required/></label>
                <label>Observaciones del cierre<textarea rows={2} maxLength={2000} value={closingNotes} onChange={(event) => setClosingNotes(event.target.value)} placeholder="Novedades o diferencias encontradas..."/></label>
                <button className="cash-button cash-button-danger" type="submit" disabled={saving}><LockKeyhole size={16}/>{saving ? 'Cerrando...' : 'Realizar cierre de caja'}</button>
              </form>
            </section>
          </div>

          <section className="cash-panel cash-movements-panel">
            <header className="cash-panel-heading"><div><h2>Movimientos de esta caja</h2><p>Las ventas en efectivo aparecen automáticamente; los pagos electrónicos no aumentan este saldo.</p></div><button type="button" className="cash-icon-button" onClick={() => void loadCurrent()} aria-label="Actualizar caja"><RefreshCw size={16}/></button></header>
            <MovementList session={currentSession}/>
          </section>
        </>
      ) : (
        <section className="cash-open-card">
          <div className="cash-open-icon"><LockKeyhole size={26}/></div>
          <span className="eyebrow">SIN SESIÓN ABIERTA</span>
          <h2>Abre tu caja para comenzar</h2>
          <p>Registra el fondo inicial disponible. Las ventas pagadas con efectivo se sumarán automáticamente a esta caja.</p>
          <form className="cash-form cash-open-form" onSubmit={(event) => void handleOpen(event)}>
            <label>Fondo inicial (COP)<input type="number" min="0" step="0.01" value={openingAmount} onChange={(event) => setOpeningAmount(event.target.value)} placeholder="Ej. 100000" required/></label>
            <label>Observaciones de apertura (opcional)<textarea rows={2} maxLength={1000} value={openingNotes} onChange={(event) => setOpeningNotes(event.target.value)} placeholder="Notas de apertura..."/></label>
            <button className="cash-button cash-button-primary" type="submit" disabled={saving}><Wallet size={16}/>{saving ? 'Abriendo...' : 'Abrir caja'}</button>
          </form>
        </section>
      )}

      <section className="cash-panel cash-history-panel">
        <header className="cash-panel-heading"><div><h2>Historial de cajas</h2><p>{isAdmin ? 'Consulta las sesiones de todos los usuarios.' : 'Consulta tus aperturas y cierres anteriores.'}</p></div><button type="button" className="cash-icon-button" onClick={() => void loadHistory()} disabled={loadingHistory} aria-label="Actualizar historial"><RefreshCw size={16}/></button></header>
        {loadingHistory ? <div className="cash-empty-state"><span className="cash-spinner"/><strong>Cargando historial...</strong></div> : history.length === 0 ? <div className="cash-empty-state"><History size={25}/><strong>Aún no hay sesiones registradas</strong></div> : (
          <div className="cash-history-table-wrap"><table className="cash-history-table"><thead><tr><th>Responsable</th><th>Apertura</th><th>Fondo inicial</th><th>Estado</th><th>Saldo / Diferencia</th><th></th></tr></thead><tbody>
            {history.map((item) => <tr key={item.id}><td><strong>{item.user_full_name}</strong></td><td>{dateTime(item.opened_at)}</td><td>{money(item.opening_amount)}</td><td><span className={`cash-status cash-status-${item.status.toLowerCase()}`}>{item.status === 'OPEN' ? 'Abierta' : 'Cerrada'}</span></td><td>{item.status === 'OPEN' ? money(item.current_cash_balance) : money(item.difference)}</td><td><button type="button" className="cash-icon-button" aria-label={`Ver caja ${item.id}`} onClick={() => void openHistory(item)}><Clock3 size={16}/></button></td></tr>)}
          </tbody></table></div>
        )}
      </section>

      {selectedHistory && (
        <div className="cash-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedHistory(null) }}>
          <section className="cash-modal" role="dialog" aria-modal="true" aria-labelledby="cash-history-title">
            <header><div><span className="eyebrow">DETALLE DE SESIÓN</span><h2 id="cash-history-title">Caja #{selectedHistory.id}</h2></div><button type="button" className="cash-icon-button" onClick={() => setSelectedHistory(null)} aria-label="Cerrar detalle"><X size={18}/></button></header>
            <div className="cash-modal-summary">
              <div><span>Responsable</span><strong>{selectedHistory.user_full_name}</strong></div>
              <div><span>Fondo inicial</span><strong>{money(selectedHistory.opening_amount)}</strong></div>
              <div><span>Esperado al cierre</span><strong>{money(selectedHistory.closing_cash_expected ?? selectedHistory.current_cash_balance)}</strong></div>
              {selectedHistory.status === 'CLOSED' && <><div><span>Contado</span><strong>{money(selectedHistory.closing_cash_counted)}</strong></div><div><span>Diferencia</span><strong className={Number(selectedHistory.difference) < 0 ? 'cash-negative' : 'cash-positive'}>{money(selectedHistory.difference)}</strong></div></>}
            </div>
            <MovementList session={selectedHistory}/>
          </section>
        </div>
      )}
    </div>
  )
}

function MovementList({ session }: { session: CashSessionDetail }): JSX.Element {
  if (session.movements.length === 0) {
    return <div className="cash-empty-state"><Wallet size={24}/><strong>Sin movimientos registrados</strong></div>
  }
  return (
    <div className="cash-movement-list">
      {session.movements.map((movement) => (
        <div className="cash-movement-row" key={movement.id}>
          <div className={`cash-movement-icon cash-movement-${movement.movement_type.toLowerCase()}`}>
            {movement.movement_type === 'IN' ? <ArrowDownCircle size={18}/> : <ArrowUpCircle size={18}/>}
          </div>
          <div className="cash-movement-description"><strong>{movement.description}</strong><span>{movement.source === 'SALE' ? 'Venta en efectivo' : 'Movimiento manual'} · {dateTime(movement.created_at)} · {movement.registered_by_name}</span></div>
          <strong className={movement.movement_type === 'IN' ? 'cash-positive' : 'cash-negative'}>{movement.movement_type === 'IN' ? '+' : '−'}{money(movement.amount)}</strong>
        </div>
      ))}
    </div>
  )
}
