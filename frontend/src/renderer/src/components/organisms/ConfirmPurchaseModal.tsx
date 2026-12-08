import { useEffect, useState, type FormEvent, type JSX } from 'react'
import { CheckCircle2, X } from 'lucide-react'

import { AppButton } from '../atoms/AppButton'
import { TextInput } from '../atoms/TextInput'
import { FormField } from '../molecules/FormField'
import type { PaymentMethod, Purchase, PurchaseConfirmPayload } from '../../features/purchases/purchases.types'

interface ConfirmPurchaseModalProps {
  purchase: Purchase | null
  onClose: () => void
  onConfirm: (payload: PurchaseConfirmPayload) => Promise<void>
}

const currency = (value: number): string => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 2
}).format(value)

export function ConfirmPurchaseModal({ purchase, onClose, onConfirm }: ConfirmPurchaseModalProps): JSX.Element | null {
  const [initialPayment, setInitialPayment] = useState('0')
  const [dueDate, setDueDate] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('')
  const [reference, setReference] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!purchase) return
    setInitialPayment('0')
    setDueDate('')
    setPaymentMethod('')
    setReference('')
    setError('')
  }, [purchase])

  if (!purchase) return null

  const total = Number(purchase.total_amount)
  const paid = Number(initialPayment || 0)
  const balance = total - paid

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    if (!Number.isFinite(paid) || paid < 0 || paid > total) {
      setError('El pago inicial debe estar entre cero y el total de la compra.')
      return
    }
    if (balance > 0 && !dueDate) {
      setError('Indica la fecha de vencimiento de la cuenta por pagar.')
      return
    }
    if (paid > 0 && !paymentMethod) {
      setError('Selecciona el medio del pago inicial.')
      return
    }
    setSaving(true)
    try {
      await onConfirm({
        initial_payment: paid.toFixed(2),
        due_date: balance > 0 ? dueDate : (dueDate || null),
        payment_method: paid > 0 ? paymentMethod as PaymentMethod : null,
        payment_reference: reference.trim() || null
      })
      onClose()
    } catch (confirmError: unknown) {
      setError(confirmError instanceof Error ? confirmError.message : 'No se pudo confirmar la compra.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="purchase-modal-overlay">
      <section className="purchase-modal purchase-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-confirm-title">
        <header className="purchase-modal-header">
          <div><span className="eyebrow">CONFIRMAR INGRESO A INVENTARIO</span><h2 id="purchase-confirm-title">Confirmar compra #{purchase.id}</h2><p>{purchase.supplier_name} · {purchase.invoice_number || 'Sin número de factura'}</p></div>
          <button type="button" className="purchase-modal-close" onClick={onClose} disabled={saving} aria-label="Cerrar"><X size={20} /></button>
        </header>
        <div className="purchase-confirm-total"><span>Total de la compra</span><strong>{currency(total)}</strong></div>
        <form className="purchase-form" onSubmit={handleSubmit}>
          <FormField id="purchase-initial-payment" label="Pago inicial">
            <TextInput id="purchase-initial-payment" type="number" min="0" max={total} step="0.01" value={initialPayment} onChange={(event) => setInitialPayment(event.target.value)} disabled={saving} />
          </FormField>
          <div className="purchase-confirm-balance"><span>Saldo que quedará pendiente</span><strong>{currency(Math.max(0, balance))}</strong></div>
          {paid > 0 && (
            <>
              <FormField id="purchase-payment-method" label="Medio de pago inicial">
                <select id="purchase-payment-method" className="purchase-select" value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod | '')} required disabled={saving}>
                  <option value="">Selecciona un medio</option>
                  <option value="CASH">Efectivo</option>
                  <option value="BANK_TRANSFER">Transferencia bancaria</option>
                  <option value="NEQUI">Nequi</option>
                  <option value="BANCOLOMBIA">Bancolombia</option>
                  <option value="OTHER">Otro</option>
                </select>
              </FormField>
              <FormField id="purchase-payment-reference" label="Referencia del pago">
                <TextInput id="purchase-payment-reference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={100} placeholder="Opcional" disabled={saving} />
              </FormField>
            </>
          )}
          {balance > 0 && (
            <FormField id="purchase-due-date" label="Fecha de vencimiento de la deuda">
              <TextInput id="purchase-due-date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} min={purchase.purchase_date} required disabled={saving} />
            </FormField>
          )}
          {balance === 0 && <div className="purchase-inline-success"><CheckCircle2 size={17} /> La compra quedará pagada en su totalidad.</div>}
          {error && <p className="purchase-form-error" role="alert">{error}</p>}
          <footer className="purchase-modal-actions"><button type="button" className="purchase-secondary-button" onClick={onClose} disabled={saving}>Volver</button><AppButton type="submit" loading={saving}>Confirmar compra</AppButton></footer>
        </form>
      </section>
    </div>
  )
}
