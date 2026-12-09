import type { JSX } from 'react'
import {
  ArrowRight,
  Package,
  ShoppingCart,
  Wallet,
  Users
} from 'lucide-react'

import { useAuth } from '../features/auth/AuthContext'
import type { ModuleKey } from '../types/navigation'
import './DashboardPage.css'
import { DashboardCharts } from './DashboardCharts'

interface DashboardPageProps {
  onNavigate: (module: ModuleKey) => void
}

export function DashboardPage({
  onNavigate
}: DashboardPageProps): JSX.Element {
  const { user } = useAuth()

  const firstName =
    user?.full_name?.trim().split(/\s+/)[0] ?? 'equipo'

  const roleLabel =
    user?.role === 'ADMIN'
      ? 'Administrador'
      : user?.role === 'CASHIER'
        ? 'Cajero'
        : 'Usuario'

  return (
    <div className="dashboard-page">
      <section className="dashboard-welcome">
        <span className="eyebrow">
          {user ? 'SESIÓN AUTENTICADA' : 'VISTA DE DESARROLLO'}
        </span>

        <h2>
          {user
            ? `Bienvenido/a, ${firstName}.`
            : 'Bienvenido a Zona Fashion.'}
        </h2>

        <p>
          {user
            ? `Tu acceso como ${roleLabel.toLowerCase()} fue validado por la API de Zona Fashion. La información de tu cuenta proviene de PostgreSQL.`
            : 'Estás visualizando el entorno de desarrollo. Para acceder a las funcionalidades protegidas debes iniciar sesión.'}
        </p>

        <div className="connection-status">
          <span className="status-dot" />

          {user
            ? 'Sesión de usuario disponible'
            : 'Modo de desarrollo sin sesión autenticada'}
        </div>
      </section>

      <section className="setup-panel">
        <div className="setup-panel-icon">
          <Package size={24} />
        </div>

        <div>
          <span className="eyebrow">ZONA FASHION</span>

          <h3>Base inicial lista para crecer</h3>

          <p>
            La aplicación está organizada por funcionalidades,
            componentes reutilizables y servicios HTTP. Las operaciones
            de negocio se realizarán mediante FastAPI y se almacenarán
            en PostgreSQL.
          </p>
        </div>
      </section>

      <DashboardCharts />

      <section className="dashboard-shortcuts-section">
        <div className="dashboard-shortcuts-heading">
          <div>
            <span className="eyebrow">ACCESOS RÁPIDOS</span>
            <h3>Explorar módulos</h3>
          </div>
        </div>

        <div className="dashboard-shortcuts">
          <button
            type="button"
            className="dashboard-shortcut"
            onClick={() => onNavigate('inventory')}
          >
            <span className="dashboard-shortcut-icon">
              <Package size={21} />
            </span>

            <span className="dashboard-shortcut-text">
              <strong>Inventario</strong>
              <span>Consultar prendas y existencias</span>
            </span>

            <ArrowRight size={18} />
          </button>

          <button
            type="button"
            className="dashboard-shortcut"
            onClick={() => onNavigate('sales')}
          >
            <span className="dashboard-shortcut-icon">
              <ShoppingCart size={21} />
            </span>

            <span className="dashboard-shortcut-text">
              <strong>Punto de venta</strong>
              <span>Acceder al módulo de ventas</span>
            </span>

            <ArrowRight size={18} />
          </button>

          <button
            type="button"
            className="dashboard-shortcut"
            onClick={() => onNavigate('cash')}
          >
            <span className="dashboard-shortcut-icon">
              <Wallet size={21} />
            </span>

            <span className="dashboard-shortcut-text">
              <strong>Control de caja</strong>
              <span>Consultar operaciones de caja</span>
            </span>

            <ArrowRight size={18} />
          </button>

          {user?.role === 'ADMIN' && (
            <button
              type="button"
              className="dashboard-shortcut"
              onClick={() => onNavigate('users')}
            >
              <span className="dashboard-shortcut-icon">
                <Users size={21} />
              </span>

              <span className="dashboard-shortcut-text">
                <strong>Usuarios</strong>
                <span>Administrar cuentas y permisos</span>
              </span>

              <ArrowRight size={18} />
            </button>
          )}
        </div>
      </section>

      <div className="dashboard-footnote">
        Los indicadores de ventas e inventario aparecerán cuando
        conectemos esos módulos. No se muestran cifras ficticias.
      </div>
    </div>
  )
}