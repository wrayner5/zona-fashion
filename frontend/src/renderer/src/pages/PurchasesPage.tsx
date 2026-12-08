
import { useCallback, useEffect, useState, type JSX } from 'react'
import axios from 'axios'

import {
  CalendarDays,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Wallet
} from 'lucide-react'

import { AppButton } from '../components/atoms/AppButton'
import { TextInput } from '../components/atoms/TextInput'

import { PurchaseDraftModal } from '../components/organisms/PurchaseDraftModal'
import { ConfirmPurchaseModal } from '../components/organisms/ConfirmPurchaseModal'
import { PurchaseDetailsModal } from '../components/organisms/PurchaseDetailsModal'
import { PurchasesTable } from '../components/organisms/PurchasesTable'
import { PayablesTable } from '../components/organisms/PayablesTable'
import { SupplierPaymentModal } from '../components/organisms/SupplierPaymentModal'

import { useAuth } from '../features/auth/AuthContext'

import {
  cancelPurchaseDraft,
  confirmPurchase,
  createPurchaseDraft,
  listAccountsPayable,
  listActiveProducts,
  listActiveSuppliers,
  listPurchases,
  registerSupplierPayment
} from '../features/purchases/purchases.service'

import type {
  AccountPayable,
  PayableStatus,
  ProductOption,
  Purchase,
  PurchaseConfirmPayload,
  PurchaseCreatePayload,
  PurchaseStatus,
  SupplierOption,
  SupplierPaymentPayload
} from '../features/purchases/purchases.types'

import '../features/purchases/purchases.css'

const PAGE_SIZE = 10

type ActiveTab = 'purchases' | 'payables'
type PurchaseStatusFilter = 'ALL' | PurchaseStatus
type PayableStatusFilter = 'ALL' | PayableStatus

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
      return 'Tu rol no tiene permisos para realizar esta operación.'
    }

    if (error.response.status === 409) {
      return String(
        detail ||
          'La operación entra en conflicto con el estado actual del registro.'
      )
    }

    return `La API respondió con el código ${error.response.status}.`
  }

  return error instanceof Error
    ? error.message
    : 'Ocurrió un error inesperado.'
}

