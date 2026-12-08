import { useEffect, useState, type FormEvent, type JSX } from 'react'
import { Building2, X } from 'lucide-react'

import { AppButton } from '../atoms/AppButton'
import { TextInput } from '../atoms/TextInput'
import { FormField } from '../molecules/FormField'

import type { Supplier } from '../../features/suppliers/suppliers.types'
import type { SupplierCreatePayload, SupplierUpdatePayload } from '../../features/suppliers/suppliers.types'

interface SupplierFormModalProps {
  mode: 'create' | 'edit' | null
  supplier: Supplier | null
  onClose: () => void
  onSave: (payload: SupplierCreatePayload | SupplierUpdatePayload) => Promise<void>
}

interface SupplierFormState {
  name: string
  tax_id: string
  contact_name: string
  phone: string
  email: string
  address: string
  notes: string
}

const emptyForm: SupplierFormState = {
  name: '',
  tax_id: '',
  contact_name: '',
  phone: '',
  email: '',
  address: '',
  notes: ''
}

function optionalValue(value: string): string | null {
  const normalized = value.trim()
  return normalized.length > 0 ? normalized : null
}

export function SupplierFormModal({
  mode,
  supplier,
  onClose,
  onSave
}: SupplierFormModalProps): JSX.Element | null {
  const [form, setForm] = useState<SupplierFormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const isEditing = mode === 'edit'

  useEffect(() => {
    if (!mode) return

    setError('')
    setForm(supplier ? {
      name: supplier.name,
      tax_id: supplier.tax_id ?? '',
      contact_name: supplier.contact_name ?? '',
      phone: supplier.phone ?? '',
      email: supplier.email ?? '',
      address: supplier.address ?? '',
      notes: supplier.notes ?? ''
    } : emptyForm)
  }, [mode, supplier])

  if (!mode) return null

  function updateField<K extends keyof SupplierFormState>(
    field: K,
    value: SupplierFormState[K]
  ): void {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')

    if (form.name.trim().length < 2) {
      setError('El nombre del proveedor debe tener al menos 2 caracteres.')
      return
    }

    setSaving(true)

    const commonFields = {
      name: form.name.trim(),
      tax_id: optionalValue(form.tax_id),
      contact_name: optionalValue(form.contact_name),
      phone: optionalValue(form.phone),
      email: optionalValue(form.email),
      address: optionalValue(form.address),
      notes: optionalValue(form.notes)
    }

    try {
      await onSave(commonFields)
      onClose()
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar el proveedor.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="suppliers-modal-overlay">
      <section
        className="suppliers-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="supplier-form-title"
      >
        <header className="suppliers-modal-header">
          <div className="suppliers-modal-icon"><Building2 size={22} /></div>
          <div>
            <span className="eyebrow">DIRECTORIO COMERCIAL</span>
            <h2 id="supplier-form-title">
              {isEditing ? 'Editar proveedor' : 'Registrar proveedor'}
            </h2>
          </div>
          <button
            type="button"
            className="suppliers-modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar formulario"
          >
            <X size={19} />
          </button>
        </header>

        <form className="suppliers-form" onSubmit={handleSubmit}>
          <FormField id="supplier-name" label="Nombre o razón social">
            <TextInput
              id="supplier-name"
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
              placeholder="Nombre del proveedor"
              minLength={2}
              maxLength={140}
              autoComplete="organization"
              required
              disabled={saving}
            />
          </FormField>

          <div className="suppliers-form-grid">
            <FormField id="supplier-tax-id" label="NIT / Documento">
              <TextInput
                id="supplier-tax-id"
                value={form.tax_id}
                onChange={(event) => updateField('tax_id', event.target.value)}
                placeholder="Número de identificación"
                maxLength={30}
                disabled={saving}
              />
            </FormField>
            <FormField id="supplier-contact" label="Persona de contacto">
              <TextInput
                id="supplier-contact"
                value={form.contact_name}
                onChange={(event) => updateField('contact_name', event.target.value)}
                placeholder="Nombre del contacto"
                maxLength={120}
                disabled={saving}
              />
            </FormField>
          </div>

          <div className="suppliers-form-grid">
            <FormField id="supplier-phone" label="Teléfono">
              <TextInput
                id="supplier-phone"
                value={form.phone}
                onChange={(event) => updateField('phone', event.target.value)}
                placeholder="Número de teléfono"
                maxLength={30}
                autoComplete="tel"
                disabled={saving}
              />
            </FormField>
            <FormField id="supplier-email" label="Correo electrónico">
              <TextInput
                id="supplier-email"
                type="email"
                value={form.email}
                onChange={(event) => updateField('email', event.target.value)}
                placeholder="correo@proveedor.com"
                maxLength={254}
                autoComplete="email"
                disabled={saving}
              />
            </FormField>
          </div>

          <FormField id="supplier-address" label="Dirección">
            <TextInput
              id="supplier-address"
              value={form.address}
              onChange={(event) => updateField('address', event.target.value)}
              placeholder="Dirección del proveedor"
              maxLength={255}
              disabled={saving}
            />
          </FormField>

          <FormField id="supplier-notes" label="Observaciones">
            <textarea
              id="supplier-notes"
              className="suppliers-textarea"
              value={form.notes}
              onChange={(event) => updateField('notes', event.target.value)}
              placeholder="Información adicional (opcional)"
              maxLength={4000}
              rows={3}
              disabled={saving}
            />
          </FormField>

          {error && <p className="suppliers-form-error" role="alert">{error}</p>}

          <footer className="suppliers-modal-actions">
            <button
              type="button"
              className="suppliers-cancel-button"
              onClick={onClose}
              disabled={saving}
            >
              Cancelar
            </button>
            <AppButton type="submit" loading={saving}>
              {isEditing ? 'Guardar cambios' : 'Guardar proveedor'}
            </AppButton>
          </footer>
        </form>
      </section>
    </div>
  )
}
