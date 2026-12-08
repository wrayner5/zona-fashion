import { useEffect, useState, type FormEvent, type JSX } from 'react'

import { X, UserRoundPlus } from 'lucide-react'

import { AppButton } from '../atoms/AppButton'
import { TextInput } from '../atoms/TextInput'
import { FormField } from '../molecules/FormField'

import type { AuthUser, UserRole } from '../../features/auth/auth.types'

import type {
  UserCreatePayload,
  UserUpdatePayload
} from '../../features/users/users.types'

interface UserFormModalProps {
  mode: 'create' | 'edit' | null
  user: AuthUser | null
  currentUserId: number | null
  onClose: () => void
  onSave: (
    payload: UserCreatePayload | UserUpdatePayload
  ) => Promise<void>
}

interface UserFormState {
  username: string
  full_name: string
  password: string
  role: UserRole
}

const emptyForm: UserFormState = {
  username: '',
  full_name: '',
  password: '',
  role: 'CASHIER'
}

export function UserFormModal({
  mode,
  user,
  currentUserId,
  onClose,
  onSave
}: UserFormModalProps): JSX.Element | null {
  const [form, setForm] = useState<UserFormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const isEditing = mode === 'edit'
  const editingOwnAccount =
    Boolean(user && user.id === currentUserId)

  useEffect(() => {
    if (!mode) return

    setError('')
    setForm(
      user
        ? {
            username: user.username,
            full_name: user.full_name,
            password: '',
            role: user.role
          }
        : emptyForm
    )
  }, [mode, user])

  if (!mode) return null

  function changeField<K extends keyof UserFormState>(
    field: K,
    value: UserFormState[K]
  ): void {
    setForm((current) => ({
      ...current,
      [field]: value
    }))
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault()
    setError('')

    if (!form.username.trim() || !form.full_name.trim()) {
      setError('Completa el nombre y el nombre de usuario.')
      return
    }

    if (!isEditing && form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }

    setSaving(true)

    try {
      if (isEditing) {
        const payload: UserUpdatePayload = {
          username: form.username.trim().toLowerCase(),
          full_name: form.full_name.trim(),
          role: form.role
        }

        await onSave(payload)
      } else {
        const payload: UserCreatePayload = {
          username: form.username.trim().toLowerCase(),
          full_name: form.full_name.trim(),
          password: form.password,
          role: form.role
        }

        await onSave(payload)
      }

      onClose()
    } catch (saveError: unknown) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'No se pudo guardar el usuario.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="users-modal-overlay">
      <section
        className="users-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="users-form-title"
      >
        <header className="users-modal-header">
          <div className="users-modal-heading-icon">
            <UserRoundPlus size={22} />
          </div>

          <div>
            <span className="eyebrow">
              ADMINISTRACIÓN DE CUENTAS
            </span>

            <h2 id="users-form-title">
              {isEditing ? 'Editar usuario' : 'Nuevo usuario'}
            </h2>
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

        <form onSubmit={handleSubmit} className="users-form">
          <FormField id="users-full-name" label="Nombre completo">
            <TextInput
              id="users-full-name"
              value={form.full_name}
              onChange={(event) =>
                changeField('full_name', event.target.value)
              }
              placeholder="Nombre y apellidos"
              maxLength={120}
              required
              disabled={saving}
            />
          </FormField>

          <FormField
            id="users-username"
            label="Nombre de usuario"
            hint="Se guardará en minúsculas."
          >
            <TextInput
              id="users-username"
              value={form.username}
              onChange={(event) =>
                changeField('username', event.target.value)
              }
              placeholder="Ejemplo: maria.cajera"
              minLength={3}
              maxLength={50}
              required
              disabled={saving}
            />
          </FormField>

          <FormField
            id="users-role"
            label="Rol de acceso"
            hint={
              editingOwnAccount
                ? 'No puedes cambiar tu propio rol.'
                : 'El rol determina las operaciones permitidas.'
            }
          >
            <select
              id="users-role"
              className="users-select"
              value={form.role}
              onChange={(event) =>
                changeField('role', event.target.value as UserRole)
              }
              disabled={saving || editingOwnAccount}
            >
              <option value="CASHIER">Cajero</option>
              <option value="ADMIN">Administrador</option>
            </select>
          </FormField>

          {!isEditing && (
            <FormField
              id="users-password"
              label="Contraseña inicial"
              hint="Debe contener al menos 8 caracteres."
            >
              <TextInput
                id="users-password"
                type="password"
                value={form.password}
                onChange={(event) =>
                  changeField('password', event.target.value)
                }
                placeholder="Escribe una contraseña"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                required
                disabled={saving}
              />
            </FormField>
          )}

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
              className="users-save-button"
            >
              {isEditing ? 'Guardar cambios' : 'Crear usuario'}
            </AppButton>
          </div>
        </form>
      </section>
    </div>
  )
}
