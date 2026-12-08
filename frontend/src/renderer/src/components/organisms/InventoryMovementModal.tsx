import { useState, type FormEvent, type JSX } from 'react'
import { ArrowDownUp, X } from 'lucide-react'
import { AppButton } from '../atoms/AppButton'
import { FormField } from '../molecules/FormField'
import { TextInput } from '../atoms/TextInput'
import type { InventoryMovementCreatePayload, InventoryProduct, MovementType } from '../../features/inventory/inventory.types'

interface InventoryMovementModalProps {
  product: InventoryProduct | null
  onClose: () => void
  onSave: (payload: InventoryMovementCreatePayload) => Promise<void>
}

export function InventoryMovementModal({ product, onClose, onSave }: InventoryMovementModalProps): JSX.Element | null {
  const [movementType, setMovementType] = useState<MovementType>('ENTRY')
  const [quantity, setQuantity] = useState('1')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (!product) return null

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    const parsedQuantity = Number(quantity)
    if (!Number.isInteger(parsedQuantity) || parsedQuantity === 0) {
      setError('La cantidad debe ser un número entero diferente de cero.')
      return
    }
    if (movementType !== 'ADJUSTMENT' && parsedQuantity < 0) {
      setError('Para entradas y salidas introduce una cantidad positiva.')
      return
    }
    if (!product) {
      setError('Selecciona una prenda válida antes de registrar el movimiento.')
      return
    }

    if (
      movementType === 'ADJUSTMENT' &&
      parsedQuantity < 0 &&
      Math.abs(parsedQuantity) > product.stock
    ) {
      setError(
        `No puedes descontar más de las existencias actuales (${product.stock}).`
      )
      return
    }
    if (reason.trim().length < 3) {
      setError('Escribe el motivo del movimiento.')
      return
    }

    setSaving(true)
    try {
      await onSave({ movement_type: movementType, quantity: parsedQuantity, reason: reason.trim() })
      onClose()
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo registrar el movimiento.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="inventory-modal-overlay">
      <section className="inventory-modal inventory-modal-compact" role="dialog" aria-modal="true" aria-labelledby="inventory-movement-title">
        <header className="inventory-modal-header">
          <div className="inventory-modal-icon"><ArrowDownUp size={22} /></div>
          <div>
            <span className="eyebrow">CONTROL DE EXISTENCIAS</span>
            <h2 id="inventory-movement-title">Registrar movimiento</h2>
            <p>{product.name} · {product.sku}</p>
          </div>
          <button type="button" className="inventory-modal-close" onClick={onClose} disabled={saving} aria-label="Cerrar"><X size={20} /></button>
        </header>

        <div className="inventory-current-stock">
          <span>Existencias actuales</span>
          <strong>{product.stock} unidades</strong>
        </div>

        <form className="inventory-form" onSubmit={handleSubmit}>
          <FormField id="movement-type" label="Tipo de movimiento">
            <select id="movement-type" className="inventory-input" value={movementType} onChange={(event) => setMovementType(event.target.value as MovementType)} disabled={saving}>
              <option value="ENTRY">Entrada de mercancía</option>
              <option value="EXIT">Salida de mercancía</option>
              <option value="ADJUSTMENT">Ajuste de inventario</option>
            </select>
          </FormField>

          <FormField id="movement-quantity" label={movementType === 'ADJUSTMENT' ? 'Cantidad (+ aumenta / - disminuye)' : 'Cantidad de unidades'}>
            <TextInput id="movement-quantity" type="number" step="1" min={movementType === 'ADJUSTMENT' ? -1000000 : 1} max="1000000" value={quantity} onChange={(event) => setQuantity(event.target.value)} required disabled={saving} />
          </FormField>

          {movementType === 'ADJUSTMENT' && (
            <p className="inventory-form-hint">Ejemplo: escribe 5 para aumentar cinco unidades o -3 para disminuir tres unidades.</p>
          )}

          <FormField id="movement-reason" label="Motivo del movimiento">
            <textarea id="movement-reason" className="inventory-textarea" rows={3} maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ej. Conteo físico de inventario" required disabled={saving} />
          </FormField>

          {error && <p className="inventory-form-error" role="alert">{error}</p>}

          <div className="inventory-modal-actions">
            <button type="button" className="inventory-secondary-button" onClick={onClose} disabled={saving}>Cancelar</button>
            <AppButton type="submit" loading={saving}>Guardar movimiento</AppButton>
          </div>
        </form>
      </section>
    </div>
  )
}
