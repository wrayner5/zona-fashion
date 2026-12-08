import { Fragment, useState, type JSX } from 'react'
import { ChevronDown, ChevronUp, Wallet } from 'lucide-react'
import type { AccountPayable } from '../../features/purchases/purchases.types'

interface PayablesTableProps {
  items: AccountPayable[]
  loading: boolean
  isAdmin: boolean
  onPayment: (payable: AccountPayable) => void
}

const currency = (value: number): string => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 0
}).format(value)

const methodLabel: Record<string, string> = {
  CASH: 'Efectivo', BANK_TRANSFER: 'Transferencia', NEQUI: 'Nequi', BANCOLOMBIA: 'Bancolombia', OTHER: 'Otro'
}

export function PayablesTable({ items, loading, isAdmin, onPayment }: PayablesTableProps): JSX.Element {
  const [expanded, setExpanded] = useState<number | null>(null)
  if (loading && items.length === 0) return <div className="purchase-table-state"><span className="purchase-loader" /><p>Cargando cuentas por pagar...</p></div>
  if (items.length === 0) return <div className="purchase-table-state"><Wallet size={34} /><strong>No hay cuentas por pagar</strong><p>Las deudas aparecerán cuando confirmes compras con saldo pendiente.</p></div>

  return (
    <div className="purchase-table-wrap">
      <table className="purchase-table payable-table">
        <thead><tr><th>PROVEEDOR</th><th>FACTURA</th><th>TOTAL</th><th>ABONADO</th><th>SALDO</th><th>VENCIMIENTO</th><th>ESTADO</th><th>ACCIONES</th></tr></thead>
        <tbody>
          {items.map((payable) => (
            <Fragment key={payable.id}>
              <tr>
                <td><strong>{payable.supplier_name}</strong></td>
                <td>{payable.invoice_number || `Compra #${payable.purchase_id}`}</td>
                <td>{currency(Number(payable.total_amount))}</td>
                <td>{currency(Number(payable.paid_amount))}</td>
                <td className="purchase-money">{currency(Number(payable.balance))}</td>
                <td><span className={payable.is_overdue ? 'payable-overdue' : ''}>{payable.due_date || '—'}{payable.is_overdue && <small>Vencida</small>}</span></td>
                <td><span className={`purchase-status purchase-status-${payable.status.toLowerCase()}`}>{payable.status === 'OPEN' ? 'Pendiente' : payable.status === 'PARTIAL' ? 'Parcial' : 'Pagada'}</span></td>
                <td><div className="purchase-row-actions">
                  <button type="button" onClick={() => setExpanded(expanded === payable.id ? null : payable.id)} title="Ver historial de pagos" aria-label="Ver historial de pagos">{expanded === payable.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>
                  {isAdmin && Number(payable.balance) > 0 && <button type="button" className="purchase-action-confirm" onClick={() => onPayment(payable)} title="Registrar abono" aria-label="Registrar abono"><Wallet size={16} /></button>}
                </div></td>
              </tr>
              {expanded === payable.id && (
                <tr key={`${payable.id}-payments`} className="payable-expanded-row"><td colSpan={8}>
                  <div className="payable-payment-history">
                    <strong>Historial de pagos</strong>
                    {payable.payments.length === 0 ? <p>No hay abonos registrados.</p> : payable.payments.map((payment) => (
                      <div className="payable-payment-entry" key={payment.id}>
                        <span>{new Date(payment.paid_at).toLocaleString('es-CO')}</span>
                        <span>{methodLabel[payment.payment_method] || payment.payment_method}</span>
                        <span>{payment.registered_by_name}</span>
                        <strong>{currency(Number(payment.amount))}</strong>
                      </div>
                    ))}
                  </div>
                </td></tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
