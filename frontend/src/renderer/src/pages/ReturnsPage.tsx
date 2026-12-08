import { useCallback, useEffect, useMemo, useState, type JSX } from 'react'
import axios from 'axios'
import {
  CheckCircle2,
  Info,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Wallet,
  X
} from 'lucide-react'

import {
  createSaleReturn,
  listSaleReturns,
  searchEligibleReturnSales
} from '../features/returns/returns.service'
import type {
  RefundMethod,
  ReturnSaleOption,
  SaleReturn
} from '../features/returns/returns.types'

import '../features/business-modules.css'
import '../features/returns/returns-confirmation.css'

const money = (value: string | number): string =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(Number(value) || 0)

const dateTime = (value: string): string => new Date(value).toLocaleString('es-CO')

const refundMethodLabels: Record<RefundMethod, string> = {
  CASH: 'Efectivo',
  NEQUI: 'Nequi',
  LLAVE: 'Llave',
  BANCOLOMBIA: 'Bancolombia',
  ADDI: 'Addi',
  SISTECREDITO: 'Sistecrédito',
  DATAPHONE: 'Datáfono'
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

    if (detail && typeof detail === 'object') {
      return JSON.stringify(detail)
    }

    if (typeof responseData?.message === 'string' && responseData.message.trim()) {
      return responseData.message
    }

    if (!error.response) {
      return 'No se pudo conectar con FastAPI. Comprueba que el servidor esté iniciado.'
    }

    if (error.response.status === 401) {
      return 'La sesión expiró. Cierra sesión e ingresa nuevamente.'
    }

    if (error.response.status === 403) {
      return 'Tu usuario no tiene permisos para registrar esta devolución.'
    }

    if (error.response.status === 409) {
      return 'La devolución no se pudo registrar porque la venta, las cantidades o el saldo de caja cambiaron. Actualiza la venta e inténtalo nuevamente.'
    }

    if (error.response.status >= 500) {
      return `FastAPI presentó un error interno (${error.response.status}). Revisa la terminal del backend para conocer el detalle.`
    }

    return `FastAPI respondió con el código ${error.response.status}.`
  }

  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

