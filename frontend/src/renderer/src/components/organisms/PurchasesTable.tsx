import type { JSX } from 'react'
import { CheckCircle2, Eye, FileText, XCircle } from 'lucide-react'
import type { Purchase } from '../../features/purchases/purchases.types'

interface PurchasesTableProps {
  purchases: Purchase[]
  loading: boolean
  isAdmin: boolean
  onView: (purchase: Purchase) => void
  onConfirm: (purchase: Purchase) => void
  onCancel: (purchase: Purchase) => void
}

const currency = (value: number): string => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 0
}).format(value)

const date = (value: string): string => {
  const parsed = new Date(`${value}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(parsed)
}

const statusLabel: Record<Purchase['status'], string> = {
  DRAFT: 'Borrador', CONFIRMED: 'Confirmada', CANCELLED: 'Cancelada'
}

export function PurchasesTable({ purchases, loading, isAdmin, onView, onConfirm, onCancel }: PurchasesTableProps): JSX.Element {
  if (loading && purchases.length === 0) {
    return <div className="purchase-table-state"><span className="purchase-loader" /><p>Cargando compras...</p></div>
  }
  if (purchases.length === 0) {
    return <div className="purchase-table-state"><FileText size={34} /><strong>No hay compras para mostrar</strong><p>Registra una compra para comenzar el historial.</p></div>
  }

  return (
    <div className="purchase-table-wrap">
      <table className="purchase-table">
        <thead><tr><th>FECHA</th><th>PROVEEDOR</th><th>FACTURA</th><th>PRENDAS</th><th>TOTAL</th><th>ESTADO</th><th>ACCIONES</th></tr></thead>
        <tbody>
          {purchases.map((purchase) => (
            <tr key={purchase.id}>
              <td>{date(purchase.purchase_date)}</td>
              <td><strong>{purchase.supplier_name}</strong></td>
              <td>{purchase.invoice_number || '—'}</td>
              <td>{purchase.items.length}</td>
              <td className="purchase-money">{currency(Number(purchase.total_amount))}</td>
              <td><span className={`purchase-status purchase-status-${purchase.status.toLowerCase()}`}>{statusLabel[purchase.status]}</span></td>
              <td>
                <div className="purchase-row-actions">
                  <button type="button" onClick={() => onView(purchase)} title="Ver detalle" aria-label={`Ver compra ${purchase.id}`}><Eye size={16} /></button>
                  {isAdmin && purchase.status === 'DRAFT' && <>
                    <button type="button" className="purchase-action-confirm" onClick={() => onConfirm(purchase)} title="Confirmar compra" aria-label={`Confirmar compra ${purchase.id}`}><CheckCircle2 size={16} /></button>
                    <button type="button" className="purchase-action-cancel" onClick={() => onCancel(purchase)} title="Cancelar borrador" aria-label={`Cancelar compra ${purchase.id}`}><XCircle size={16} /></button>
                  </>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
