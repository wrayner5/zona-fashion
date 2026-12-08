import { useCallback, useEffect, useMemo, useState, type JSX } from 'react'
import axios from 'axios'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  Minus,
  Package,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
  Wallet,
  X
} from 'lucide-react'

import { useAuth } from '../features/auth/AuthContext'
import {
  createSale,
  getSale,
  listSaleProducts,
  listSales
} from '../features/sales/sales.service'
import type {
  CartLine,
  PaymentDraft,
  PaymentMethod,
  ProductOption,
  Sale,
  SaleCreatePayload,
  SaleStatus
} from '../features/sales/sales.types'

import '../features/sales/sales.css'

const PAGE_SIZE = 10

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Efectivo' },
  { value: 'NEQUI', label: 'Nequi' },
  { value: 'LLAVE', label: 'Llave' },
  { value: 'BANCOLOMBIA', label: 'Bancolombia' },
  { value: 'ADDI', label: 'Addi' },
  { value: 'SISTECREDITO', label: 'Sistecrédito' },
  { value: 'DATAPHONE', label: 'Datáfono' }
]

type ActiveTab = 'pos' | 'history'

function money(value: number | string): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2
  }).format(Number(value) || 0)
}

function newPaymentDraft(amount = ''): PaymentDraft {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    payment_method: 'CASH',
    amount,
    received_amount: amount,
    reference: ''
  }
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail

    if (typeof detail === 'string') return detail

    if (Array.isArray(detail)) {
      return detail
        .map((item: { msg?: string }) => item.msg ?? '')
        .filter(Boolean)
        .join(' ')
    }

    if (!error.response) {
      return 'No se pudo conectar con FastAPI. Comprueba que el servidor esté iniciado.'
    }

    if (error.response.status === 401) {
      return 'La sesión expiró. Cierra sesión e ingresa nuevamente.'
    }

    if (error.response.status === 403) {
      return 'Tu usuario no tiene permisos para realizar esta operación.'
    }

    if (error.response.status === 409) {
      return String(detail || 'No hay existencias suficientes o el producto cambió de estado.')
    }

    return `La API respondió con el código ${error.response.status}.`
  }

  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

function paymentLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((item) => item.value === method)?.label ?? method
}

