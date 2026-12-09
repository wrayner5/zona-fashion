import { useEffect, useRef, useState, type FormEvent, type JSX, type KeyboardEvent } from 'react'
import axios from 'axios'
import { Bot, BrainCircuit, Check, CircleAlert, MessageCircle, RotateCcw, Send, Sparkles, UserRound, WandSparkles } from 'lucide-react'

import api from '../services/http/api'
import '../features/assistant/assistant.css'

type MessageRole = 'user' | 'assistant'
type InventoryStatus = 'NORMAL' | 'STOCK_BAJO' | 'AGOTADO'

interface AssistantInventoryItem {
  name: string
  sku: string
  size: string | null
  color: string | null
  stock: number
  min_stock: number
  status: InventoryStatus
}

interface AssistantInventorySnapshot {
  active_products: number
  total_units: number
  normal_stock: number
  low_stock: number
  out_of_stock: number
  items: AssistantInventoryItem[]
}

interface AssistantSalesProduct {
  name: string
  units: number
  total: string
}

interface AssistantSalesPeriod {
  sales_count: number
  total: string
  products: AssistantSalesProduct[]
}

interface AssistantSalesSnapshot {
  date_today: string
  month_label: string
  month_start: string
  month_end: string
  today: AssistantSalesPeriod
  month: AssistantSalesPeriod
}
interface AssistantPurchaseItem {
  sku: string
  product_name: string
  size: string | null
  color: string | null
  quantity: number
  unit_cost?: string
  line_total?: string
}

interface AssistantPurchaseRecord {
  id: number
  supplier_name: string
  invoice_number: string | null
  purchase_date: string
  status: string
  status_label: string
  items: AssistantPurchaseItem[]
  subtotal?: string
  total_amount?: string
}

interface AssistantPayableRecord {
  id: number
  purchase_id: number
  supplier_name: string
  invoice_number: string | null
  total_amount: string
  paid_amount: string
  balance: string
  due_date: string | null
  status: string
  overdue: boolean
}

interface AssistantPurchasesSnapshot {
  period_label: string
  period_start: string
  period_end: string
  total_purchases: number
  confirmed_purchases: number
  draft_purchases: number
  cancelled_purchases: number
  active_suppliers_count: number
  active_suppliers: string[]
  related_suppliers: string[]
  purchases: AssistantPurchaseRecord[]
  can_view_financials: boolean
  financials: null | {
    confirmed_total: string
    draft_total: string
    pending_payables_count: number
    pending_payables_balance: string
    overdue_payables_count: number
    payables: AssistantPayableRecord[]
  }
}
interface AssistantSupplierRecord {
  id: number
  name: string
  tax_id: string | null
  contact_name: string | null
  phone: string | null
  email: string | null
  address: string | null
  is_active: boolean
  purchase_count: number
  last_purchase_date: string | null
}

interface AssistantSupplierPurchaseItem {
  sku: string
  product_name: string
  size: string | null
  color: string | null
  quantity: number
  unit_cost?: string
  line_total?: string
}

interface AssistantSupplierPurchaseRecord {
  id: number
  supplier_name: string
  invoice_number: string | null
  purchase_date: string
  status: string
  status_label: string
  items: AssistantSupplierPurchaseItem[]
  total_amount?: string
}

interface AssistantSuppliersSnapshot {
  total_suppliers: number
  active_suppliers: number
  inactive_suppliers: number
  suppliers: AssistantSupplierRecord[]
  purchase_history: AssistantSupplierPurchaseRecord[]
  can_view_financials: boolean
  financials: null | {
    pending_payables_count: number
    pending_payables_balance: string
    overdue_payables_count: number
    payables: AssistantPayableRecord[]
  }
}

interface ChatMessage {
  role: MessageRole
  content: string
  inventory?: AssistantInventorySnapshot | null
  sales?: AssistantSalesSnapshot | null
  purchases?: AssistantPurchasesSnapshot | null
  suppliers?: AssistantSuppliersSnapshot | null
}

interface AssistantChatResponse {
  reply: string
  model: string
  data_timestamp: string
  inventory?: AssistantInventorySnapshot | null
  sales?: AssistantSalesSnapshot | null
  purchases?: AssistantPurchasesSnapshot | null
  suppliers?: AssistantSuppliersSnapshot | null
}

