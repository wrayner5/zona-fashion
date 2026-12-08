import { useState, type FormEvent, type JSX } from 'react'
import { X } from 'lucide-react'

import { AppButton } from '../atoms/AppButton'
import { TextInput } from '../atoms/TextInput'
import { FormField } from '../molecules/FormField'
import type { AccountPayable, PaymentMethod, SupplierPaymentPayload } from '../../features/purchases/purchases.types'

interface SupplierPaymentModalProps {
  payable: AccountPayable | null
  onClose: () => void
  onSave: (payload: SupplierPaymentPayload) => Promise<void>
}

const currency = (value: number): string => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 2
}).format(value)

export function SupplierPaymentModal({ payable, onClose, onSave }: SupplierPaymentModalProps): JSX.Element | null {
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod | ''>('')
  const [reference, setReference] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (!payable) return null

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) {
      setError('Ingresa un valor de abono mayor que cero.')
      return
    }
    if (!payable) {
      return
    }
    if (value > Number(payable.balance)) {
      setError('El abono no puede superar el saldo pendiente.')
      return
    }
    if (!method) {
      setError('Selecciona el medio de pago.')
      return
    }
    setSaving(true)
    try {
      await onSave({ amount: value.toFixed(2), payment_method: method, reference: reference.trim() || null })
      onClose()
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo registrar el abono.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="purchase-modal-overlay">
      <section className="purchase-modal" role="dialog" aria-modal="true" aria-labelledby="supplier-payment-title">
        <header className="purchase-modal-header">
          <div><span className="eyebrow">CUENTAS POR PAGAR</span><h2 id="supplier-payment-title">Registrar abono</h2><p>{payable.supplier_name} · Factura {payable.invoice_number || 'sin número'}</p></div>
          <button type="button" className="purchase-modal-close" onClick={onClose} disabled={saving} aria-label="Cerrar"><X size={20} /></button>
        </header>
        <div className="purchase-confirm-total"><span>Saldo pendiente</span><strong>{currency(Number(payable.balance))}</strong></div>
        <form className="purchase-form" onSubmit={handleSubmit}>
          <FormField id="supplier-payment-amount" label="Valor del abono">
            <TextInput id="supplier-payment-amount" type="number" min="0.01" max={Number(payable.balance)} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required disabled={saving} />
          </FormField>
          <FormField id="supplier-payment-method" label="Medio de pago">
            <select id="supplier-payment-method" className="purchase-select" value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod | '')} required disabled={saving}>
              <option value="">Selecciona un medio</option>
              <option value="CASH">Efectivo</option>
              <option value="BANK_TRANSFER">Transferencia bancaria</option>
              <option value="NEQUI">Nequi</option>
              <option value="BANCOLOMBIA">Bancolombia</option>
              <option value="OTHER">Otro</option>
            </select>
          </FormField>
          <FormField id="supplier-payment-reference" label="Referencia del pago">
            <TextInput id="supplier-payment-reference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={100} placeholder="Opcional" disabled={saving} />
          </FormField>
          {error && <p className="purchase-form-error" role="alert">{error}</p>}
          <footer className="purchase-modal-actions"><button type="button" className="purchase-secondary-button" onClick={onClose} disabled={saving}>Cancelar</button><AppButton type="submit" loading={saving}>Guardar abono</AppButton></footer>
        </form>
      </section>
    </div>
  )
}
