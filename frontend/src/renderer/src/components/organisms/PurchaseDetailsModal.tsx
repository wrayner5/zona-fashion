import type { JSX } from 'react'
import { X } from 'lucide-react'
import type { Purchase } from '../../features/purchases/purchases.types'

interface PurchaseDetailsModalProps {
  purchase: Purchase | null
  onClose: () => void
}

const currency = (value: number): string => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 2
}).format(value)

export function PurchaseDetailsModal({ purchase, onClose }: PurchaseDetailsModalProps): JSX.Element | null {
  if (!purchase) return null
  return (
    <div className="purchase-modal-overlay">
      <section className="purchase-modal purchase-detail-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-detail-title">
        <header className="purchase-modal-header">
          <div><span className="eyebrow">DETALLE DE COMPRA</span><h2 id="purchase-detail-title">Compra #{purchase.id}</h2><p>{purchase.supplier_name} · {purchase.invoice_number || 'Sin factura'}</p></div>
          <button type="button" className="purchase-modal-close" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
        </header>
        <div className="purchase-detail-meta">
          <div><span>Fecha</span><strong>{purchase.purchase_date}</strong></div>
          <div><span>Registró</span><strong>{purchase.created_by_name}</strong></div>
          <div><span>Estado</span><strong>{purchase.status === 'DRAFT' ? 'Borrador' : purchase.status === 'CONFIRMED' ? 'Confirmada' : 'Cancelada'}</strong></div>
        </div>
        <div className="purchase-table-wrap purchase-detail-items">
          <table className="purchase-table">
            <thead><tr><th>SKU</th><th>PRENDA</th><th>VARIANTE</th><th>CANTIDAD</th><th>COSTO UNIT.</th><th>SUBTOTAL</th></tr></thead>
            <tbody>{purchase.items.map((item) => <tr key={item.id}><td>{item.sku}</td><td><strong>{item.product_name}</strong></td><td>{[item.size, item.color].filter(Boolean).join(' / ') || '—'}</td><td>{item.quantity}</td><td>{currency(Number(item.unit_cost))}</td><td className="purchase-money">{currency(Number(item.line_total))}</td></tr>)}</tbody>
          </table>
        </div>
        {purchase.notes && <p className="purchase-detail-notes"><strong>Observaciones:</strong> {purchase.notes}</p>}
        <div className="purchase-total-strip"><span>Total de compra</span><strong>{currency(Number(purchase.total_amount))}</strong></div>
        {purchase.account_payable && <div className="purchase-detail-meta purchase-detail-payable"><div><span>Pagado</span><strong>{currency(Number(purchase.account_payable.paid_amount))}</strong></div><div><span>Saldo</span><strong>{currency(Number(purchase.account_payable.balance))}</strong></div><div><span>Vencimiento</span><strong>{purchase.account_payable.due_date || '—'}</strong></div></div>}
        <footer className="purchase-modal-actions"><button type="button" className="purchase-secondary-button" onClick={onClose}>Cerrar</button></footer>
      </section>
    </div>
  )
}