export function ReturnsPage(): JSX.Element {
  const [search, setSearch] = useState('')
  const [sales, setSales] = useState<ReturnSaleOption[]>([])
  const [selectedSaleId, setSelectedSaleId] = useState<number | null>(null)
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [reason, setReason] = useState('')
  const [refundMethod, setRefundMethod] = useState<RefundMethod>('CASH')
  const [restock, setRestock] = useState(true)
  const [history, setHistory] = useState<SaleReturn[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmationOpen, setConfirmationOpen] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const selectedSale = sales.find((sale) => sale.id === selectedSaleId) ?? null

  const selectedItems = useMemo(
    () => selectedSale?.items.filter((item) => (quantities[item.sale_item_id] || 0) > 0) ?? [],
    [selectedSale, quantities]
  )

  const selectedUnits = useMemo(
    () => selectedItems.reduce((sum, item) => sum + (quantities[item.sale_item_id] || 0), 0),
    [selectedItems, quantities]
  )

  const refundTotal = useMemo(
    () =>
      selectedSale?.items.reduce(
        (sum, item) =>
          sum + (quantities[item.sale_item_id] || 0) * Number(item.refund_unit_price),
        0
      ) ?? 0,
    [selectedSale, quantities]
  )

  const loadHistory = useCallback(async (): Promise<void> => {
    setLoadingHistory(true)
    try {
      const response = await listSaleReturns(0, 30)
      setHistory(response.items)
    } catch (requestError: unknown) {
      setError(errorText(requestError))
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  async function searchSales(): Promise<void> {
    setLoading(true)
    setError('')
    setNotice('')
    setSales([])
    setSelectedSaleId(null)
    setQuantities({})

    try {
      const result = await searchEligibleReturnSales(search)
      setSales(result)
      if (result.length > 0) {
        setSelectedSaleId(result[0].id)
      } else {
        setNotice('No se encontraron ventas con unidades disponibles para devolver.')
      }
    } catch (requestError: unknown) {
      setError(errorText(requestError))
    } finally {
      setLoading(false)
    }
  }

  function openConfirmation(): void {
    setError('')

    if (!selectedSale) {
      setError('Primero busca y selecciona una venta.')
      return
    }

    if (selectedItems.length === 0 || selectedUnits <= 0 || refundTotal <= 0) {
      setError('Selecciona al menos una unidad para devolver.')
      return
    }

    if (reason.trim().length < 3) {
      setError('Escribe un motivo de devolución de al menos tres caracteres.')
      return
    }

    const invalidQuantity = selectedItems.some((item) => {
      const quantity = quantities[item.sale_item_id] || 0
      return quantity < 1 || quantity > item.available_quantity
    })

    if (invalidQuantity) {
      setError('Una de las cantidades supera las unidades disponibles para devolver. Actualiza la venta e inténtalo nuevamente.')
      return
    }

    setConfirmationOpen(true)
  }

  async function saveReturn(): Promise<void> {
    if (!selectedSale || saving) return

    const items = selectedSale.items
      .map((item) => ({
        sale_item_id: item.sale_item_id,
        quantity: quantities[item.sale_item_id] || 0
      }))
      .filter((item) => item.quantity > 0)

    if (items.length === 0 || reason.trim().length < 3) {
      setError('Verifica las cantidades y el motivo de la devolución.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')

    try {
      const saved = await createSaleReturn({
        sale_id: selectedSale.id,
        reason: reason.trim(),
        refund_method: refundMethod,
        restock,
        items
      })

      setConfirmationOpen(false)
      setNotice(`Devolución #${saved.id} registrada correctamente por ${money(saved.refund_total)}.`)
      setReason('')
      setQuantities({})
      setSelectedSaleId(null)
      setSales([])
      await loadHistory()
    } catch (requestError: unknown) {
      // El diálogo permanece abierto para que el usuario vea el motivo real del rechazo.
      setError(errorText(requestError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="ops-page">
      <header className="ops-heading">
        <div>
          <span className="ops-eyebrow">POSVENTA Y CONTROL DE MERCANCÍA</span>
          <h1>Devoluciones</h1>
          <p>
            Registra devoluciones parciales o completas, controla el reembolso y decide si las
            prendas regresan a existencias.
          </p>
        </div>
      </header>

      {notice && (
        <div className="ops-alert" role="status">
          <CheckCircle2 size={15} style={{ verticalAlign: 'middle', marginRight: 7 }} />
          {notice}
        </div>
      )}
      {error && !confirmationOpen && (
        <div className="ops-alert ops-alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="ops-panel">
        <header className="ops-panel-head">
          <div>
            <h2>Registrar devolución</h2>
            <p>Busca una factura o número de venta. Solo aparecen unidades aún no devueltas.</p>
          </div>
          <RotateCcw size={21} />
        </header>

        <div className="ops-toolbar">
          <label className="ops-field" style={{ flex: 1 }}>
            Factura o número de venta
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ej. ZF-20261208 o 125"
              onKeyDown={(event) => {
                if (event.key === 'Enter') void searchSales()
              }}
            />
          </label>
          <button
            className="ops-button ops-button-primary"
            type="button"
            onClick={() => void searchSales()}
            disabled={loading}
          >
            <Search size={15} />
            {loading ? 'Buscando...' : 'Buscar venta'}
          </button>
        </div>

        {sales.length > 0 && (
          <label className="ops-field" style={{ maxWidth: 420, marginBottom: 14 }}>
            Venta seleccionada
            <select
              value={selectedSaleId ?? ''}
              onChange={(event) => {
                setSelectedSaleId(Number(event.target.value))
                setQuantities({})
              }}
            >
              {sales.map((sale) => (
                <option key={sale.id} value={sale.id}>
                  {sale.receipt_number} · {dateTime(sale.sold_at)} · {money(sale.total_amount)}
                </option>
              ))}
            </select>
          </label>
        )}

        {selectedSale ? (
          <>
            <div className="ops-return-lines">
              {selectedSale.items.map((item) => (
                <div className="ops-return-line" key={item.sale_item_id}>
                  <div>
                    <strong>
                      {item.product_name} · {item.sku}
                    </strong>
                    <small>
                      {[item.size, item.color].filter(Boolean).join(' / ') || 'Sin variante'} · Vendidas:{' '}
                      {item.sold_quantity} · Devueltas: {item.returned_quantity} · Disponibles:{' '}
                      {item.available_quantity}
                    </small>
                  </div>
                  <label className="ops-field">
                    Cantidad
                    <input
                      type="number"
                      min="0"
                      max={item.available_quantity}
                      step="1"
                      value={quantities[item.sale_item_id] ?? 0}
                      onChange={(event) =>
                        setQuantities((current) => ({
                          ...current,
                          [item.sale_item_id]: Math.min(
                            item.available_quantity,
                            Math.max(0, Number(event.target.value) || 0)
                          )
                        }))
                      }
                    />
                  </label>
                  <div className="ops-return-price">
                    <strong>{money(item.refund_unit_price)} / unidad</strong>
                    <small>
                      Reembolso máximo disponible:{' '}
                      {money(Number(item.refund_unit_price) * item.available_quantity)}
                    </small>
                  </div>
                </div>
              ))}
            </div>

            <div className="ops-form" style={{ marginTop: 16 }}>
              <label className="ops-field">
                Motivo de devolución
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  minLength={3}
                  maxLength={1000}
                  placeholder="Describe el motivo informado por el cliente..."
                />
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <label className="ops-field">
                  Método de reembolso
                  <select
                    value={refundMethod}
                    onChange={(event) => setRefundMethod(event.target.value as RefundMethod)}
                  >
                    <option value="CASH">Efectivo</option>
                    <option value="NEQUI">Nequi</option>
                    <option value="LLAVE">Llave</option>
                    <option value="BANCOLOMBIA">Bancolombia</option>
                    <option value="ADDI">Addi</option>
                    <option value="SISTECREDITO">Sistecrédito</option>
                    <option value="DATAPHONE">Datáfono</option>
                  </select>
                </label>
                <label className="ops-check">
                  <input
                    type="checkbox"
                    checked={restock}
                    onChange={(event) => setRestock(event.target.checked)}
                  />
                  Las prendas están aptas y regresan al inventario
                </label>
              </div>
            </div>

            <div className="ops-summary-inline" style={{ marginTop: 15 }}>
              <span>Importe calculado desde los precios netos de la venta original</span>
              <strong>{money(refundTotal)}</strong>
            </div>

            <div className="ops-actions" style={{ marginTop: 14 }}>
              <button
                className="ops-button ops-button-primary"
                type="button"
                onClick={openConfirmation}
                disabled={saving || refundTotal <= 0}
              >
                <RotateCcw size={15} />
                Revisar y confirmar devolución
              </button>
            </div>
          </>
        ) : (
          <div className="ops-empty">
            Busca una venta para consultar las prendas que aún pueden devolverse.
          </div>
        )}
      </section>

      <section className="ops-panel">
        <header className="ops-panel-head">
          <div>
            <h2>Historial de devoluciones</h2>
            <p>Registro de reembolsos y devoluciones de mercancía.</p>
          </div>
          <button
            type="button"
            className="ops-button"
            onClick={() => void loadHistory()}
            disabled={loadingHistory || saving}
            aria-label="Actualizar historial de devoluciones"
          >
            <RefreshCw size={14} className={loadingHistory ? 'returns-history-spin' : undefined} />
            {loadingHistory ? 'Actualizando...' : 'Actualizar'}
          </button>
        </header>

        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th>DEVOLUCIÓN</th>
                <th>FACTURA</th>
                <th>FECHA</th>
                <th>ARTÍCULOS</th>
                <th>REEMBOLSO</th>
                <th>MÉTODO</th>
                <th>REGISTRÓ</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>#{item.id}</strong>
                    <small style={{ display: 'block', color: '#9aa1aa', marginTop: 3 }}>
                      {item.reason}
                    </small>
                  </td>
                  <td>{item.receipt_number}</td>
                  <td>{dateTime(item.created_at)}</td>
                  <td>{item.items.reduce((sum, line) => sum + line.quantity, 0)} unidades</td>
                  <td>
                    <strong>{money(item.refund_total)}</strong>
                  </td>
                  <td>
                    <span className="ops-tag">{refundMethodLabels[item.refund_method]}</span>
                  </td>
                  <td>{item.registered_by_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {loadingHistory && history.length === 0 && (
            <div className="ops-empty">Consultando historial de devoluciones...</div>
          )}
          {!loadingHistory && history.length === 0 && (
            <div className="ops-empty">Todavía no hay devoluciones registradas.</div>
          )}
        </div>
      </section>

      {confirmationOpen && selectedSale && (
        <div
          className="returns-confirm-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setConfirmationOpen(false)
              setError('')
            }
          }}
        >
          <section
            className="returns-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="returns-confirm-title"
            aria-describedby="returns-confirm-description"
          >
            <header className="returns-confirm-heading">
              <div className="returns-confirm-icon">
                <ShieldCheck size={23} />
              </div>
              <button
                type="button"
                className="returns-confirm-close"
                aria-label="Cerrar confirmación"
                onClick={() => {
                  if (!saving) {
                    setConfirmationOpen(false)
                    setError('')
                  }
                }}
                disabled={saving}
              >
                <X size={18} />
              </button>
            </header>

            <div className="returns-confirm-content">
              <span className="ops-eyebrow">VALIDACIÓN DE POSVENTA</span>
              <h2 id="returns-confirm-title">Confirmar devolución</h2>
              <p id="returns-confirm-description">
                Revisa los datos. Al confirmar, se guardará la devolución y se aplicarán los
                movimientos correspondientes.
              </p>

              <div className="returns-confirm-sale">
                <span>Venta original</span>
                <strong>{selectedSale.receipt_number}</strong>
                <small>{dateTime(selectedSale.sold_at)}</small>
              </div>

              <div className="returns-confirm-stats">
                <div>
                  <span>Unidades</span>
                  <strong>{selectedUnits}</strong>
                </div>
                <div>
                  <span>Reembolso</span>
                  <strong>{money(refundTotal)}</strong>
                </div>
              </div>

              <div className="returns-confirm-details">
                <div>
                  <span>Método</span>
                  <strong>{refundMethodLabels[refundMethod]}</strong>
                </div>
                <div>
                  <span>Inventario</span>
                  <strong>{restock ? 'Regresan las prendas' : 'No se modifica el stock'}</strong>
                </div>
                <div>
                  <span>Motivo</span>
                  <strong>{reason.trim()}</strong>
                </div>
              </div>

              {refundMethod === 'CASH' ? (
                <div className="returns-confirm-info">
                  <Wallet size={17} />
                  <span>
                    El reembolso en efectivo requiere una caja abierta para tu usuario y saldo
                    suficiente. Si no se cumple, la API mostrará el motivo y no guardará la devolución.
                  </span>
                </div>
              ) : (
                <div className="returns-confirm-info">
                  <Info size={17} />
                  <span>
                    El reembolso se registrará con el método seleccionado. No se descontará efectivo
                    de la caja.
                  </span>
                </div>
              )}

              {error && (
                <div className="returns-confirm-error" role="alert">
                  <strong>No se pudo registrar la devolución.</strong>
                  <span>{error}</span>
                </div>
              )}
            </div>

            <footer className="returns-confirm-actions">
              <button
                type="button"
                className="returns-confirm-secondary"
                onClick={() => {
                  if (!saving) {
                    setConfirmationOpen(false)
                    setError('')
                  }
                }}
                disabled={saving}
              >
                Volver a revisar
              </button>
              <button
                type="button"
                className="returns-confirm-primary"
                onClick={() => void saveReturn()}
                disabled={saving}
              >
                {saving ? <LoaderCircle className="returns-confirm-spinner" size={17} /> : <CheckCircle2 size={17} />}
                {saving ? 'Registrando...' : 'Sí, registrar devolución'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </main>
  )
}