export function PurchasesPage(): JSX.Element {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const [activeTab, setActiveTab] = useState<ActiveTab>('purchases')

  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [payables, setPayables] = useState<AccountPayable[]>([])

  const [purchaseTotal, setPurchaseTotal] = useState(0)
  const [payableTotal, setPayableTotal] = useState(0)

  const [loadingPurchases, setLoadingPurchases] = useState(true)
  const [loadingPayables, setLoadingPayables] = useState(false)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  const [purchaseStatus, setPurchaseStatus] =
    useState<PurchaseStatusFilter>('ALL')

  const [payableStatus, setPayableStatus] =
    useState<PayableStatusFilter>('ALL')

  const [overdueOnly, setOverdueOnly] = useState(false)
  const [offset, setOffset] = useState(0)

  const [draftOpen, setDraftOpen] = useState(false)
  const [confirmTarget, setConfirmTarget] = useState<Purchase | null>(null)
  const [detailsTarget, setDetailsTarget] = useState<Purchase | null>(null)
  const [paymentTarget, setPaymentTarget] = useState<AccountPayable | null>(null)

  const [suppliers, setSuppliers] = useState<SupplierOption[]>([])
  const [products, setProducts] = useState<ProductOption[]>([])
  const [loadingOptions, setLoadingOptions] = useState(false)

  const loadPurchases = useCallback(async (): Promise<void> => {
    setLoadingPurchases(true)
    setError('')

    try {
      const response = await listPurchases({
        search: search.trim() || undefined,
        status: purchaseStatus === 'ALL' ? undefined : purchaseStatus,
        offset,
        limit: PAGE_SIZE
      })

      setPurchases(response.items)
      setPurchaseTotal(response.total)
    } catch (requestError: unknown) {
      setPurchases([])
      setPurchaseTotal(0)
      setError(getErrorMessage(requestError))
    } finally {
      setLoadingPurchases(false)
    }
  }, [search, purchaseStatus, offset])

  const loadPayables = useCallback(async (): Promise<void> => {
    setLoadingPayables(true)
    setError('')

    try {
      const response = await listAccountsPayable({
        status: payableStatus === 'ALL' ? undefined : payableStatus,
        overdue_only: overdueOnly,
        offset,
        limit: PAGE_SIZE
      })

      setPayables(response.items)
      setPayableTotal(response.total)
    } catch (requestError: unknown) {
      setPayables([])
      setPayableTotal(0)
      setError(getErrorMessage(requestError))
    } finally {
      setLoadingPayables(false)
    }
  }, [payableStatus, overdueOnly, offset])

  useEffect(() => {
    if (activeTab === 'purchases') {
      void loadPurchases()
    }
  }, [activeTab, loadPurchases])

  useEffect(() => {
    if (activeTab === 'payables') {
      void loadPayables()
    }
  }, [activeTab, loadPayables])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput)
      setOffset(0)
    }, 300)

    return () => window.clearTimeout(timeout)
  }, [searchInput])

  function showNotice(message: string): void {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 4500)
  }

  async function openDraftForm(): Promise<void> {
    setError('')
    setLoadingOptions(true)

    try {
      const [supplierOptions, productOptions] = await Promise.all([
        listActiveSuppliers(),
        listActiveProducts()
      ])

      setSuppliers(supplierOptions)
      setProducts(productOptions)

      if (supplierOptions.length === 0) {
        setError('Primero registra y activa al menos un proveedor.')
        return
      }

      if (productOptions.length === 0) {
        setError('Primero registra y activa al menos una prenda en Inventario.')
        return
      }

      setDraftOpen(true)
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    } finally {
      setLoadingOptions(false)
    }
  }

  async function handleCreateDraft(
    payload: PurchaseCreatePayload
  ): Promise<void> {
    try {
      const created = await createPurchaseDraft(payload)

      setDraftOpen(false)

      showNotice(
        `Se guardó el borrador de compra #${created.id}. Confírmalo para ingresar las unidades al inventario.`
      )

      setConfirmTarget(created)

      await loadPurchases()
    } catch (requestError: unknown) {
      throw new Error(getErrorMessage(requestError))
    }
  }

  async function handleConfirmPurchase(
    payload: PurchaseConfirmPayload
  ): Promise<void> {
    if (!confirmTarget) return

    try {
      const confirmed = await confirmPurchase(confirmTarget.id, payload)

      setConfirmTarget(null)

      showNotice(
        `La compra #${confirmed.id} se confirmó y sus existencias se ingresaron al inventario.`
      )

      await Promise.all([loadPurchases(), loadPayables()])
    } catch (requestError: unknown) {
      throw new Error(getErrorMessage(requestError))
    }
  }

  async function handleCancelDraft(purchase: Purchase): Promise<void> {
    if (
      !window.confirm(
        `¿Deseas cancelar el borrador de compra #${purchase.id}? No se modificarán las existencias.`
      )
    ) {
      return
    }

    try {
      await cancelPurchaseDraft(purchase.id)

      showNotice(`El borrador #${purchase.id} fue cancelado.`)

      await loadPurchases()
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    }
  }

  async function handleSavePayment(
    payload: SupplierPaymentPayload
  ): Promise<void> {
    if (!paymentTarget) return

    try {
      await registerSupplierPayment(paymentTarget.id, payload)

      setPaymentTarget(null)

      showNotice(
        'El abono se registró y el saldo pendiente fue actualizado.'
      )

      await loadPayables()
    } catch (requestError: unknown) {
      throw new Error(getErrorMessage(requestError))
    }
  }

  const currentTotal =
    activeTab === 'purchases' ? purchaseTotal : payableTotal

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1

  const totalPages = Math.max(1, Math.ceil(currentTotal / PAGE_SIZE))

  const rangeStart = currentTotal === 0 ? 0 : offset + 1
  const rangeEnd = Math.min(offset + PAGE_SIZE, currentTotal)

  return (
    <main className="purchases-page">
      <header className="purchases-page-heading">
        <div>
          <span className="eyebrow">
            ABASTECIMIENTO Y CONTROL DE DEUDAS
          </span>

          <h1>Compras</h1>

          <p>
            Registra compras de mercancía, ingresa existencias y controla
            las cuentas por pagar.
          </p>
        </div>
      </header>

      {notice && (
        <div className="purchases-notice" role="status">
          {notice}
        </div>
      )}

      {error && (
        <div className="purchases-error" role="alert">
          <strong>No se pudo completar la operación.</strong>
          <span>{error}</span>
        </div>
      )}

      <div
        className="purchases-tabs"
        role="tablist"
        aria-label="Secciones de compras"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'purchases'}
          className={
            activeTab === 'purchases'
              ? 'purchases-tab purchases-tab-active'
              : 'purchases-tab'
          }
          onClick={() => {
            setOffset(0)
            setActiveTab('purchases')
          }}
        >
          <FileText size={17} />
          Compras
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'payables'}
          className={
            activeTab === 'payables'
              ? 'purchases-tab purchases-tab-active'
              : 'purchases-tab'
          }
          onClick={() => {
            setOffset(0)
            setActiveTab('payables')
          }}
        >
          <Wallet size={17} />
          Cuentas por pagar
        </button>
      </div>

      {activeTab === 'purchases' ? (
        <>
          <div className="purchases-summary-row">
            <section className="purchases-summary">
              <div className="purchases-summary-icon">
                <FileText size={23} />
              </div>

              <div>
                <span>Compras encontradas</span>
                <strong>{purchaseTotal}</strong>
              </div>

              <button
                type="button"
                className="purchases-refresh"
                onClick={() => void loadPurchases()}
                disabled={loadingPurchases}
                aria-label="Actualizar compras"
                title="Actualizar compras"
              >
                <RefreshCw size={17} />
              </button>
            </section>

            {isAdmin && (
              <AppButton
                type="button"
                onClick={() => void openDraftForm()}
                loading={loadingOptions}
              >
                <Plus size={17} />
                Nueva compra
              </AppButton>
            )}
          </div>

          <section className="purchases-panel">
            <header className="purchases-panel-heading">
              <div>
                <h2>Historial de compras</h2>
                <p>
                  Los borradores no modifican existencias; la confirmación
                  registra la entrada en inventario.
                </p>
              </div>

              <span className="purchases-panel-count">
                {purchaseTotal} registros
              </span>
            </header>

            <div className="purchases-toolbar">
              <label className="purchases-search">
                <Search size={17} />

                <TextInput
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Buscar por proveedor o factura..."
                  aria-label="Buscar compras"
                />
              </label>

              <div className="purchases-filter">
                <label htmlFor="purchase-status-filter">Estado</label>

                <select
                  id="purchase-status-filter"
                  className="purchases-select"
                  value={purchaseStatus}
                  onChange={(event) => {
                    setPurchaseStatus(
                      event.target.value as PurchaseStatusFilter
                    )
                    setOffset(0)
                  }}
                >
                  <option value="ALL">Todos</option>
                  <option value="DRAFT">Borradores</option>
                  <option value="CONFIRMED">Confirmadas</option>
                  <option value="CANCELLED">Canceladas</option>
                </select>
              </div>
            </div>

            <PurchasesTable
              purchases={purchases}
              loading={loadingPurchases}
              isAdmin={Boolean(isAdmin)}
              onView={setDetailsTarget}
              onConfirm={setConfirmTarget}
              onCancel={(purchase) => void handleCancelDraft(purchase)}
            />

            <footer className="purchases-pagination">
              <span>
                Mostrando {rangeStart}–{rangeEnd} de {purchaseTotal} compras
              </span>

              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOffset((value) => Math.max(0, value - PAGE_SIZE))
                  }
                  disabled={offset === 0 || loadingPurchases}
                >
                  Anterior
                </button>

                <span>
                  Página {currentPage} de {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => setOffset((value) => value + PAGE_SIZE)}
                  disabled={
                    offset + PAGE_SIZE >= purchaseTotal || loadingPurchases
                  }
                >
                  Siguiente
                </button>
              </div>
            </footer>
          </section>
        </>
      ) : (
        <>
          <section className="purchases-summary payable-summary">
            <div className="purchases-summary-icon">
              <Wallet size={23} />
            </div>

            <div>
              <span>Cuentas por pagar encontradas</span>
              <strong>{payableTotal}</strong>
            </div>

            <button
              type="button"
              className="purchases-refresh"
              onClick={() => void loadPayables()}
              disabled={loadingPayables}
              aria-label="Actualizar cuentas por pagar"
              title="Actualizar cuentas por pagar"
            >
              <RefreshCw size={17} />
            </button>
          </section>

          <section className="purchases-panel">
            <header className="purchases-panel-heading">
              <div>
                <h2>Control de cuentas por pagar</h2>
                <p>
                  Consulta saldos, vencimientos e historial de abonos a
                  proveedores.
                </p>
              </div>

              <span className="purchases-panel-count">
                <CalendarDays size={14} />
                {payableTotal} cuentas
              </span>
            </header>

            <div className="purchases-toolbar">
              <div className="purchases-filter">
                <label htmlFor="payable-status-filter">
                  Estado de cuenta
                </label>

                <select
                  id="payable-status-filter"
                  className="purchases-select"
                  value={payableStatus}
                  onChange={(event) => {
                    setPayableStatus(
                      event.target.value as PayableStatusFilter
                    )
                    setOffset(0)
                  }}
                >
                  <option value="ALL">Todas</option>
                  <option value="OPEN">Pendientes</option>
                  <option value="PARTIAL">Parciales</option>
                  <option value="PAID">Pagadas</option>
                </select>
              </div>

              <label className="purchases-overdue-filter">
                <input
                  type="checkbox"
                  checked={overdueOnly}
                  onChange={(event) => {
                    setOverdueOnly(event.target.checked)
                    setOffset(0)
                  }}
                />
                Solo vencidas
              </label>
            </div>

            <PayablesTable
              items={payables}
              loading={loadingPayables}
              isAdmin={Boolean(isAdmin)}
              onPayment={setPaymentTarget}
            />

            <footer className="purchases-pagination">
              <span>
                Mostrando {rangeStart}–{rangeEnd} de {payableTotal} cuentas
              </span>

              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOffset((value) => Math.max(0, value - PAGE_SIZE))
                  }
                  disabled={offset === 0 || loadingPayables}
                >
                  Anterior
                </button>

                <span>
                  Página {currentPage} de {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => setOffset((value) => value + PAGE_SIZE)}
                  disabled={
                    offset + PAGE_SIZE >= payableTotal || loadingPayables
                  }
                >
                  Siguiente
                </button>
              </div>
            </footer>
          </section>
        </>
      )}

      <PurchaseDraftModal
        open={draftOpen}
        suppliers={suppliers}
        products={products}
        onClose={() => setDraftOpen(false)}
        onSave={handleCreateDraft}
      />

      <ConfirmPurchaseModal
        purchase={confirmTarget}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmPurchase}
      />

      <PurchaseDetailsModal
        purchase={detailsTarget}
        onClose={() => setDetailsTarget(null)}
      />

      <SupplierPaymentModal
        payable={paymentTarget}
        onClose={() => setPaymentTarget(null)}
        onSave={handleSavePayment}
      />
    </main>
  )
}
