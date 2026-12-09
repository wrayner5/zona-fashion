import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'
import { AuthProvider } from './features/auth/AuthContext'

// Estilos globales y diseño de la aplicación.
import './assets/global.css'
import './assets/dashboard.css'
import './assets/visual-theme.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('No se encontró el elemento #root en renderer/index.html')
}

createRoot(rootElement).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>
)