function ReceiptModal({
  sale,
  onClose,
  isAdmin
}: {
  sale: Sale | null
  onClose: () => void
  isAdmin: boolean
}): JSX.Element | null {
  if (!sale) return null

  return (
    <div
      className="sales-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="sales-receipt-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sales-receipt-title"
      >
        <header className="sales-receipt-actions">
          <span className="sales-receipt-success">
            <CheckCircle2 size={16} /> Venta registrada
          </span>
          <button
            type="button"
            className="sales-icon-button"
            onClick={onClose}
            aria-label="Cerrar comprobante"
          >
            <X size={19} />
          </button>
        </header>

        <div className="sales-receipt-paper" id="sales-print-receipt">
          <div className="sales-receipt-brand">
            <div className="sales-receipt-brand-icon"><Package size={22} /></div>
            <strong>ZONA FASHION</strong>
            <span>COMPROBANTE DE VENTA</span>
          </div>

          <div className="sales-receipt-number">
            <span id="sales-receipt-title">{sale.receipt_number}</span>
            <small>{new Date(sale.sold_at).toLocaleString('es-CO')}</small>
            <small>Atendió: {sale.sold_by_name}</small>
          </div>

          <div className="sales-receipt-items">
            {sale.items.map((item) => (
              <div className="sales-receipt-item" key={item.id}>
                <div>
                  <strong>{item.product_name}</strong>
                  <small>
                    {item.sku}
                    {item.size ? ` · Talla ${item.size}` : ''}
                    {item.color ? ` · ${item.color}` : ''}
                  </small>
                  <small>{item.quantity} × {money(item.unit_price)} (precio de venta)</small>
                  {Number(item.discount_per_unit) > 0 && (
                    <small>Descuento por unidad: −{money(item.discount_per_unit)}</small>
                  )}
                  {isAdmin && item.unit_cost != null && (
                    <small>Costo base de compra: {money(item.unit_cost)}</small>
                  )}
                  <small>Precio final por unidad: {money(item.net_unit_price)}</small>
                </div>
                <strong>{money(item.line_total)}</strong>
              </div>
            ))}
          </div>

          <div className="sales-receipt-breakdown">
            <div><span>Subtotal</span><strong>{money(sale.subtotal)}</strong></div>
            <div className="sales-receipt-discount">
              <span>Descuentos</span>
              <strong>−{money(sale.discount_total)}</strong>
            </div>
          </div>

          <div className="sales-receipt-total">
            <span>Total a pagar</span>
            <strong>{money(sale.total_amount)}</strong>
          </div>

          <div className="sales-receipt-payments">
            <strong>Medios de pago</strong>
            {sale.payments.map((payment) => (
              <div key={payment.id}>
                <span>{paymentLabel(payment.payment_method)}</span>
                <span>{money(payment.amount)}</span>
              </div>
            ))}
            {Number(sale.change_amount) > 0 && (
              <div className="sales-receipt-change">
                <span>Cambio</span>
                <strong>{money(sale.change_amount)}</strong>
              </div>
            )}
          </div>

          {sale.notes && <p className="sales-receipt-notes">Nota: {sale.notes}</p>}
          <p className="sales-receipt-thanks">¡Gracias por tu compra!</p>
        </div>

        <footer className="sales-receipt-footer">
          <button type="button" className="sales-button sales-button-secondary" onClick={onClose}>
            Cerrar
          </button>
          <button type="button" className="sales-button sales-button-primary" onClick={() => window.print()}>
            <Printer size={16} /> Imprimir comprobante
          </button>
        </footer>
      </section>
    </div>
  )
}

