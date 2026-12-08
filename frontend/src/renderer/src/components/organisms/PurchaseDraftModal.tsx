import { useEffect, useMemo, useState, type FormEvent, type JSX } from 'react'
import { Plus, PlusCircle, Trash2, X } from 'lucide-react'

import { AppButton } from '../atoms/AppButton'
import { TextInput } from '../atoms/TextInput'
import { FormField } from '../molecules/FormField'
import { SupplierFormModal } from './SupplierFormModal'
import { InventoryProductModal } from './InventoryProductModal'

import { createProduct, listCategories } from '../../features/inventory/inventory.service'
import { createSupplier } from '../../features/suppliers/suppliers.service'

import type {
  InventoryCategory,
  ProductCreatePayload
} from '../../features/inventory/inventory.types'

import type {
  ProductOption,
  PurchaseCreatePayload,
  SupplierOption
} from '../../features/purchases/purchases.types'

import type { SupplierCreatePayload } from '../../features/suppliers/suppliers.types'
import '../../features/purchases/purchase-quick-create.css'
interface PurchaseDraftModalProps {
  open: boolean
  suppliers: SupplierOption[]
  products: ProductOption[]
  onClose: () => void
  onSave: (payload: PurchaseCreatePayload) => Promise<void>
}

interface DraftLine {
  product_id: string
  quantity: string
  unit_cost: string
}

const today = (): string => {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

const money = (value: number): string =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2
  }).format(value)

