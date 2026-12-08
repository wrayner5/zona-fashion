import { useState, type FormEvent } from 'react'
import type { JSX } from 'react'
import axios from 'axios'
import { Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { AppButton } from '../atoms/AppButton'
import { TextInput } from '../atoms/TextInput'
import { FormField } from '../molecules/FormField'
import { useAuth } from '../../features/auth/AuthContext'

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (error.code === 'ERR_NETWORK') {
      return 'No se pudo conectar con el servidor. Verifica que FastAPI esté iniciado y que la dirección de la API sea correcta.'
    }
    if (error.code === 'ECONNABORTED') return 'El servidor tardó demasiado en responder. Inténtalo de nuevo.'
  }
  return 'Ocurrió un error al iniciar sesión. Revisa los datos e inténtalo de nuevo.'
}

export function LoginForm(): JSX.Element {
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setErrorMessage('')
    setSubmitting(true)
    try {
      await login(username.trim().toLowerCase(), password)
    } catch (error: unknown) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <FormField id="username" label="Usuario">
        <div className="input-with-icon">
          <UserRound size={18} aria-hidden="true" />
          <TextInput
            id="username"
            name="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Escribe tu usuario"
            autoComplete="username"
            minLength={3}
            maxLength={50}
            required
            disabled={submitting}
          />
        </div>
      </FormField>

      <FormField id="password" label="Contraseña">
        <div className="input-with-icon input-with-action">
          <LockKeyhole size={18} aria-hidden="true" />
          <TextInput
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Escribe tu contraseña"
            autoComplete="current-password"
            maxLength={128}
            required
            disabled={submitting}
          />
          <button
            className="password-toggle"
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            disabled={submitting}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </FormField>

      {errorMessage ? <p className="login-error" role="alert">{errorMessage}</p> : null}

      <AppButton type="submit" loading={submitting}>
        Ingresar al sistema <span aria-hidden="true">→</span>
      </AppButton>
    </form>
  )
}
