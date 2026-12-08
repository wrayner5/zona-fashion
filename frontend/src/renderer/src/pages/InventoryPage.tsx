import { useCallback, useEffect, useMemo, useState, type JSX } from 'react'
import axios from 'axios'
import { FolderPlus, PackagePlus, RefreshCw, Shirt, TrendingDown, TriangleAlert } from 'lucide-react'

import { AppButton } from '../components/atoms/AppButton'
import { InventoryFilters, type InventoryActiveFilter } from '../components/molecules/InventoryFilters'
import { InventoryProductTable } from '../components/organisms/InventoryProductTable'
import { InventoryProductModal } from '../components/organisms/InventoryProductModal'
import { InventoryMovementModal } from '../components/organisms/InventoryMovementModal'
import { InventoryMovementsModal } from '../components/organisms/InventoryMovementsModal'
import { InventoryCategoriesModal } from '../components/organisms/InventoryCategoriesModal'

import { useAuth } from '../features/auth/AuthContext'
import {
  createCategory,
  createInventoryMovement,
  createProduct,
  listCategories,
  listProducts,
  updateCategory,
  updateProduct,
  updateProductStatus
} from '../features/inventory/inventory.service'

import type {
  CategoryCreatePayload,
  CategoryUpdatePayload,
  InventoryCategory,
  InventoryMovementCreatePayload,
  InventoryProduct,
  ProductCreatePayload,
  ProductFilters,
  ProductUpdatePayload,
  StockStatus
} from '../features/inventory/inventory.types'

import '../features/inventory/inventory.css'

const PAGE_SIZE = 12

type ProductFormMode = 'create' | 'edit' | null

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail.map((item: { msg?: string }) => item.msg ?? '').filter(Boolean).join(' ')
    }
    if (!error.response) return 'No se pudo conectar con FastAPI. Comprueba que el servidor esté iniciado.'
    if (error.response.status === 401) return 'La sesión expiró. Cierra sesión e ingresa nuevamente.'
    if (error.response.status === 403) return 'Tu rol no tiene permisos para realizar esta operación.'
    return `La API respondió con el código ${error.response.status}.`
  }
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