export function PurchaseDraftModal({
  open,
  suppliers,
  products,
  onClose,
  onSave
}: PurchaseDraftModalProps): JSX.Element | null {
  const [availableSuppliers, setAvailableSuppliers] = useState<SupplierOption[]>(suppliers)
  const [availableProducts, setAvailableProducts] = useState<ProductOption[]>(products)
  const [categories, setCategories] = useState<InventoryCategory[]>([])

  const [supplierId, setSupplierId] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([
    { product_id: '', quantity: '1', unit_cost: '' }
  ])

  const [saving, setSaving] = useState(false)
  const [loadingCategories, setLoadingCategories] = useState(false)
  const [error, setError] = useState('')
  const [supplierFormOpen, setSupplierFormOpen] = useState(false)
  const [productFormOpen, setProductFormOpen] = useState(false)

  useEffect(() => {
    if (!open) return

    setAvailableSuppliers(suppliers)
    setAvailableProducts(products)
    setSupplierId('')
    setInvoiceNumber('')
    setPurchaseDate(today())
    setNotes('')
    setLines([{ product_id: '', quantity: '1', unit_cost: '' }])
    setError('')
    setSupplierFormOpen(false)
    setProductFormOpen(false)

    let active = true

    async function loadCategories(): Promise<void> {
      setLoadingCategories(true)
      try {
        const response = await listCategories()
        if (active) setCategories(response.items)
      } catch {
        if (active) setError('No se pudieron cargar las categorías del inventario.')
      } finally {
        if (active) setLoadingCategories(false)
      }
    }

    void loadCategories()
    return () => {
      active = false
    }
  }, [open, suppliers, products])

  const total = useMemo(
    () =>
      lines.reduce((sum, line) => {
        const quantity = Number(line.quantity)
        const unitCost = Number(line.unit_cost)
        return sum + (
          Number.isFinite(quantity) && Number.isFinite(unitCost)
            ? quantity * unitCost
            : 0
        )
      }, 0),
    [lines]
  )

  if (!open) return null

  function updateLine(index: number, patch: Partial<DraftLine>): void {
    setLines((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index ? { ...line, ...patch } : line
      )
    )
  }

  function selectProduct(index: number, value: string): void {
    const product = availableProducts.find((item) => item.id === Number(value))
    updateLine(index, {
      product_id: value,
      unit_cost: product ? String(product.purchase_price) : ''
    })
  }

  function addLine(): void {
    setLines((current) => [
      ...current,
      { product_id: '', quantity: '1', unit_cost: '' }
    ])
  }

  function addCreatedProduct(product: ProductOption): void {
    setAvailableProducts((current) =>
      [...current.filter((item) => item.id !== product.id), product]
    )

    setLines((current) => {
      const emptyIndex = current.findIndex((line) => !line.product_id)
      if (emptyIndex >= 0) {
        return current.map((line, index) =>
          index === emptyIndex
            ? {
                ...line,
                product_id: String(product.id),
                unit_cost: String(product.purchase_price)
              }
            : line
        )
      }

      return [
        ...current,
        {
          product_id: String(product.id),
          quantity: '1',
          unit_cost: String(product.purchase_price)
        }
      ]
    })
  }

  function removeLine(index: number): void {
    setLines((current) =>
      current.length > 1
        ? current.filter((_, lineIndex) => lineIndex !== index)
        : current
    )
  }

  async function handleQuickCreateSupplier(
    payload: SupplierCreatePayload
  ): Promise<void> {
    const created = await createSupplier(payload)
    const option: SupplierOption = {
      id: created.id,
      name: created.name,
      tax_id: created.tax_id,
      is_active: created.is_active
    }

    setAvailableSuppliers((current) =>
      [...current, option].sort((a, b) => a.name.localeCompare(b.name, 'es'))
    )
    setSupplierId(String(created.id))
    setError('')
  }

  async function handleQuickCreateProduct(
    payload: ProductCreatePayload
  ): Promise<void> {
    // El stock ingresa solamente cuando se confirma la compra.
    const created = await createProduct({ ...payload, initial_stock: 0 })
    const option: ProductOption = {
      id: created.id,
      sku: created.sku,
      name: created.name,
      size: created.size,
      color: created.color,
      purchase_price: created.purchase_price,
      stock: created.stock,
      category_name: created.category_name,
      is_active: created.is_active
    }

    addCreatedProduct(option)
    setError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')

    if (!supplierId) {
      setError('Selecciona un proveedor o registra uno nuevo.')
      return
    }
    if (!purchaseDate) {
      setError('Selecciona la fecha de compra.')
      return
    }
    if (
      lines.some(
        (line) =>
          !line.product_id ||
          !Number.isInteger(Number(line.quantity)) ||
          Number(line.quantity) <= 0 ||
          !Number.isFinite(Number(line.unit_cost)) ||
          Number(line.unit_cost) < 0
      )
    ) {
      setError('Completa cada prenda con una cantidad entera y un costo unitario válidos.')
      return
    }

    const productIds = lines.map((line) => Number(line.product_id))
    if (new Set(productIds).size !== productIds.length) {
      setError('No repitas una misma variante. Modifica su cantidad en una sola línea.')
      return
    }

    setSaving(true)
    try {
      await onSave({
        supplier_id: Number(supplierId),
        invoice_number: invoiceNumber.trim() || null,
        purchase_date: purchaseDate,
        notes: notes.trim() || null,
        items: lines.map((line) => ({
          product_id: Number(line.product_id),
          quantity: Math.trunc(Number(line.quantity)),
          unit_cost: Number(line.unit_cost).toFixed(2)
        }))
      })
      onClose()
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'No se pudo guardar el borrador.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="purchase-modal-overlay">
        <section
          className="purchase-modal purchase-draft-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="purchase-draft-title"
        >
          <header className="purchase-modal-header">
            <div>
              <span className="eyebrow">REGISTRO DE MERCANCÍA</span>
              <h2 id="purchase-draft-title">Nueva compra</h2>
              <p>
                Primero se guardará como borrador. El inventario solo cambia al confirmar.
              </p>
            </div>
            <button
              type="button"
              className="purchase-modal-close"
              onClick={onClose}
              disabled={saving}
              aria-label="Cerrar"
            >
              <X size={20} />
            </button>
          </header>

          <form className="purchase-form" onSubmit={handleSubmit}>
            <div className="purchase-form-grid">
              <FormField id="purchase-supplier" label="Proveedor">
                <div className="purchase-supplier-control">
                  <select
                    id="purchase-supplier"
                    className="purchase-select"
                    value={supplierId}
                    onChange={(event) => setSupplierId(event.target.value)}
                    required
                    disabled={saving}
                  >
                    <option value="">Selecciona un proveedor</option>
                    {availableSuppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}{supplier.tax_id ? ` · ${supplier.tax_id}` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="purchase-quick-action"
                    onClick={() => setSupplierFormOpen(true)}
                    disabled={saving}
                  >
                    <Plus size={15} /> Nuevo proveedor
                  </button>
                </div>
                {availableSuppliers.length === 0 && (
                  <small className="purchase-quick-hint">
                    Todavía no hay proveedores activos. Puedes registrar uno aquí.
                  </small>
                )}
              </FormField>

              <FormField id="purchase-invoice" label="Número de factura">
                <TextInput
                  id="purchase-invoice"
                  value={invoiceNumber}
                  onChange={(event) => setInvoiceNumber(event.target.value)}
                  maxLength={60}
                  placeholder="Opcional"
                  disabled={saving}
                />
              </FormField>
              <FormField id="purchase-date" label="Fecha de compra">
                <TextInput
                  id="purchase-date"
                  type="date"
                  value={purchaseDate}
                  onChange={(event) => setPurchaseDate(event.target.value)}
                  required
                  disabled={saving}
                />
              </FormField>
              <FormField id="purchase-notes" label="Observaciones">
                <TextInput
                  id="purchase-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  maxLength={4000}
                  placeholder="Opcional"
                  disabled={saving}
                />
              </FormField>
            </div>

            <div className="purchase-lines-heading">
              <div>
                <h3>Prendas compradas</h3>
                <p>Selecciona prendas existentes o crea nuevas desde aquí.</p>
              </div>
              <div className="purchase-lines-actions">
                <button
                  type="button"
                  className="purchase-add-line"
                  onClick={addLine}
                  disabled={saving}
                >
                  <Plus size={15} /> Seleccionar existente
                </button>
                <button
                  type="button"
                  className="purchase-add-line purchase-add-line-create"
                  onClick={() => setProductFormOpen(true)}
                  disabled={saving || loadingCategories || categories.length === 0}
                  title={
                    categories.length === 0 && !loadingCategories
                      ? 'Primero registra una categoría en Inventario'
                      : 'Crear una prenda nueva'
                  }
                >
                  <PlusCircle size={15} /> Crear desde cero
                </button>
              </div>
            </div>

            {availableProducts.length === 0 && (
              <div className="purchase-inline-warning">
                No hay prendas activas. Puedes crear una nueva con el botón «Crear desde cero».
              </div>
            )}

            <div className="purchase-lines-list">
              {lines.map((line, index) => {
                const selected = availableProducts.find(
                  (product) => product.id === Number(line.product_id)
                )
                const lineTotal = Number(line.quantity) * Number(line.unit_cost)

                return (
                  <div className="purchase-line-card" key={index}>
                    <div className="purchase-line-product">
                      <label htmlFor={`purchase-product-${index}`}>Prenda / SKU</label>
                      <select
                        id={`purchase-product-${index}`}
                        className="purchase-select"
                        value={line.product_id}
                        onChange={(event) => selectProduct(index, event.target.value)}
                        required
                        disabled={saving}
                      >
                        <option value="">Selecciona una prenda</option>
                        {availableProducts
                          .filter(
                            (product) =>
                              product.id === Number(line.product_id) ||
                              !lines.some(
                                (other, otherIndex) =>
                                  otherIndex !== index && Number(other.product_id) === product.id
                              )
                          )
                          .map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.sku} · {product.name}
                              {product.size ? ` · Talla ${product.size}` : ''}
                              {product.color ? ` · ${product.color}` : ''}
                            </option>
                          ))}
                      </select>
                      {selected && <small>Stock actual: {selected.stock} unidades</small>}
                    </div>

                    <div className="purchase-line-small">
                      <label htmlFor={`purchase-quantity-${index}`}>Cantidad</label>
                      <TextInput
                        id={`purchase-quantity-${index}`}
                        type="number"
                        min="1"
                        step="1"
                        value={line.quantity}
                        onChange={(event) => updateLine(index, { quantity: event.target.value })}
                        required
                        disabled={saving}
                      />
                    </div>

                    <div className="purchase-line-cost">
                      <label htmlFor={`purchase-cost-${index}`}>Costo unitario</label>
                      <TextInput
                        id={`purchase-cost-${index}`}
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unit_cost}
                        onChange={(event) => updateLine(index, { unit_cost: event.target.value })}
                        required
                        disabled={saving}
                      />
                    </div>

                    <div className="purchase-line-total">
                      <span>Subtotal</span>
                      <strong>{money(Number.isFinite(lineTotal) ? lineTotal : 0)}</strong>
                    </div>

                    <button
                      type="button"
                      className="purchase-remove-line"
                      onClick={() => removeLine(index)}
                      disabled={saving || lines.length === 1}
                      aria-label="Eliminar línea"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                )
              })}
            </div>

            <div className="purchase-total-strip">
              <span>Total estimado de la compra</span>
              <strong>{money(total)}</strong>
            </div>
            {error && <p className="purchase-form-error" role="alert">{error}</p>}

            <footer className="purchase-modal-actions">
              <button
                type="button"
                className="purchase-secondary-button"
                onClick={onClose}
                disabled={saving}
              >
                Cancelar
              </button>
              <AppButton
                type="submit"
                loading={saving}
                disabled={availableProducts.length === 0 || availableSuppliers.length === 0}
              >
                Guardar borrador
              </AppButton>
            </footer>
          </form>
        </section>
      </div>

      <SupplierFormModal
        mode={supplierFormOpen ? 'create' : null}
        supplier={null}
        onClose={() => setSupplierFormOpen(false)}
        onSave={async (payload) => {
          await handleQuickCreateSupplier(payload as SupplierCreatePayload)
        }}
      />

      <InventoryProductModal
        mode={productFormOpen ? 'create' : null}
        product={null}
        categories={categories}
        initialStockMode="zero"
        onClose={() => setProductFormOpen(false)}
        onSave={async (payload) => {
          await handleQuickCreateProduct(payload as ProductCreatePayload)
        }}
      />
    </>
  )
}