const suggestions = [
  '¿Qué prendas tienen el stock más bajo?',
  '¿Cómo van las ventas de hoy?',
  '¿Cuáles son las prendas más vendidas este mes?',
  'Dame un resumen del negocio de este mes.'
]

function errorText(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail.map((item: { msg?: string }) => item.msg ?? '').filter(Boolean).join(' ')
    }
    if (!error.response) return 'No se pudo conectar con ZONA FASHION. Comprueba que el backend esté iniciado.'
    if (error.response.status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.'
    if (error.response.status === 403) return 'Tu usuario no tiene permiso para utilizar el asistente.'
    return `La API respondió con el código ${error.response.status}.`
  }
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

function formatMoney(value: string): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2
  }).format(Number(value) || 0)
}
function inventoryStatusLabel(status: InventoryStatus): string {
  if (status === 'AGOTADO') return 'Agotado'
  if (status === 'STOCK_BAJO') return 'Stock bajo'
  return 'Normal'
}

export function AssistantPage(): JSX.Element {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastModel, setLastModel] = useState('')
  const [lastTimestamp, setLastTimestamp] = useState('')
  const conversationRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const container = conversationRef.current
    if (container) container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  async function sendMessage(rawMessage: string): Promise<void> {
    const content = rawMessage.trim()
    if (!content || loading) return

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content }]
    setMessages(nextMessages)
    setDraft('')
    setError('')
    setLoading(true)

    try {
      const response = await api.post<AssistantChatResponse>('/assistant/chat', {
        messages: nextMessages.slice(-4).map(({ role, content: messageContent }) => ({
          role,
          content: messageContent
        }))
      }, { timeout: 125_000 })
      setMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content: response.data.reply,
          inventory: response.data.inventory ?? null,
          sales: response.data.sales ?? null,
          purchases: response.data.purchases ?? null,
          suppliers: response.data.suppliers ?? null,
        }
      ])
      setLastModel(response.data.model)
      setLastTimestamp(response.data.data_timestamp)
    } catch (requestError: unknown) {
      setError(errorText(requestError))
    } finally {
      setLoading(false)
      textareaRef.current?.focus()
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    void sendMessage(draft)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void sendMessage(draft)
    }
  }

  function clearConversation(): void {
    if (loading) return
    setMessages([])
    setError('')
    setLastModel('')
    setLastTimestamp('')
    setDraft('')
    textareaRef.current?.focus()
  }

  return (
    <main className="assistant-page">
      <section className="assistant-heading">
        <div className="assistant-heading-copy">
          <span className="assistant-eyebrow"><Sparkles size={13} /> INTELIGENCIA ARTIFICIAL LOCAL</span>
          <h1>Asistente IA</h1>
          <p>Tu apoyo comercial para comprender los datos de ZONA FASHION y tomar mejores decisiones.</p>
        </div>
        <div className="assistant-local-status">
          <span className="assistant-status-dot" />
          <span><strong>IA local configurada</strong><small>Ollama · Qwen3.5 2B</small></span>
        </div>
      </section>

      <section className="assistant-workspace" aria-label="Conversación con el asistente">
        <header className="assistant-chat-header">
          <div className="assistant-chat-identity">
            <div className="assistant-avatar"><BrainCircuit size={21} /></div>
            <div><strong>Asistente comercial</strong><span><span className="assistant-status-dot" /> Servicio local de Ollama</span></div>
          </div>
          <button
            type="button"
            className="assistant-clear-button"
            onClick={clearConversation}
            disabled={loading || messages.length === 0}
          >
            <RotateCcw size={14} /> Nueva conversación
          </button>
        </header>

        <div className="assistant-conversation" ref={conversationRef} aria-live="polite">
          {messages.length === 0 ? (
            <div className="assistant-welcome">
              <div className="assistant-welcome-icon"><WandSparkles size={27} /></div>
              <span className="assistant-welcome-kicker">ZONA FASHION · ASISTENTE COMERCIAL</span>
              <h2>¿En qué puedo ayudarte hoy?</h2>
              <p>Puedo consultar los datos disponibles de inventario, ventas, compras, proveedores y, según tu rol, indicadores financieros.</p>
              <div className="assistant-suggestions">
                {suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => void sendMessage(suggestion)} disabled={loading}>
                    <MessageCircle size={15} />
                    <span>{suggestion}</span>
                    <Send size={13} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="assistant-message-list">
              {messages.map((message, index) => (
                <article className={`assistant-message assistant-message-${message.role}`} key={`${message.role}-${index}`}>
                  <div className="assistant-message-avatar">
                    {message.role === 'assistant' ? <Bot size={17} /> : <UserRound size={17} />}
                  </div>
                  <div className="assistant-message-content">
                    <span className="assistant-message-author">{message.role === 'assistant' ? 'Asistente ZONA FASHION' : 'Tú'}</span>
                    <p>{message.content}</p>
                    {message.inventory && (
                      <section className="assistant-inventory-result" aria-label="Inventario consultado directamente en PostgreSQL">
                        <div className="assistant-inventory-result-heading">
                          <strong>Inventario real de PostgreSQL</strong>
                          <span>Datos exactos del sistema</span>
                        </div>
                        <div className="assistant-inventory-summary">
                          <article><small>Prendas activas</small><strong>{message.inventory.active_products}</strong></article>
                          <article><small>Unidades</small><strong>{message.inventory.total_units.toLocaleString('es-CO')}</strong></article>
                          <article><small>Stock bajo</small><strong>{message.inventory.low_stock}</strong></article>
                          <article><small>Agotados</small><strong>{message.inventory.out_of_stock}</strong></article>
                        </div>
                        <div className="assistant-inventory-table-scroll">
                          <table className="assistant-inventory-table">
                            <thead>
                              <tr>
                                <th>Prenda</th>
                                <th>SKU</th>
                                <th>Talla</th>
                                <th>Color</th>
                                <th>Stock</th>
                                <th>Mínimo</th>
                                <th>Estado</th>
                              </tr>
                            </thead>
                            <tbody>
                              {message.inventory.items.map((item) => (
                                <tr key={`${item.sku}-${item.name}`}>
                                  <td><strong>{item.name}</strong></td>
                                  <td>{item.sku}</td>
                                  <td>{item.size || '—'}</td>
                                  <td>{item.color || '—'}</td>
                                  <td>{item.stock}</td>
                                  <td>{item.min_stock}</td>
                                  <td>
                                    <span className={`assistant-inventory-status assistant-inventory-status-${item.status.toLowerCase()}`}>
                                      {inventoryStatusLabel(item.status)}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {message.inventory.items.length === 0 && (
                            <div className="assistant-inventory-empty">No hay prendas activas registradas.</div>
                          )}
                        </div>
                        <small className="assistant-inventory-source">Los nombres, referencias, variantes y existencias de esta tabla los entrega FastAPI. Qwen no los genera.</small>
                      </section>
                    )}                    {message.sales && (
                      <section className="assistant-sales-result" aria-label="Ventas consultadas directamente en PostgreSQL">
                        <div className="assistant-sales-result-heading">
                          <strong>Ventas reales de PostgreSQL</strong>
                          <span>{message.sales.date_today} Â· {message.sales.month_label}</span>
                        </div>
                        <div className="assistant-sales-summary">
                          <article><small>Ventas de hoy</small><strong>{message.sales.today.sales_count}</strong></article>
                          <article><small>Total de hoy</small><strong>{formatMoney(message.sales.today.total)}</strong></article>
                          <article><small>Ventas del mes</small><strong>{message.sales.month.sales_count}</strong></article>
                          <article><small>Total del mes</small><strong>{formatMoney(message.sales.month.total)}</strong></article>
                        </div>
                        <div className="assistant-sales-period">
                          <strong>Hoy Â· {message.sales.date_today}</strong>
                          {message.sales.today.products.length > 0 ? (
                            <div className="assistant-sales-table-scroll">
                              <table className="assistant-sales-table">
                                <thead><tr><th>Producto</th><th>Unidades</th><th>Total vendido</th></tr></thead>
                                <tbody>{message.sales.today.products.map((item) => (
                                  <tr key={`today-${item.name}`}><td>{item.name}</td><td>{item.units}</td><td>{formatMoney(item.total)}</td></tr>
                                ))}</tbody>
                              </table>
                            </div>
                          ) : <p className="assistant-sales-empty">No hay ventas registradas hoy.</p>}
                        </div>
                        <div className="assistant-sales-period">
                          <strong>Mes actual Â· {message.sales.month_label}</strong>
                          <small>Periodo consultado: {message.sales.month_start} a {message.sales.month_end}</small>
                          {message.sales.month.products.length > 0 ? (
                            <div className="assistant-sales-table-scroll">
                              <table className="assistant-sales-table">
                                <thead><tr><th>Producto</th><th>Unidades</th><th>Total vendido</th></tr></thead>
                                <tbody>{message.sales.month.products.map((item) => (
                                  <tr key={`month-${item.name}`}><td>{item.name}</td><td>{item.units}</td><td>{formatMoney(item.total)}</td></tr>
                                ))}</tbody>
                              </table>
                            </div>
                          ) : <p className="assistant-sales-empty">No hay ventas registradas en este periodo.</p>}
                        </div>
                        <small className="assistant-sales-source">Fechas, cantidades e importes calculados por FastAPI desde PostgreSQL. Qwen no genera estos datos.</small>
                      </section>
                    )}
                    {message.purchases && (
                      <section className="assistant-purchases-result" aria-label="Compras consultadas directamente en PostgreSQL">
                        <div className="assistant-purchases-result-heading">
                          <strong>Compras reales de PostgreSQL</strong>
                          <span>{message.purchases.period_label} Â· {message.purchases.period_start} a {message.purchases.period_end}</span>
                        </div>
                        <div className="assistant-purchases-summary">
                          <article><small>Compras registradas</small><strong>{message.purchases.total_purchases}</strong></article>
                          <article><small>Confirmadas</small><strong>{message.purchases.confirmed_purchases}</strong></article>
                          <article><small>Pendientes</small><strong>{message.purchases.draft_purchases}</strong></article>
                          <article><small>Canceladas</small><strong>{message.purchases.cancelled_purchases}</strong></article>
                          <article><small>Proveedores activos</small><strong>{message.purchases.active_suppliers_count}</strong></article>
                        </div>
                        {message.purchases.can_view_financials && message.purchases.financials && (
                          <div className="assistant-purchases-summary assistant-purchases-financial-summary">
                            <article><small>Compras confirmadas</small><strong>{formatMoney(message.purchases.financials.confirmed_total)}</strong></article>
                            <article><small>Cuentas por pagar</small><strong>{formatMoney(message.purchases.financials.pending_payables_balance)}</strong></article>
                            <article><small>Cuentas pendientes</small><strong>{message.purchases.financials.pending_payables_count}</strong></article>
                            <article><small>Vencidas</small><strong>{message.purchases.financials.overdue_payables_count}</strong></article>
                          </div>
                        )}
                        <div className="assistant-purchases-period">
                          <strong>Proveedores relacionados</strong>
                          <p>{message.purchases.related_suppliers.length ? message.purchases.related_suppliers.join(' Â· ') : 'No hay compras relacionadas con proveedores en este periodo.'}</p>
                        </div>
                        <div className="assistant-purchases-table-scroll">
                          <table className="assistant-purchases-table">
                            <thead><tr><th>Fecha</th><th>Compra</th><th>Proveedor</th><th>Factura</th><th>Productos y cantidades</th><th>Estado</th>{message.purchases.can_view_financials && <th>Total</th>}</tr></thead>
                            <tbody>
                              {message.purchases.purchases.map((purchase) => (
                                <tr key={purchase.id}>
                                  <td>{purchase.purchase_date}</td>
                                  <td>#{purchase.id}</td>
                                  <td>{purchase.supplier_name}</td>
                                  <td>{purchase.invoice_number || 'â€”'}</td>
                                  <td>{purchase.items.map((item, index) => <div key={`${item.sku}-${index}`}>{item.product_name} ({item.sku}) Â· {item.quantity} un.</div>)}</td>
                                  <td><span className={`assistant-purchases-status assistant-purchases-status-${purchase.status.toLowerCase()}`}>{purchase.status_label}</span></td>
                                  {message.purchases?.can_view_financials && <td>{formatMoney(purchase.total_amount || '0')}</td>}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {message.purchases.purchases.length === 0 && <div className="assistant-sales-empty">No hay compras registradas en este periodo.</div>}
                        </div>
                        {message.purchases.can_view_financials && message.purchases.financials && (
                          <div className="assistant-purchases-payables">
                            <strong>Cuentas por pagar pendientes</strong>
                            {message.purchases.financials.payables.length ? (
                              <div className="assistant-purchases-table-scroll">
                                <table className="assistant-purchases-table">
                                  <thead><tr><th>Compra</th><th>Proveedor</th><th>Factura</th><th>Total</th><th>Abonado</th><th>Saldo</th><th>Vencimiento</th><th>Estado</th></tr></thead>
                                  <tbody>{message.purchases.financials.payables.map((payable) => (
                                    <tr key={payable.id}>
                                      <td>#{payable.purchase_id}</td><td>{payable.supplier_name}</td><td>{payable.invoice_number || 'â€”'}</td>
                                      <td>{formatMoney(payable.total_amount)}</td><td>{formatMoney(payable.paid_amount)}</td><td>{formatMoney(payable.balance)}</td><td>{payable.due_date || 'Sin fecha'}</td>
                                      <td>{payable.overdue ? 'Vencida' : payable.status}</td>
                                    </tr>
                                  ))}</tbody>
                                </table>
                              </div>
                            ) : <p className="assistant-sales-empty">No hay cuentas por pagar pendientes.</p>}
                          </div>
                        )}
                        <small className="assistant-purchases-source">Compras, proveedores, productos y cantidades consultados por FastAPI desde PostgreSQL. Los importes y saldos solo se entregan a ADMIN.</small>
                      </section>
                    )}
                    {message.suppliers && (
                      <section className="assistant-suppliers-result" aria-label="Proveedores consultados directamente en PostgreSQL">
                        <div className="assistant-suppliers-heading">
                          <strong>Directorio de proveedores de PostgreSQL</strong>
                          <span>Información real obtenida al enviar la consulta</span>
                        </div>
                        <div className="assistant-suppliers-summary">
                          <article><small>Proveedores registrados</small><strong>{message.suppliers.total_suppliers}</strong></article>
                          <article><small>Activos</small><strong>{message.suppliers.active_suppliers}</strong></article>
                          <article><small>Inactivos</small><strong>{message.suppliers.inactive_suppliers}</strong></article>
                          <article><small>Compras recientes</small><strong>{message.suppliers.purchase_history.length}</strong></article>
                        </div>
                        {message.suppliers.can_view_financials && message.suppliers.financials && (
                          <div className="assistant-suppliers-summary assistant-suppliers-financial-summary">
                            <article><small>Cuentas por pagar</small><strong>{formatMoney(message.suppliers.financials.pending_payables_balance)}</strong></article>
                            <article><small>Cuentas pendientes</small><strong>{message.suppliers.financials.pending_payables_count}</strong></article>
                            <article><small>Vencidas</small><strong>{message.suppliers.financials.overdue_payables_count}</strong></article>
                          </div>
                        )}

                        <div className="assistant-suppliers-block">
                          <strong>Proveedores registrados</strong>
                          <div className="assistant-suppliers-table-scroll">
                            <table className="assistant-suppliers-table">
                              <thead><tr><th>Proveedor</th><th>NIT</th><th>Contacto</th><th>Teléfono</th><th>Correo</th><th>Dirección</th><th>Compras</th><th>Última compra</th><th>Estado</th></tr></thead>
                              <tbody>
                                {message.suppliers.suppliers.map((supplier) => (
                                  <tr key={supplier.id}>
                                    <td>{supplier.name}</td>
                                    <td>{supplier.tax_id || 'No registrado'}</td>
                                    <td>{supplier.contact_name || 'No registrado'}</td>
                                    <td>{supplier.phone || 'No registrado'}</td>
                                    <td>{supplier.email || 'No registrado'}</td>
                                    <td>{supplier.address || 'No registrada'}</td>
                                    <td>{supplier.purchase_count}</td>
                                    <td>{supplier.last_purchase_date || 'Sin compras'}</td>
                                    <td><span className={supplier.is_active ? 'assistant-supplier-active' : 'assistant-supplier-inactive'}>{supplier.is_active ? 'Activo' : 'Inactivo'}</span></td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            {message.suppliers.suppliers.length === 0 && <p className="assistant-sales-empty">No hay proveedores registrados.</p>}
                          </div>
                        </div>

                        <div className="assistant-suppliers-block">
                          <strong>Historial de compras por proveedor</strong>
                          <div className="assistant-suppliers-table-scroll">
                            <table className="assistant-suppliers-table">
                              <thead><tr><th>Fecha</th><th>Compra</th><th>Proveedor</th><th>Factura</th><th>Prendas y cantidades</th><th>Estado</th>{message.suppliers.can_view_financials && <th>Total</th>}</tr></thead>
                              <tbody>
                                {message.suppliers.purchase_history.map((purchase) => (
                                  <tr key={purchase.id}>
                                    <td>{purchase.purchase_date}</td>
                                    <td>#{purchase.id}</td>
                                    <td>{purchase.supplier_name}</td>
                                    <td>{purchase.invoice_number || 'Sin factura'}</td>
                                    <td>{purchase.items.map((item) => `${item.product_name} (${item.sku}) x${item.quantity}`).join(', ') || 'Sin detalle'}</td>
                                    <td>{purchase.status_label}</td>
                                    {message.suppliers?.can_view_financials && <td>{formatMoney(purchase.total_amount || '0')}</td>}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            {message.suppliers.purchase_history.length === 0 && <p className="assistant-sales-empty">No hay compras registradas para los proveedores.</p>}
                          </div>
                        </div>

                        {message.suppliers.can_view_financials && message.suppliers.financials && (
                          <div className="assistant-suppliers-block">
                            <strong>Cuentas por pagar de proveedores</strong>
                            <div className="assistant-suppliers-table-scroll">
                              <table className="assistant-suppliers-table">
                                <thead><tr><th>Compra</th><th>Proveedor</th><th>Factura</th><th>Total</th><th>Abonado</th><th>Saldo</th><th>Vencimiento</th><th>Estado</th></tr></thead>
                                <tbody>
                                  {message.suppliers.financials.payables.map((payable) => (
                                    <tr key={payable.id}>
                                      <td>#{payable.purchase_id}</td>
                                      <td>{payable.supplier_name}</td>
                                      <td>{payable.invoice_number || 'Sin factura'}</td>
                                      <td>{formatMoney(payable.total_amount)}</td>
                                      <td>{formatMoney(payable.paid_amount)}</td>
                                      <td>{formatMoney(payable.balance)}</td>
                                      <td>{payable.due_date || 'Sin fecha'}</td>
                                      <td>{payable.overdue ? 'Vencida' : payable.status}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                              {message.suppliers.financials.payables.length === 0 && <p className="assistant-sales-empty">No hay cuentas por pagar pendientes.</p>}
                            </div>
                          </div>
                        )}
                        <small className="assistant-suppliers-source">Directorio e historial consultados por FastAPI desde PostgreSQL. Los importes y saldos solo se entregan a ADMIN.</small>
                      </section>
                    )}
                  </div>
                </article>
              ))}
              {loading && (
                <article className="assistant-message assistant-message-assistant">
                  <div className="assistant-message-avatar"><Bot size={17} /></div>
                  <div className="assistant-message-content">
                    <span className="assistant-message-author">Asistente ZONA FASHION</span>
                    <div className="assistant-typing"><span /><span /><span /> <small>Analizando la información...</small></div>
                  </div>
                </article>
              )}
            </div>
          )}
        </div>

        {error && <div className="assistant-error" role="alert"><CircleAlert size={16} />{error}</div>}

        <form className="assistant-composer" onSubmit={handleSubmit}>
          <label className="assistant-composer-label" htmlFor="assistant-prompt">Escribe tu pregunta</label>
          <div className="assistant-composer-box">
            <textarea
              ref={textareaRef}
              id="assistant-prompt"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Por ejemplo: ¿qué prendas debo reponer?"
              rows={2}
              maxLength={800}
              disabled={loading}
            />
            <button type="submit" className="assistant-send-button" disabled={loading || !draft.trim()} aria-label="Enviar pregunta">
              <Send size={17} />
            </button>
          </div>
          <div className="assistant-composer-footer">
            <span>Enter para enviar · Shift + Enter para nueva línea</span>
            <span>{draft.length}/800</span>
          </div>
        </form>
      </section>

      <footer className="assistant-disclaimer">
        <Check size={14} />
        <span>Consultas de solo lectura. Los datos se obtienen de PostgreSQL al enviar cada pregunta; la IA no registra ventas ni modifica inventario.</span>
        {lastModel && <small>{lastModel} · Datos consultados: {lastTimestamp}</small>}
      </footer>
    </main>
  )
}
