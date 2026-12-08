import { useCallback, useEffect, useState, type JSX } from 'react'
import axios from 'axios'
import { Building2, Plus, RefreshCw, Search, Truck } from 'lucide-react'

import { AppButton } from '../components/atoms/AppButton'
import { TextInput } from '../components/atoms/TextInput'
import { SupplierFormModal } from '../components/organisms/SupplierFormModal'
import { SuppliersTable } from '../components/organisms/SuppliersTable'

import { useAuth } from '../features/auth/AuthContext'
import {
  createSupplier,
  listSuppliers,
  updateSupplier,
  updateSupplierStatus
} from '../features/suppliers/suppliers.service'
import type {
  Supplier,
  SupplierCreatePayload,
  SupplierUpdatePayload
} from '../features/suppliers/suppliers.types'

import '../features/suppliers/suppliers.css'

const PAGE_SIZE = 10

type SupplierFormMode = 'create' | 'edit' | null
type SupplierStatusFilter = 'ACTIVE' | 'INACTIVE' | 'ALL'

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
    if (error.response.status === 401) return 'La sesión expiró. Cierra sesión e ingresa nuevamente.'
    if (error.response.status === 403) return 'Tu rol no tiene permisos para realizar esta operación.'
    if (error.response.status === 409) return String(detail || 'El NIT o documento ya está registrado.')
    return `La API respondió con el código ${error.response.status}.`
  }

  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

export function SuppliersPage(): JSX.Element {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<SupplierStatusFilter>('ACTIVE')
  const [offset, setOffset] = useState(0)

  const [formMode, setFormMode] = useState<SupplierFormMode>(null)
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null)

  const loadSuppliers = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError('')

    try {
      const response = await listSuppliers({
        search: search.trim() || undefined,
        is_active: statusFilter === 'ALL' ? undefined : statusFilter === 'ACTIVE',
        offset,
        limit: PAGE_SIZE
      })

      setSuppliers(response.items)
      setTotal(response.total)
    } catch (requestError: unknown) {
      setSuppliers([])
      setTotal(0)
      setError(getErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, offset])

  useEffect(() => {
    void loadSuppliers()
  }, [loadSuppliers])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput)
      setOffset(0)
    }, 300)

    return () => window.clearTimeout(timeout)
  }, [searchInput])

  function showNotice(message: string): void {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 4000)
  }

  function openCreateForm(): void {
    setSelectedSupplier(null)
    setFormMode('create')
  }

  function openEditForm(supplier: Supplier): void {
    setSelectedSupplier(supplier)
    setFormMode('edit')
  }

  function closeForm(): void {
    setFormMode(null)
    setSelectedSupplier(null)
  }

  async function handleSaveSupplier(
    payload: SupplierCreatePayload | SupplierUpdatePayload
  ): Promise<void> {
    if (formMode === 'create') {
      await createSupplier(payload as SupplierCreatePayload)
      showNotice('El proveedor se registró correctamente.')
    } else if (formMode === 'edit' && selectedSupplier) {
      await updateSupplier(selectedSupplier.id, payload as SupplierUpdatePayload)
      showNotice('La información del proveedor se actualizó.')
    } else {
      throw new Error('No se pudo determinar la operación del proveedor.')
    }

    closeForm()
    await loadSuppliers()
  }

  async function handleToggleStatus(supplier: Supplier): Promise<void> {
    const nextStatus = !supplier.is_active
    const action = nextStatus ? 'activar' : 'desactivar'

    if (!window.confirm(`¿Deseas ${action} al proveedor «${supplier.name}»?`)) return

    try {
      await updateSupplierStatus(supplier.id, { is_active: nextStatus })
      showNotice(`El proveedor se ${nextStatus ? 'activó' : 'desactivó'} correctamente.`)
      await loadSuppliers()
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    }
  }

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const rangeStart = total === 0 ? 0 : offset + 1
  const rangeEnd = Math.min(offset + PAGE_SIZE, total)

  return (
    <main className="suppliers-page">
      <header className="suppliers-page-heading">
        <div>
          <span className="eyebrow">DIRECTORIO DE ALIADOS COMERCIALES</span>
          <h1>Proveedores</h1>
          <p>Administra la información de contacto y el estado de tus proveedores.</p>
        </div>
      </header>

      {notice && <div className="suppliers-notice" role="status">{notice}</div>}
      {error && (
        <div className="suppliers-error" role="alert">
          <strong>No se pudo completar la operación.</strong>
          <span>{error}</span>
        </div>
      )}

     <div className="suppliers-summary-row">
  <section className="suppliers-summary" aria-label="Resumen de proveedores">
        <div className="suppliers-summary-icon">
          <Building2 size={23} />
        </div>

        <div className="suppliers-summary-data">
          <span>Proveedores encontrados</span>
          <strong>{total}</strong>
        </div>

        <button
          type="button"
          className="suppliers-refresh-button"
          onClick={() => void loadSuppliers()}
          disabled={loading}
          title="Actualizar proveedores"
          aria-label="Actualizar proveedores"
        >
          <RefreshCw
            size={17}
            className={loading ? 'suppliers-refresh-spin' : ''}
          />
        </button>
      </section>

      {isAdmin && (
        <AppButton
          type="button"
          className="suppliers-register-button"
          onClick={openCreateForm}
        >
          <Plus size={16} />
          Registrar proveedor
        </AppButton>
      )}
    </div>

      <section className="suppliers-panel">
        <header className="suppliers-panel-heading">
          <div>
            <h2>Directorio de proveedores</h2>
            <p>Información consultada directamente desde PostgreSQL.</p>
          </div>
          <span className="suppliers-count-label"><Truck size={15} /> {total} registros</span>
        </header>

        <div className="suppliers-toolbar">
          <label className="suppliers-search">
            <Search size={17} />
            <TextInput
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Buscar nombre, NIT, contacto, teléfono o correo..."
              aria-label="Buscar proveedores"
            />
          </label>

          <div className="suppliers-filter">
            <label htmlFor="supplier-status-filter">Estado</label>
            <select
              id="supplier-status-filter"
              className="suppliers-select"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as SupplierStatusFilter)
                setOffset(0)
              }}
            >
              <option value="ACTIVE">Activos</option>
              <option value="INACTIVE">Inactivos</option>
              <option value="ALL">Todos</option>
            </select>
          </div>
        </div>

        <SuppliersTable
          suppliers={suppliers}
          loading={loading}
          isAdmin={Boolean(isAdmin)}
          onEdit={openEditForm}
          onToggleStatus={(supplier) => void handleToggleStatus(supplier)}
        />

        <footer className="suppliers-pagination">
          <span>Mostrando {rangeStart}–{rangeEnd} de {total} proveedores</span>
          <div>
            <button
              type="button"
              onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
              disabled={offset === 0 || loading}
            >
              Anterior
            </button>
            <span>Página {currentPage} de {totalPages}</span>
            <button
              type="button"
              onClick={() => setOffset((current) => current + PAGE_SIZE)}
              disabled={offset + PAGE_SIZE >= total || loading}
            >
              Siguiente
            </button>
          </div>
        </footer>
      </section>

      <SupplierFormModal
        mode={formMode}
        supplier={selectedSupplier}
        onClose={closeForm}
        onSave={handleSaveSupplier}
      />
    </main>
  )
}
