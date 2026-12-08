import { useEffect, useState, type JSX } from 'react'
import { History, X } from 'lucide-react'
import { listInventoryMovements } from '../../features/inventory/inventory.service'
import type { InventoryMovement, InventoryProduct } from '../../features/inventory/inventory.types'

interface InventoryMovementsModalProps {
  product: InventoryProduct | null
  onClose: () => void
  refreshKey: number
}

const PAGE_SIZE = 10

function dateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'No disponible'
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function typeLabel(type: InventoryMovement['movement_type']): string {
  if (type === 'ENTRY') return 'Entrada'
  if (type === 'EXIT') return 'Salida'
  return 'Ajuste'
}

export function InventoryMovementsModal({ product, onClose, refreshKey }: InventoryMovementsModalProps): JSX.Element | null {
  const [items, setItems] = useState<InventoryMovement[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!product) return
    let cancelled = false
    setLoading(true)
    setError('')
    listInventoryMovements(product.id, offset, PAGE_SIZE)
      .then((response) => {
        if (cancelled) return
        setItems(response.items)
        setTotal(response.total)
      })
      .catch((requestError: unknown) => {
        if (cancelled) return
        setError(requestError instanceof Error ? requestError.message : 'No se pudo cargar el historial.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [product, offset, refreshKey])

  if (!product) return null

  return (
    <div className="inventory-modal-overlay">
      <section className="inventory-modal inventory-history-modal" role="dialog" aria-modal="true" aria-labelledby="inventory-history-title">
        <header className="inventory-modal-header">
          <div className="inventory-modal-icon"><History size={22} /></div>
          <div>
            <span className="eyebrow">TRAZABILIDAD</span>
            <h2 id="inventory-history-title">Historial de existencias</h2>
            <p>{product.name} · {product.sku}</p>
          </div>
          <button type="button" className="inventory-modal-close" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
        </header>

        {error && <p className="inventory-form-error" role="alert">{error}</p>}
        {loading ? (
          <div className="inventory-table-state"><span className="inventory-loader" />Consultando movimientos...</div>
        ) : items.length === 0 ? (
          <div className="inventory-table-state"><History size={30} /><strong>Sin movimientos registrados</strong><p>Esta prenda todavía no tiene movimientos de inventario.</p></div>
        ) : (
          <div className="inventory-history-list">
            {items.map((item) => (
              <article className="inventory-history-item" key={item.id}>
                <div className={`inventory-history-mark movement-${item.movement_type.toLowerCase()}`}>
                  {item.quantity > 0 ? '+' : ''}{item.quantity}
                </div>
                <div className="inventory-history-main">
                  <div className="inventory-history-title-row">
                    <strong>{typeLabel(item.movement_type)}</strong>
                    <span>{dateTime(item.created_at)}</span>
                  </div>
                  <p>{item.reason}</p>
                  <small>Responsable: {item.user_full_name}</small>
                </div>
                <div className="inventory-history-balance">
                  <small>Antes / Después</small>
                  <strong>{item.stock_before} → {item.stock_after}</strong>
                </div>
              </article>
            ))}
          </div>
        )}

        <footer className="inventory-pagination">
          <span>{total} movimientos registrados</span>
          <div>
            <button type="button" onClick={() => setOffset((value) => Math.max(0, value - PAGE_SIZE))} disabled={offset === 0 || loading}>Anterior</button>
            <button type="button" onClick={() => setOffset((value) => value + PAGE_SIZE)} disabled={offset + PAGE_SIZE >= total || loading}>Siguiente</button>
          </div>
        </footer>
      </section>
    </div>
  )
}
