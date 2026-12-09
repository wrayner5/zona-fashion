
import { useState, type JSX } from 'react'

import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Wallet,
  Truck,
  ShoppingBag,
  RotateCcw,
  ChartNoAxesCombined,
  Users,
  FileBarChart,
  Bot,
  Bell,
  Search,
  ChevronRight,
  LogOut,

  Menu,
  X,
  type LucideIcon
} from 'lucide-react'

import senaLogo from '../assets/sena-logo.png'

import { useAuth } from '../features/auth/AuthContext'
import { DashboardPage } from '../pages/DashboardPage'
import type { ModuleKey } from '../types/navigation'
import { UsersPage } from '../pages/UsersPage'
import { InventoryPage } from '../pages/InventoryPage'
import { SuppliersPage } from '../pages/SuppliersPage'
import { PurchasesPage } from '../pages/PurchasesPage'
import { SalesPage } from '../pages/SalesPage'
import { CashPage } from '../pages/CashPage'
import { ReturnsPage } from '../pages/ReturnsPage'
import { FinancePage } from '../pages/FinancePage'
import { ReportsPage } from '../pages/ReportsPage'
import { AssistantPage } from '../pages/AssistantPage'

interface NavigationItem {
  id: ModuleKey
  label: string
  icon: LucideIcon
}

interface AppLayoutProps {
  onExit: () => void
}

const navigation: NavigationItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inventory', label: 'Inventario', icon: Package },
  { id: 'sales', label: 'Punto de venta', icon: ShoppingCart },
  { id: 'cash', label: 'Control de caja', icon: Wallet },
  { id: 'suppliers', label: 'Proveedores', icon: Truck },
  { id: 'purchases', label: 'Compras por lote', icon: ShoppingBag },
  { id: 'returns', label: 'Devoluciones', icon: RotateCcw },
  { id: 'finance', label: 'Finanzas', icon: ChartNoAxesCombined },
  { id: 'users', label: 'Usuarios', icon: Users },
  { id: 'reports', label: 'Reportes', icon: FileBarChart },
  { id: 'assistant', label: 'Asistente IA', icon: Bot },
]

const moduleDescriptions: Record<ModuleKey, string> = {
  dashboard: 'Resumen general del negocio.',
  inventory: 'Administración de prendas y existencias.',
  sales: 'Registro de ventas y pagos.',
  cash: 'Apertura, arqueo y cierre de caja.',
  suppliers: 'Directorio e historial de proveedores.',
  purchases: 'Registro de compras y entradas de mercancía.',
  returns: 'Control de devoluciones y anulaciones.',
  finance: 'Control financiero del negocio.',
  users: 'Administración de usuarios y permisos.',
  reports: 'Informes comerciales y exportaciones.',
  assistant: 'Asistente virtual local de Zona Fashion.',
  settings: 'Configuración y mantenimiento del sistema.'
}

function ModulePlaceholder({
  title,
  description,
  icon: Icon
}: {
  title: string
  description: string
  icon: LucideIcon
}): JSX.Element {
  return (
    <section className="module-placeholder">
      <div className="placeholder-icon">
        <Icon size={34} strokeWidth={1.5} />
      </div>

      <span className="eyebrow">ZONA FASHION · MÓDULO</span>

      <h2>{title}</h2>

      <p>{description}</p>

      <div className="placeholder-status">
        <span />
        Pantalla pendiente de desarrollo e integración
      </div>
    </section>
  )
}

