import type { JSX } from 'react'
import { ShieldCheck } from 'lucide-react'
import { LoginForm } from '../components/organisms/LoginForm'
import { AuthTemplate } from '../components/templates/AuthTemplate'

export function LoginPage(): JSX.Element {
  return (
    <AuthTemplate>
      <div className="login-heading">
        <span className="login-icon"><ShieldCheck size={22} /></span>
        <span className="eyebrow">BIENVENIDO DE NUEVO</span>
        <h2>Iniciar sesión</h2>
        <p>Ingresa tus credenciales para continuar.</p>
      </div>
      <LoginForm />
      <p className="login-help">¿No tienes acceso? Comunícate con el administrador del sistema.</p>
    </AuthTemplate>
  )
}
