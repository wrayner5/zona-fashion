import type { JSX } from 'react'
import AppLayout from './layouts/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { useAuth } from './features/auth/AuthContext'

export default function App(): JSX.Element {
  const { user } = useAuth()
  return user ? <AppLayout onExit={() => undefined} /> : <LoginPage />
}
