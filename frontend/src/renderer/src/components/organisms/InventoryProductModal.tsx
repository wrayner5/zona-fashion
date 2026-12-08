import { useEffect, useState, type FormEvent, type JSX } from 'react'
import { Shirt, X } from 'lucide-react'
import { AppButton } from '../atoms/AppButton'
import { TextInput } from '../atoms/TextInput'
import { FormField } from '../molecules/FormField'
import type { InventoryCategory, InventoryProduct, ProductCreatePayload, ProductUpdatePayload } from '../../features/inventory/inventory.types'

interface InventoryProductModalProps {
  mode: 'create' | 'edit' | null
  product: InventoryProduct | null
  categories: InventoryCategory[]
  onClose: () => void
  onSave: (payload: ProductCreatePayload | ProductUpdatePayload) => Promise<void>
  initialStockMode?: 'editable' | 'zero'
}

interface ProductFormState {
  sku: string
  name: string
  description: string
  category_id: string
  size: string
  color: string
  purchase_price: string
  sale_price: string
  initial_stock: string
  min_stock: string
}

const emptyForm: ProductFormState = {
  sku: '', name: '', description: '', category_id: '', size: '', color: '',
  purchase_price: '', sale_price: '', initial_stock: '0', min_stock: '0'
}

export function InventoryProductModal({
  mode,
  product,
  categories,
  onClose,
  onSave,
  initialStockMode = 'editable'
}: InventoryProductModalProps): JSX.Element | null {
  const [form, setForm] = useState<ProductFormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const isEdit = mode === 'edit'

  useEffect(() => {
    if (!mode) return
    setError('')
    setForm(product ? {
      sku: product.sku,
      name: product.name,
      description: product.description ?? '',
      category_id: String(product.category_id),
      size: product.size ?? '',
      color: product.color ?? '',
      purchase_price: String(product.purchase_price),
      sale_price: String(product.sale_price),
      initial_stock: '0',
      min_stock: String(product.min_stock)
    } : { ...emptyForm, category_id: String(categories.find((category) => category.is_active)?.id ?? '') })
  }, [mode, product, categories])

  if (!mode) return null

  function setField<K extends keyof ProductFormState>(field: K, value: ProductFormState[K]): void {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')

    const purchasePrice = Number(form.purchase_price)
    const salePrice = Number(form.sale_price)
    const initialStock = initialStockMode === 'zero' ? 0 : Number(form.initial_stock)
    const minStock = Number(form.min_stock)
    const categoryId = Number(form.category_id)

    if (!form.sku.trim() || !form.name.trim() || !categoryId) {
      setError('Completa el SKU, nombre y categoría de la prenda.')
      return
    }
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0 || !Number.isFinite(salePrice) || salePrice <= 0) {
      setError('Verifica los precios de compra y venta.')
      return
    }
    if (!Number.isInteger(minStock) || minStock < 0 || (!isEdit && (!Number.isInteger(initialStock) || initialStock < 0))) {
      setError('Las existencias deben ser números enteros iguales o mayores a cero.')
      return
    }

    const common = {
      sku: form.sku.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      category_id: categoryId,
      size: form.size.trim() || null,
      color: form.color.trim() || null,
      purchase_price: purchasePrice,
      sale_price: salePrice,
      min_stock: minStock
    }

    setSaving(true)
    try {
      if (isEdit) {
        await onSave(common satisfies ProductUpdatePayload)
      } else {
        await onSave({ ...common, initial_stock: initialStock } satisfies ProductCreatePayload)
      }
      onClose()
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar la prenda.')
    } finally {
      setSaving(false)
    }
  }

  const activeCategories = categories.filter((category) => category.is_active)

  return (
    <div className="inventory-modal-overlay">
      <section className="inventory-modal" role="dialog" aria-modal="true" aria-labelledby="inventory-product-title">
        <header className="inventory-modal-header">
          <div className="inventory-modal-icon"><Shirt size={22} /></div>
          <div>
            <span className="eyebrow">GESTIÓN DE PRENDAS</span>
            <h2 id="inventory-product-title">{isEdit ? 'Editar prenda' : 'Registrar prenda'}</h2>
          </div>
          <button type="button" className="inventory-modal-close" onClick={onClose} disabled={saving} aria-label="Cerrar"><X size={20} /></button>
        </header>

        <form className="inventory-form" onSubmit={handleSubmit}>
          <div className="inventory-form-grid">
            <FormField id="product-sku" label="SKU / Referencia">
              <TextInput id="product-sku" value={form.sku} onChange={(event) => setField('sku', event.target.value)} placeholder="Ej. BLU-001-M-NEG" maxLength={40} required disabled={saving} />
            </FormField>
            <FormField id="product-name" label="Nombre de la prenda">
              <TextInput id="product-name" value={form.name} onChange={(event) => setField('name', event.target.value)} placeholder="Ej. Blusa estampada" maxLength={140} required disabled={saving} />
            </FormField>
            <FormField id="product-category" label="Categoría">
              <select id="product-category" className="inventory-input" value={form.category_id} onChange={(event) => setField('category_id', event.target.value)} required disabled={saving}>
                <option value="">Selecciona una categoría</option>
                {activeCategories.map((category) => <option key={category.id} value={String(category.id)}>{category.name}</option>)}
              </select>
            </FormField>
            <FormField id="product-size" label="Talla">
              <TextInput id="product-size" value={form.size} onChange={(event) => setField('size', event.target.value)} placeholder="S, M, L, 10, 12..." maxLength={30} disabled={saving} />
            </FormField>
            <FormField id="product-color" label="Color">
              <TextInput id="product-color" value={form.color} onChange={(event) => setField('color', event.target.value)} placeholder="Ej. Negro" maxLength={40} disabled={saving} />
            </FormField>
            <FormField id="product-purchase-price" label="Precio de costo ">
              <TextInput id="product-purchase-price" type="number" min="0" step="0.01" value={form.purchase_price} onChange={(event) => setField('purchase_price', event.target.value)} placeholder="0" required disabled={saving} />
            </FormField>
            <FormField id="product-sale-price" label="Precio de venta ">
              <TextInput id="product-sale-price" type="number" min="0.01" step="0.01" value={form.sale_price} onChange={(event) => setField('sale_price', event.target.value)} placeholder="0" required disabled={saving} />
            </FormField>
            <FormField id="product-min-stock" label="Stock mínimo">
              <TextInput id="product-min-stock" type="number" min="0" step="1" value={form.min_stock} onChange={(event) => setField('min_stock', event.target.value)} required disabled={saving} />
            </FormField>
            {!isEdit && initialStockMode === 'editable' && (
              <FormField id="product-initial-stock" label="Existencia inicial">
                <TextInput
                  id="product-initial-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={form.initial_stock}
                  onChange={(event) => setField('initial_stock', event.target.value)}
                  required
                  disabled={saving}
                />
              </FormField>
            )}
            {!isEdit && initialStockMode === 'zero' && (
              <p className="inventory-form-hint">
                La existencia ingresarÃ¡ al inventario cuando confirmes esta compra.
              </p>
            )}
          </div>

          <FormField id="product-description" label="Descripción (opcional)">
            <textarea id="product-description" className="inventory-textarea" value={form.description} onChange={(event) => setField('description', event.target.value)} rows={3} disabled={saving} placeholder="Detalles de la prenda..." />
          </FormField>

          {isEdit && <p className="inventory-form-hint">Las existencias no se modifican desde la edición. Utiliza «Registrar movimiento» para entradas, salidas o ajustes.</p>}
          {error && <p className="inventory-form-error" role="alert">{error}</p>}

          <div className="inventory-modal-actions">
            <button type="button" className="inventory-secondary-button" onClick={onClose} disabled={saving}>Cancelar</button>
            <AppButton type="submit" loading={saving}>{isEdit ? 'Guardar cambios' : 'Registrar prenda'}</AppButton>
          </div>
        </form>
      </section>
    </div>
  )
}