export function InventoryPage(): JSX.Element {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const [products, setProducts] = useState<InventoryProduct[]>([])
  const [categories, setCategories] = useState<InventoryCategory[]>([])
  const [total, setTotal] = useState(0)
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [loadingCategories, setLoadingCategories] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('ALL')
  const [stockStatus, setStockStatus] = useState<StockStatus | 'ALL'>('ALL')
  const [activeStatus, setActiveStatus] = useState<InventoryActiveFilter>('ACTIVE')
  const [offset, setOffset] = useState(0)

  const [productMode, setProductMode] = useState<ProductFormMode>(null)
  const [selectedProduct, setSelectedProduct] = useState<InventoryProduct | null>(null)
  const [movementProduct, setMovementProduct] = useState<InventoryProduct | null>(null)
  const [historyProduct, setHistoryProduct] = useState<InventoryProduct | null>(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0)

  const loadCategories = useCallback(async (): Promise<void> => {
    setLoadingCategories(true)
    try {
      const response = await listCategories(Boolean(isAdmin))
      setCategories(response.items)
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    } finally {
      setLoadingCategories(false)
    }
  }, [isAdmin])

  const filters = useMemo<ProductFilters>(() => ({
    search: search.trim() || undefined,
    category_id: categoryId === 'ALL' ? undefined : Number(categoryId),
    stock_status: stockStatus === 'ALL' ? undefined : stockStatus,
    is_active: activeStatus === 'ACTIVE',
    offset,
    limit: PAGE_SIZE
  }), [search, categoryId, stockStatus, activeStatus, offset])

  const loadProducts = useCallback(async (): Promise<void> => {
    setLoadingProducts(true)
    setError('')
    try {
      const response = await listProducts(filters)
      setProducts(response.items)
      setTotal(response.total)
    } catch (requestError: unknown) {
      setProducts([])
      setTotal(0)
      setError(getErrorMessage(requestError))
    } finally {
      setLoadingProducts(false)
    }
  }, [filters])

  useEffect(() => {
    void loadCategories()
  }, [loadCategories])

  useEffect(() => {
    void loadProducts()
  }, [loadProducts])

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

  function openCreateProduct(): void {
    setSelectedProduct(null)
    setProductMode('create')
  }

  function openEditProduct(product: InventoryProduct): void {
    setSelectedProduct(product)
    setProductMode('edit')
  }

  async function handleSaveProduct(payload: ProductCreatePayload | ProductUpdatePayload): Promise<void> {
    if (productMode === 'create') {
      await createProduct(payload as ProductCreatePayload)
      showNotice('La prenda se registró correctamente.')
    } else if (productMode === 'edit' && selectedProduct) {
      await updateProduct(selectedProduct.id, payload as ProductUpdatePayload)
      showNotice('Los datos de la prenda se actualizaron.')
    } else {
      throw new Error('No se pudo determinar la operación de la prenda.')
    }
    setProductMode(null)
    setSelectedProduct(null)
    await loadProducts()
  }

  async function handleToggleProductStatus(product: InventoryProduct): Promise<void> {
    const nextStatus = !product.is_active
    const action = nextStatus ? 'activar' : 'desactivar'
    if (!window.confirm(`¿Deseas ${action} la prenda «${product.name}»?`)) return
    try {
      await updateProductStatus(product.id, { is_active: nextStatus })
      showNotice(`La prenda se ${nextStatus ? 'activó' : 'desactivó'} correctamente.`)
      await loadProducts()
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    }
  }

  async function handleSaveMovement(payload: InventoryMovementCreatePayload): Promise<void> {
    if (!movementProduct) throw new Error('No se seleccionó una prenda.')
    await createInventoryMovement(movementProduct.id, payload)
    setMovementProduct(null)
    setHistoryRefreshKey((current) => current + 1)
    showNotice('El movimiento quedó registrado en el historial.')
    await loadProducts()
    if (historyProduct?.id === movementProduct.id) {
      setHistoryRefreshKey((current) => current + 1)
    }
  }

  async function handleCreateCategory(payload: CategoryCreatePayload): Promise<void> {
    await createCategory(payload)
    await loadCategories()
    showNotice('La categoría se creó correctamente.')
  }

  async function handleUpdateCategory(id: number, payload: CategoryUpdatePayload): Promise<void> {
    await updateCategory(id, payload)
    await loadCategories()
    showNotice('La categoría se actualizó correctamente.')
  }

  const lowStockOnPage = products.filter((product) => product.stock > 0 && product.stock <= product.min_stock).length
  const outOfStockOnPage = products.filter((product) => product.stock === 0).length
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <main className="inventory-page">
      <header className="inventory-page-heading">
        <div>
          <span className="eyebrow">CONTROL DE PRODUCTOS Y EXISTENCIAS</span>
          <h1>Inventario</h1>
          <p>Administra las prendas, sus variantes y el movimiento de existencias.</p>
        </div>
        <div className="inventory-heading-actions">
          {isAdmin && (
            <button type="button" className="inventory-outline-button" onClick={() => setCategoriesOpen(true)}>
              <FolderPlus size={17} /> Categorías
            </button>
          )}
          {isAdmin && (
            <AppButton type="button" className="inventory-primary-button" onClick={openCreateProduct}>
              <PackagePlus size={17} /> Registrar prenda
            </AppButton>
          )}
        </div>
      </header>

      {notice && <div className="inventory-notice" role="status">{notice}</div>}
      {error && <div className="inventory-error" role="alert"><strong>No se pudo completar la operación.</strong><span>{error}</span></div>}

      <section className="inventory-metrics" aria-label="Resumen de inventario">
        <article className="inventory-metric-card">
          <span className="inventory-metric-icon metric-products"><Shirt size={20} /></span>
          <div><small>Resultados encontrados</small><strong>{total}</strong><span>Según los filtros seleccionados</span></div>
        </article>
        <article className="inventory-metric-card">
          <span className="inventory-metric-icon metric-low"><TriangleAlert size={20} /></span>
          <div><small>Stock bajo</small><strong>{lowStockOnPage}</strong><span>En esta página</span></div>
        </article>
        <article className="inventory-metric-card">
          <span className="inventory-metric-icon metric-out"><TrendingDown size={20} /></span>
          <div><small>Agotados</small><strong>{outOfStockOnPage}</strong><span>En esta página</span></div>
        </article>
      </section>

      <section className="inventory-panel">
        <div className="inventory-panel-heading">
          <div>
            <h2>Prendas registradas</h2>
            <p>La información se consulta directamente desde PostgreSQL.</p>
          </div>
          <button type="button" className="inventory-refresh-button" onClick={() => void loadProducts()} disabled={loadingProducts} title="Actualizar inventario" aria-label="Actualizar inventario">
            <RefreshCw size={17} className={loadingProducts ? 'inventory-refresh-spin' : ''} />
          </button>
        </div>

        <InventoryFilters
          search={searchInput}
          categoryId={categoryId}
          stockStatus={stockStatus}
          activeStatus={activeStatus}
          categories={categories}
          onSearchChange={(value) => setSearchInput(value)}
          onCategoryChange={(value) => { setCategoryId(value); setOffset(0) }}
          onStockStatusChange={(value) => { setStockStatus(value); setOffset(0) }}
          onActiveStatusChange={(value) => { setActiveStatus(value); setOffset(0) }}
        />

        <InventoryProductTable
          products={products}
          loading={loadingProducts}
          isAdmin={Boolean(isAdmin)}
          onEdit={openEditProduct}
          onMovement={setMovementProduct}
          onHistory={setHistoryProduct}
          onToggleStatus={(product) => { void handleToggleProductStatus(product) }}
        />

        <footer className="inventory-pagination">
          <span>Mostrando {total === 0 ? 0 : offset + 1}–{Math.min(offset + PAGE_SIZE, total)} de {total} prendas</span>
          <div>
            <button type="button" onClick={() => setOffset((value) => Math.max(0, value - PAGE_SIZE))} disabled={offset === 0 || loadingProducts}>Anterior</button>
            <span>Página {currentPage} de {totalPages}</span>
            <button type="button" onClick={() => setOffset((value) => value + PAGE_SIZE)} disabled={offset + PAGE_SIZE >= total || loadingProducts}>Siguiente</button>
          </div>
        </footer>
      </section>

      <InventoryProductModal
        mode={productMode}
        product={selectedProduct}
        categories={categories}
        onClose={() => { setProductMode(null); setSelectedProduct(null) }}
        onSave={handleSaveProduct}
      />

      <InventoryMovementModal
        product={movementProduct}
        onClose={() => setMovementProduct(null)}
        onSave={handleSaveMovement}
      />

      <InventoryMovementsModal
        product={historyProduct}
        onClose={() => setHistoryProduct(null)}
        refreshKey={historyRefreshKey}
      />

      <InventoryCategoriesModal
        open={categoriesOpen}
        categories={categories}
        loading={loadingCategories}
        onClose={() => setCategoriesOpen(false)}
        onCreate={handleCreateCategory}
        onUpdate={handleUpdateCategory}
      />
    </main>
  )
}
