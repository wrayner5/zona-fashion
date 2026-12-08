import { useState, type FormEvent, type JSX } from 'react'

import { KeyRound, X } from 'lucide-react'

import { AppButton } from '../atoms/AppButton'
import { TextInput } from '../atoms/TextInput'
import { FormField } from '../molecules/FormField'

import type { AuthUser } from '../../features/auth/auth.types'

interface UserPasswordModalProps {
  user: AuthUser | null
  onClose: () => void
  onSave: (password: string) => Promise<void>
}

export function UserPasswordModal({
  user,
  onClose,
  onSave
}: UserPasswordModalProps): JSX.Element | null {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (!user) return null

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault()
    setError('')

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }

    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setSaving(true)

    try {
      await onSave(password)
      onClose()
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'No se pudo cambiar la contraseña.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="users-modal-overlay">
      <section
        className="users-modal users-password-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="users-password-title"
      >
        <header className="users-modal-header">
          <div className="users-modal-heading-icon">
            <KeyRound size={22} />
          </div>

          <div>
            <span className="eyebrow">
              SEGURIDAD DE LA CUENTA
            </span>

            <h2 id="users-password-title">
              Cambiar contraseña
            </h2>

            <p>{user.full_name}</p>
          </div>

          <button
            type="button"
            className="users-modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
        </header>

        <form className="users-form" onSubmit={handleSubmit}>
          <FormField
            id="users-new-password"
            label="Nueva contraseña"
            hint="Mínimo 8 caracteres."
          >
            <TextInput
              id="users-new-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              required
              disabled={saving}
            />
          </FormField>

          <FormField
            id="users-confirm-password"
            label="Confirmar contraseña"
          >
            <TextInput
              id="users-confirm-password"
              type="password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              required
              disabled={saving}
            />
          </FormField>

          {error && (
            <p className="users-form-error" role="alert">
              {error}
            </p>
          )}

          <div className="users-modal-actions">
            <button
              type="button"
              className="users-button users-button-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancelar
            </button>

            <AppButton
              type="submit"
              loading={saving}
            >
              Actualizar contraseña
            </AppButton>
          </div>
        </form>
      </section>
    </div>
  )
}