function AppLayout({ onExit }: AppLayoutProps): JSX.Element {
  const { user, logout } = useAuth()

  const [activeModule, setActiveModule] =
    useState<ModuleKey>('dashboard')

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')

  const roleLabel =
    user?.role === 'ADMIN'
      ? 'Administrador'
      : user?.role === 'CASHIER'
        ? 'Cajero'
        : 'Vista de desarrollo'

  // El cajero no debe ver la opción de administración de usuarios.
  // La autorización real también debe validarse en el backend.
  const visibleNavigation = navigation.filter(
    (item) =>
      !user ||
      user.role === 'ADMIN' ||
      (item.id !== 'users' && item.id !== 'finance' && item.id !== 'reports')
  )

  const activeItem =
    visibleNavigation.find((item) => item.id === activeModule) ??
    visibleNavigation[0]

  const ActiveIcon = activeItem.icon

  const filteredNavigation = visibleNavigation.filter((item) =>
    item.label.toLowerCase().includes(search.trim().toLowerCase())
  )

  const changeModule = (module: ModuleKey): void => {
    const moduleIsVisible = visibleNavigation.some(
      (item) => item.id === module
    )

    if (!moduleIsVisible) {
      return
    }

    setActiveModule(module)
    setSidebarOpen(false)
  }

  const handleExit = (): void => {
    void logout()
    onExit()
  }

  const renderContent = (): JSX.Element => {
    if (activeItem.id === 'dashboard') {
      return <DashboardPage onNavigate={changeModule} />
    }

    if (activeItem.id === 'users') {
      return <UsersPage />
    }

    if (activeItem.id === 'inventory') {
      return <InventoryPage />
    }

    if (activeItem.id === 'suppliers') {
      return <SuppliersPage />
    }

    if (activeItem.id === 'purchases') {
      return <PurchasesPage />
    }
    if (activeItem.id === 'sales') {
      return <SalesPage />
    }
    if (activeItem.id === 'cash') {
      return <CashPage />
    }
    if (activeItem.id === 'returns') {
      return <ReturnsPage />
    }
    if (activeItem.id === 'finance') {
      return <FinancePage onNavigate={changeModule} />
    }
    if (activeItem.id === 'reports') {
      return <ReportsPage />
    }
    if (activeItem.id === 'assistant') {
      return <AssistantPage />
    }
    return (
      <ModulePlaceholder
        title={activeItem.label}
        description={moduleDescriptions[activeItem.id]}
        icon={ActiveIcon}
      />
    )
  }
  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Cerrar menú"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}
      >
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <img src={senaLogo} alt="SENA" width={25} height={25} />
          </div>

          <div>
            <h1>ZONA FASHION</h1>
            <span>GESTIÓN COMERCIAL</span>
          </div>

          <button
            type="button"
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Cerrar navegación"
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-section-label">
          MENÚ PRINCIPAL
        </div>

        <nav
          className="sidebar-navigation"
          aria-label="Navegación principal"
        >
          {visibleNavigation.map((item) => {
            const Icon = item.icon
            const selected = activeItem.id === item.id

            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${
                  selected ? 'nav-item-active' : ''
                }`}
                onClick={() => changeModule(item.id)}
                aria-current={selected ? 'page' : undefined}
              >
                <Icon size={19} strokeWidth={1.8} />

                <span>{item.label}</span>

                {selected && (
                  <ChevronRight
                    size={15}
                    className="nav-chevron"
                  />
                )}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon">
              <Bot size={21} />
            </div>

            <strong>¿Necesitas ayuda?</strong>

            <span>
              Consulta el asistente de Zona Fashion.
            </span>

            <button
              type="button"
              onClick={() => changeModule('assistant')}
            >
              Consultar asistente
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="sidebar-version">
            <span className="online-dot" />
            Vista de desarrollo
            <span>· v1.0</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu size={22} />
            </button>

            <div>
              <span className="breadcrumb">ZONA FASHION</span>
              <h2>{activeItem.label}</h2>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="global-search">
              <Search size={17} />

              <input
                type="search"
                placeholder="Buscar módulo..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Buscar módulo"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpiar búsqueda"
                >
                  <X size={15} />
                </button>
              )}
            </label>

            <button
              type="button"
              className="notification-button"
              aria-label="Notificaciones"
              title="Notificaciones"
            >
              <Bell size={19} />
              <span />
            </button>

            <div className="topbar-profile">
              <div className="profile-avatar">
                {user?.full_name?.trim().charAt(0).toUpperCase() || 'ZF'}
              </div>

              <div className="profile-data">
                <strong>
                  {user?.full_name ?? 'Vista de desarrollo'}
                </strong>

                <span>
                  {user ? roleLabel : 'Sin sesión autenticada'}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="exit-preview"
              onClick={handleExit}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <div className="page-content">
          {search.trim() ? (
            <section className="module-search-results">
              <h3>Buscar módulo</h3>

              {filteredNavigation.map((item) => {
                const Icon = item.icon

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      changeModule(item.id)
                      setSearch('')
                    }}
                  >
                    <Icon size={18} />
                    {item.label}
                    <ChevronRight size={16} />
                  </button>
                )
              })}

              {filteredNavigation.length === 0 && (
                <p>No se encontraron módulos.</p>
              )}
            </section>
          ) : (
            renderContent()
          )}
        </div>
      </main>
    </div>
  )
}

export default AppLayout