export function SalesPage(): JSX.Element {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [activeTab, setActiveTab] = useState<ActiveTab>('pos')

  const [products, setProducts] = useState<ProductOption[]>([])
  const [productSearch, setProductSearch] = useState('')
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [productTotal, setProductTotal] = useState(0)

  const [cart, setCart] = useState<CartLine[]>([])
  const [payments, setPayments] = useState<PaymentDraft[]>([newPaymentDraft()])
  const [paymentAmountEdited, setPaymentAmountEdited] = useState(false)
  const [notes, setNotes] = useState('')

  const [history, setHistory] = useState<Sale[]>([])
  const [historySearchInput, setHistorySearchInput] = useState('')
  const [historySearch, setHistorySearch] = useState('')
  const [historyStatus, setHistoryStatus] = useState<'ALL' | SaleStatus>('ALL')
  const [historyOffset, setHistoryOffset] = useState(0)
  const [historyTotal, setHistoryTotal] = useState(0)
  const [loadingHistory, setLoadingHistory] = useState(false)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null)

  // Subtotal antes de descuentos: utiliza el precio de venta editable de cada línea.
  const subtotal = useMemo(
    () => cart.reduce((sum, line) => sum + (Number(line.unit_price) || 0) * line.quantity, 0),
    [cart]
  )

  // El descuento se captura en pesos por unidad y se multiplica por la cantidad.
  const discountTotal = useMemo(
    () => cart.reduce((sum, line) => sum + (Number(line.discount_per_unit) || 0) * line.quantity, 0),
    [cart]
  )

  const totalAmount = Math.max(0, subtotal - discountTotal)

  const discountAllowed = payments.length > 0 && payments.every(
    (payment) => payment.payment_method === 'CASH'
  )

  const invalidPricingLine = useMemo(
    () => cart.find((line) => {
      const purchaseCost = line.product.purchase_price == null
        ? null
        : Math.max(0.01, Number(line.product.purchase_price))
      const minimum = isAdmin && purchaseCost != null ? purchaseCost : 0.01
      const unitPrice = Number(line.unit_price)
      const discount = Number(line.discount_per_unit)
      const netUnitPrice = unitPrice - discount
      return (
        !Number.isFinite(unitPrice) ||
        !Number.isFinite(discount) ||
        unitPrice < minimum ||
        discount < 0 ||
        (isAdmin && netUnitPrice < minimum)
      )
    }),
    [cart, isAdmin]
  )

  const itemCount = useMemo(
    () => cart.reduce((sum, line) => sum + line.quantity, 0),
    [cart]
  )

  const paymentApplied = useMemo(
    () => payments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0),
    [payments]
  )

  const paymentBalance = totalAmount - paymentApplied

  const changeDue = useMemo(
    () => payments.reduce((sum, payment) => {
      if (payment.payment_method !== 'CASH') return sum
      return sum + Math.max(0, (Number(payment.received_amount) || 0) - (Number(payment.amount) || 0))
    }, 0),
    [payments]
  )

  const loadProducts = useCallback(async (term: string): Promise<void> => {
    setLoadingProducts(true)
    setError('')

    try {
      const response = await listSaleProducts(term, 0, 100)
      setProducts(response.items)
      setProductTotal(response.total)
    } catch (requestError: unknown) {
      setProducts([])
      setProductTotal(0)
      setError(getErrorMessage(requestError))
    } finally {
      setLoadingProducts(false)
    }
  }, [])

  const loadHistory = useCallback(async (): Promise<void> => {
    setLoadingHistory(true)
    setError('')

    try {
      const response = await listSales({
        search: historySearch || undefined,
        status: historyStatus === 'ALL' ? undefined : historyStatus,
        offset: historyOffset,
        limit: PAGE_SIZE
      })
      setHistory(response.items)
      setHistoryTotal(response.total)
    } catch (requestError: unknown) {
      setHistory([])
      setHistoryTotal(0)
      setError(getErrorMessage(requestError))
    } finally {
      setLoadingHistory(false)
    }
  }, [historySearch, historyStatus, historyOffset])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadProducts(productSearch), 250)
    return () => window.clearTimeout(timer)
  }, [productSearch, loadProducts])

  useEffect(() => {
    if (activeTab === 'history') void loadHistory()
  }, [activeTab, loadHistory])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHistorySearch(historySearchInput)
      setHistoryOffset(0)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [historySearchInput])

  useEffect(() => {
    if (totalAmount === 0) {
      setPaymentAmountEdited(false)
      setPayments((current) => {
        if (current.length === 1 && current[0]) {
          return [{ ...current[0], amount: '', received_amount: '' }]
        }
        return [newPaymentDraft()]
      })
      return
    }

    if (paymentAmountEdited || payments.length !== 1) return

    const target = totalAmount.toFixed(2)
    setPayments((current) => {
      if (current.length !== 1 || !current[0]) return current
      return [{ ...current[0], amount: target, received_amount: target }]
    })
  }, [totalAmount, paymentAmountEdited, payments.length])

  function showNotice(message: string): void {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 4500)
  }

  function addToCart(product: ProductOption): void {
    setError('')
    const existing = cart.find((line) => line.product.id === product.id)

    if (existing && existing.quantity >= product.stock) {
      setError(`No hay más existencias disponibles de ${product.sku}.`)
      return
    }

    if (!existing && product.stock < 1) {
      setError(`La prenda ${product.sku} no tiene existencias disponibles.`)
      return
    }

    setCart((current) => {
      const lineAlreadyAdded = current.find((line) => line.product.id === product.id)
      if (lineAlreadyAdded) {
        return current.map((line) => line.product.id === product.id
          ? { ...line, quantity: line.quantity + 1 }
          : line)
      }
      return [...current, {
        product,
        quantity: 1,
        unit_price: Number(product.sale_price).toFixed(2),
        discount_per_unit: '0.00'
      }]
    })
  }

  function changeQuantity(productId: number, nextQuantity: number): void {
    setCart((current) => current.map((line) => {
      if (line.product.id !== productId) return line
      const safeQuantity = Math.min(line.product.stock, Math.max(1, Math.trunc(nextQuantity) || 1))
      return { ...line, quantity: safeQuantity }
    }))
  }

  function updateLinePrice(productId: number, unitPrice: string): void {
    setCart((current) => current.map((line) =>
      line.product.id === productId ? { ...line, unit_price: unitPrice } : line
    ))
  }

  function updateLineDiscount(productId: number, discountPerUnit: string): void {
    setCart((current) => current.map((line) =>
      line.product.id === productId
        ? { ...line, discount_per_unit: discountPerUnit }
        : line
    ))
  }

  function removeFromCart(productId: number): void {
    setCart((current) => current.filter((line) => line.product.id !== productId))
  }

  function updatePayment(key: string, changes: Partial<PaymentDraft>): void {
    if (changes.amount !== undefined) setPaymentAmountEdited(true)

    const nextPayments = payments.map((payment) => {
      if (payment.key !== key) return payment
      const next = { ...payment, ...changes }
      if (changes.payment_method && changes.payment_method !== 'CASH') {
        next.received_amount = next.amount
      }
      if (changes.amount !== undefined && Number(next.received_amount) <= Number(changes.amount)) {
        next.received_amount = changes.amount
      }
      return next
    })

    setPayments(nextPayments)

    if (nextPayments.some((payment) => payment.payment_method !== 'CASH')) {
      const hadDiscount = cart.some((line) => Number(line.discount_per_unit) > 0)
      if (hadDiscount) {
        setCart((current) => current.map((line) => ({ ...line, discount_per_unit: '0.00' })))
        showNotice('Los descuentos se retiraron porque la venta incluye un medio de pago distinto al efectivo.')
      }
    }
  }

  function addPaymentMethod(): void {
    if (payments.length >= 10) return
    const remaining = Math.max(0, totalAmount - paymentApplied)
    setPaymentAmountEdited(true)
    setPayments((current) => [...current, newPaymentDraft(remaining > 0 ? remaining.toFixed(2) : '')])
  }

  function removePaymentMethod(key: string): void {
    setPayments((current) => current.length > 1 ? current.filter((payment) => payment.key !== key) : current)
  }

  function resetSale(): void {
    setCart([])
    setPayments([newPaymentDraft()])
    setPaymentAmountEdited(false)
    setNotes('')
    setProductSearch('')
    void loadProducts('')
  }

  function clearCart(): void {
    setCart([])
    setPayments([newPaymentDraft()])
    setPaymentAmountEdited(false)
  }

  async function submitSale(): Promise<void> {
    setError('')

    if (cart.length === 0) {
      setError('Agrega al menos una prenda al carrito.')
      return
    }

    if (invalidPricingLine) {
      setError(
        isAdmin && invalidPricingLine.product.purchase_price != null
          ? `El precio final de ${invalidPricingLine.product.sku} no puede ser inferior al costo base de compra.`
          : `El precio ingresado para ${invalidPricingLine.product.sku} debe ser mayor que cero.`
      )
      return
    }

    if (discountTotal > 0 && !discountAllowed) {
      setError('Los descuentos solo se permiten cuando toda la venta se paga en efectivo.')
      return
    }

    if (payments.some((payment) => !Number.isFinite(Number(payment.amount)) || Number(payment.amount) <= 0)) {
      setError('Cada medio de pago debe tener un valor mayor que cero.')
      return
    }

    if (Math.abs(paymentApplied - totalAmount) > 0.009) {
      setError(`Los medios de pago deben sumar exactamente ${money(totalAmount)}.`)
      return
    }

    if (payments.some((payment) => payment.payment_method === 'CASH' && Number(payment.received_amount) < Number(payment.amount))) {
      setError('El efectivo recibido no puede ser inferior al valor aplicado.')
      return
    }

    setSaving(true)

    const payload: SaleCreatePayload = {
      items: cart.map((line) => ({
        product_id: line.product.id,
        quantity: line.quantity,
        unit_price: Number(line.unit_price).toFixed(2),
        discount_per_unit: Number(line.discount_per_unit).toFixed(2)
      })),
      payments: payments.map((payment) => ({
        payment_method: payment.payment_method,
        amount: Number(payment.amount).toFixed(2),
        ...(payment.payment_method === 'CASH'
          ? { received_amount: Number(payment.received_amount || payment.amount).toFixed(2) }
          : {}),
        ...(payment.reference.trim() ? { reference: payment.reference.trim() } : {})
      })),
      ...(notes.trim() ? { notes: notes.trim() } : {})
    }

    try {
      const sale = await createSale(payload)
      setReceiptSale(sale)
      showNotice(`Venta ${sale.receipt_number} registrada correctamente.`)
      resetSale()
    } catch (requestError: unknown) {
      await loadProducts(productSearch)
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function openSaleDetails(sale: Sale): Promise<void> {
    try {
      const completeSale = await getSale(sale.id)
      setReceiptSale(completeSale)
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    }
  }

  const historyPage = Math.floor(historyOffset / PAGE_SIZE) + 1
  const historyPages = Math.max(1, Math.ceil(historyTotal / PAGE_SIZE))

  return (
    <div className="sales-page">
      <header className="sales-page-heading">
        <div>
          <span className="eyebrow">VENTAS Y ATENCIÓN AL CLIENTE</span>
          <h1>Punto de venta</h1>
          <p>Registra ventas, combina medios de pago y controla las existencias en tiempo real.</p>
        </div>
        <div className="sales-user-chip">
          <span>{user?.full_name?.trim().charAt(0).toUpperCase() || 'ZF'}</span>
          <div><strong>{user?.full_name ?? 'Usuario'}</strong><small>{user?.role === 'ADMIN' ? 'Administrador' : 'Cajero'}</small></div>
        </div>
      </header>

      {notice && <div className="sales-notice" role="status"><CheckCircle2 size={17} />{notice}</div>}
      {error && <div className="sales-error" role="alert"><strong>No se pudo completar la operación.</strong><span>{error}</span></div>}

      <div className="sales-tabs" role="tablist" aria-label="Secciones del punto de venta">
        <button type="button" role="tab" aria-selected={activeTab === 'pos'} className={activeTab === 'pos' ? 'sales-tab sales-tab-active' : 'sales-tab'} onClick={() => setActiveTab('pos')}><ShoppingCart size={17} /> Nueva venta</button>
        <button type="button" role="tab" aria-selected={activeTab === 'history'} className={activeTab === 'history' ? 'sales-tab sales-tab-active' : 'sales-tab'} onClick={() => setActiveTab('history')}><History size={17} /> Historial de ventas</button>
      </div>

      {activeTab === 'pos' ? (
        <div className="sales-workspace">
          <section className="sales-products-panel">
            <header className="sales-section-heading">
              <div><h2>Seleccionar prendas</h2><p>{productTotal} productos activos encontrados</p></div>
              <button type="button" className="sales-icon-button" onClick={() => void loadProducts(productSearch)} disabled={loadingProducts} title="Actualizar productos" aria-label="Actualizar productos"><RefreshCw size={17} /></button>
            </header>

            <label className="sales-search"><Search size={18} /><input type="search" value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Buscar por nombre, SKU, talla o color..." aria-label="Buscar prendas" /></label>

            {loadingProducts ? (
              <div className="sales-state"><span className="sales-spinner" /><strong>Cargando inventario...</strong></div>
            ) : products.length === 0 ? (
              <div className="sales-state"><Package size={30} /><strong>No se encontraron prendas</strong><p>Prueba con otro nombre o código SKU.</p></div>
            ) : (
              <div className="sales-product-grid">
                {products.map((product) => {
                  const inCart = cart.find((line) => line.product.id === product.id)?.quantity ?? 0
                  const available = product.stock - inCart
                  return (
                    <article className={`sales-product-card ${available <= 0 ? 'sales-product-unavailable' : ''}`} key={product.id}>
                      <div className="sales-product-card-top"><span>{product.sku}</span><span className={available <= 3 ? 'sales-stock-low' : 'sales-stock-ok'}>{available} disp.</span></div>
                      <div className="sales-product-icon"><Package size={23} /></div>
                      <h3>{product.name}</h3>
                      <p>{[product.size ? `Talla ${product.size}` : '', product.color ?? ''].filter(Boolean).join(' · ') || product.category_name}</p>
                      <small className="sales-product-minimum-label">Precio sugerido de venta</small>
                      <strong className="sales-product-price">{money(product.sale_price)}</strong>
                      {isAdmin && product.purchase_price != null && (
                        <small className="sales-admin-cost-label">Costo base de compra: {money(product.purchase_price)}</small>
                      )}
                      <button type="button" className="sales-add-product" onClick={() => addToCart(product)} disabled={available <= 0}><Plus size={15} />Agregar</button>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          <aside className="sales-checkout-panel">
            <header className="sales-cart-heading"><div><h2><ShoppingCart size={19} /> Venta actual</h2><p>{itemCount} unidades · {cart.length} referencias</p></div><button type="button" className="sales-text-button" onClick={clearCart} disabled={cart.length === 0}>Vaciar</button></header>

            {cart.length === 0 ? (
              <div className="sales-cart-empty"><ShoppingCart size={31} /><strong>Tu carrito está vacío</strong><span>Selecciona prendas para comenzar la venta.</span></div>
            ) : (
              <div className="sales-cart-lines">
                {cart.map((line) => {
                  const purchaseCost = line.product.purchase_price == null
                    ? null
                    : Math.max(0.01, Number(line.product.purchase_price))
                  const minimumPrice = isAdmin && purchaseCost != null ? purchaseCost : 0.01
                  const unitPrice = Number(line.unit_price) || 0
                  const discountPerUnit = Number(line.discount_per_unit) || 0
                  const netUnitPrice = unitPrice - discountPerUnit
                  const lineInvalid =
                    unitPrice < 0.01 ||
                    discountPerUnit < 0 ||
                    (isAdmin && netUnitPrice < minimumPrice)
                  const maximumDiscount = purchaseCost == null
                    ? undefined
                    : Math.max(0, unitPrice - purchaseCost)

                  return (
                    <article className="sales-cart-line" key={line.product.id}>
                      <div className="sales-cart-line-header">
                        <div className="sales-cart-line-info">
                          <strong>{line.product.name}</strong>
                          <small>{line.product.sku} · {line.product.size ? `Talla ${line.product.size} · ` : ''}{line.product.color ?? ''}</small>
                          <span>Precio sugerido: {money(line.product.sale_price)} · Disponible: {line.product.stock}</span>
                          {isAdmin && purchaseCost != null && (
                            <span className="sales-admin-cost-label">Costo base de compra: {money(purchaseCost)}</span>
                          )}
                        </div>

                        <div className="sales-cart-line-actions">
                          <div className="sales-quantity-control">
                            <button type="button" onClick={() => changeQuantity(line.product.id, line.quantity - 1)} disabled={line.quantity <= 1} aria-label="Disminuir cantidad"><Minus size={13} /></button>
                            <span>{line.quantity}</span>
                            <button type="button" onClick={() => changeQuantity(line.product.id, line.quantity + 1)} disabled={line.quantity >= line.product.stock} aria-label="Aumentar cantidad"><Plus size={13} /></button>
                          </div>
                          <button type="button" className="sales-remove-line" onClick={() => removeFromCart(line.product.id)} aria-label={`Quitar ${line.product.name}`}><Trash2 size={15} /></button>
                        </div>
                      </div>

                      <div className="sales-cart-price-fields">
                        <label>
                          Precio de venta por unidad
                          <input
                            type="number"
                            min={minimumPrice}
                            step="1"
                            value={line.unit_price}
                            onChange={(event) => updateLinePrice(line.product.id, event.target.value)}
                            aria-label={`Precio de venta de ${line.product.name}`}
                          />
                        </label>
                        <label>
                          Descuento por unidad (COP)
                          <input
                            type="number"
                            min="0"
                            max={maximumDiscount}
                            step="1"
                            value={line.discount_per_unit}
                            disabled={!discountAllowed}
                            onChange={(event) => updateLineDiscount(line.product.id, event.target.value)}
                            aria-label={`Descuento por unidad de ${line.product.name}`}
                          />
                        </label>
                      </div>

                      <div className="sales-cart-line-footer">
                        {isAdmin && maximumDiscount != null ? (
                          <span>Máximo descuento por unidad: {money(maximumDiscount)}</span>
                        ) : (
                          <span>El precio final se valida en el servidor.</span>
                        )}
                        <strong className="sales-line-total">Total línea: {money(Math.max(0, netUnitPrice) * line.quantity)}</strong>
                      </div>

                      {lineInvalid && (
                        <p className="sales-price-validation">
                          {isAdmin
                            ? `El precio final no puede ser inferior al costo base de compra (${money(minimumPrice)}).`
                            : 'Revisa el precio ingresado. El servidor validará el costo mínimo autorizado.'}
                        </p>
                      )}
                    </article>
                  )
                })}
              </div>
            )}

            <div className="sales-subtotal-row"><span>Subtotal antes de descuentos</span><strong>{money(subtotal)}</strong></div>
            <div className="sales-discount-row"><span>Descuentos</span><strong>−{money(discountTotal)}</strong></div>
            <div className="sales-total-row"><span>Total a pagar</span><strong>{money(totalAmount)}</strong></div>

            <section className="sales-payments-section">
              <header><div><h3><Wallet size={17} /> Medios de pago</h3><p>Puedes combinar varios medios.</p></div><button type="button" className="sales-add-payment" onClick={addPaymentMethod} disabled={payments.length >= 10 || paymentApplied >= totalAmount}><Plus size={14} /> Agregar</button></header>

              {!discountAllowed && (
                <p className="sales-discount-policy" role="status">
                  Los descuentos solo están disponibles cuando todos los pagos son en efectivo.
                </p>
              )}

              {payments.map((payment, index) => (
                <div className="sales-payment-row" key={payment.key}>
                  <div className="sales-payment-row-heading"><strong>Pago {index + 1}</strong>{payments.length > 1 && <button type="button" onClick={() => removePaymentMethod(payment.key)} aria-label="Quitar medio de pago"><X size={14} /></button>}</div>
                  <label>Medio<select value={payment.payment_method} onChange={(event) => updatePayment(payment.key, { payment_method: event.target.value as PaymentMethod })}>{PAYMENT_METHODS.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}</select></label>
                  <div className="sales-payment-inputs">
                    <label>Valor aplicado<input type="number" min="0" step="100" value={payment.amount} onChange={(event) => updatePayment(payment.key, { amount: event.target.value })} placeholder="0" /></label>
                    {payment.payment_method === 'CASH' && <label>Recibido<input type="number" min="0" step="100" value={payment.received_amount} onChange={(event) => updatePayment(payment.key, { received_amount: event.target.value })} placeholder="0" /></label>}
                  </div>
                  {payment.payment_method !== 'CASH' && <label>Referencia (opcional)<input type="text" maxLength={100} value={payment.reference} onChange={(event) => updatePayment(payment.key, { reference: event.target.value })} placeholder="Código de aprobación" /></label>}
                </div>
              ))}

              <div className={`sales-payment-balance ${Math.abs(paymentBalance) < 0.009 ? 'sales-payment-balanced' : ''}`}><span>{paymentBalance >= 0 ? 'Pendiente por cubrir' : 'Excedente aplicado'}</span><strong>{money(Math.abs(paymentBalance))}</strong></div>
              {changeDue > 0 && <div className="sales-change-row"><span>Cambio a entregar</span><strong>{money(changeDue)}</strong></div>}
            </section>

            <label className="sales-notes-field">Nota de la venta (opcional)<textarea rows={2} maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Observaciones..." /></label>

            <button type="button" className="sales-checkout-button" onClick={() => void submitSale()} disabled={saving || cart.length === 0 || Boolean(invalidPricingLine) || Math.abs(paymentBalance) > 0.009}>
              {saving ? <><span className="sales-button-spinner" /> Registrando venta...</> : <><CheckCircle2 size={18} /> Confirmar venta</>}
            </button>
            <p className="sales-checkout-footnote">El servidor valida el costo mínimo autorizado y las existencias antes de registrar la venta. Los descuentos solo se aceptan en pagos exclusivamente en efectivo.</p>
          </aside>
        </div>
      ) : (
        <section className="sales-history-panel">
          <header className="sales-section-heading"><div><h2>Historial de ventas</h2><p>Consulta comprobantes y medios de pago registrados.</p></div><button type="button" className="sales-icon-button" onClick={() => void loadHistory()} disabled={loadingHistory} aria-label="Actualizar historial"><RefreshCw size={17} /></button></header>
          <div className="sales-history-toolbar">
            <label className="sales-search"><Search size={18} /><input type="search" value={historySearchInput} onChange={(event) => setHistorySearchInput(event.target.value)} placeholder="Buscar por comprobante, número o vendedor..." aria-label="Buscar ventas" /></label>
            <select className="sales-history-status" value={historyStatus} onChange={(event) => { setHistoryStatus(event.target.value as 'ALL' | SaleStatus); setHistoryOffset(0) }} aria-label="Filtrar por estado"><option value="ALL">Todos los estados</option><option value="COMPLETED">Completadas</option><option value="VOIDED">Anuladas</option></select>
          </div>

          {loadingHistory ? <div className="sales-state"><span className="sales-spinner" /><strong>Cargando ventas...</strong></div> : history.length === 0 ? <div className="sales-state"><Receipt size={30} /><strong>No hay ventas para mostrar</strong><p>Las ventas registradas aparecerán aquí.</p></div> : (
            <div className="sales-history-table-wrap"><table className="sales-history-table"><thead><tr><th>Comprobante</th><th>Fecha</th><th>Vendedor</th><th>Unidades</th><th>Total</th><th>Estado</th><th></th></tr></thead><tbody>
              {history.map((sale) => <tr key={sale.id} onClick={() => void openSaleDetails(sale)}><td><strong>{sale.receipt_number}</strong></td><td>{new Date(sale.sold_at).toLocaleString('es-CO')}</td><td>{sale.sold_by_name}</td><td>{sale.items.reduce((sum, item) => sum + item.quantity, 0)}</td><td className="sales-table-money">{money(sale.total_amount)}</td><td><span className={`sales-status sales-status-${sale.status.toLowerCase()}`}>{sale.status === 'COMPLETED' ? 'Completada' : 'Anulada'}</span></td><td><button type="button" className="sales-icon-button" aria-label="Ver comprobante" onClick={(event) => { event.stopPropagation(); void openSaleDetails(sale) }}><ChevronRight size={17} /></button></td></tr>)}
            </tbody></table></div>
          )}
          <footer className="sales-pagination"><span>{historyTotal} ventas encontradas</span><div><button type="button" onClick={() => setHistoryOffset((value) => Math.max(0, value - PAGE_SIZE))} disabled={historyOffset === 0 || loadingHistory}><ChevronLeft size={15} /> Anterior</button><span>Página {historyPage} de {historyPages}</span><button type="button" onClick={() => setHistoryOffset((value) => value + PAGE_SIZE)} disabled={historyOffset + PAGE_SIZE >= historyTotal || loadingHistory}>Siguiente <ChevronRight size={15} /></button></div></footer>
        </section>
      )}

      <ReceiptModal sale={receiptSale} isAdmin={isAdmin} onClose={() => setReceiptSale(null)} />
    </div>
  )
}
