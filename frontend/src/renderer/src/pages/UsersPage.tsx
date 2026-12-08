import {
  useCallback,
  useEffect,
  useState,
  type JSX
} from 'react'

import axios from 'axios'

import {
  Search,
  UserPlus,
  RefreshCw,
  Users
} from 'lucide-react'

import { AppButton } from '../components/atoms/AppButton'
import { TextInput } from '../components/atoms/TextInput'

import { UsersTable } from '../components/organisms/UsersTable'
import { UserFormModal } from '../components/organisms/UserFormModal'
import { UserPasswordModal } from '../components/organisms/UserPasswordModal'

import { useAuth } from '../features/auth/AuthContext'
import type { AuthUser, UserRole } from '../features/auth/auth.types'

import {
  createUser,
  listUsers,
  updateUser,
  updateUserPassword,
  updateUserStatus
} from '../features/users/users.service'

import type {
  UserCreatePayload,
  UserUpdatePayload
} from '../features/users/users.types'

import '../features/users/users.css'

const PAGE_SIZE = 10

type RoleFilter = 'ALL' | UserRole
type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE'

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail: unknown = error.response?.data?.detail

    if (typeof detail === 'string') {
      return detail
    }

    if (Array.isArray(detail)) {
      return detail
        .map((item: { msg?: string }) => item.msg ?? '')
        .filter(Boolean)
        .join(' ')
    }

    if (!error.response) {
      return 'No se pudo conectar con FastAPI. Comprueba que el servidor esté iniciado.'
    }

    if (error.response.status === 403) {
      return 'No tienes permisos de administrador para esta operación.'
    }

    return `Ocurrió un error al comunicarse con el servidor (${error.response.status}).`
  }

  return error instanceof Error
    ? error.message
    : 'Ocurrió un error inesperado.'
}

export function UsersPage(): JSX.Element {
  const { user: currentUser } = useAuth()

  const [users, setUsers] = useState<AuthUser[]>([])
  const [total, setTotal] = useState(0)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL')
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>('ALL')

  const [offset, setOffset] = useState(0)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formMode, setFormMode] =
    useState<'create' | 'edit' | null>(null)

  const [selectedUser, setSelectedUser] =
    useState<AuthUser | null>(null)

  const [passwordTarget, setPasswordTarget] =
    useState<AuthUser | null>(null)

  const loadUsers = useCallback(async (): Promise<void> => {
    setLoading(true)
    setError('')

    try {
      const response = await listUsers({
        search: search.trim() || undefined,
        role: roleFilter === 'ALL' ? undefined : roleFilter,
        is_active:
          statusFilter === 'ALL'
            ? undefined
            : statusFilter === 'ACTIVE',
        offset,
        limit: PAGE_SIZE
      })

      setUsers(response.items)
      setTotal(response.total)
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [search, roleFilter, statusFilter, offset])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  // Evita enviar una petición al servidor por cada tecla.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput)
      setOffset(0)
    }, 300)

    return () => window.clearTimeout(timeout)
  }, [searchInput])

  function openCreateForm(): void {
    setSelectedUser(null)
    setFormMode('create')
  }

  function openEditForm(target: AuthUser): void {
    setSelectedUser(target)
    setFormMode('edit')
  }

  function closeUserForm(): void {
    setFormMode(null)
    setSelectedUser(null)
  }

  async function handleSaveUser(
    payload: UserCreatePayload | UserUpdatePayload
  ): Promise<void> {
    if (formMode === 'create') {
      await createUser(payload as UserCreatePayload)
    } else if (formMode === 'edit' && selectedUser) {
      await updateUser(
        selectedUser.id,
        payload as UserUpdatePayload
      )
    } else {
      throw new Error('No se pudo determinar la operación.')
    }

    closeUserForm()
    await loadUsers()
  }

  async function handleToggleStatus(
    target: AuthUser
  ): Promise<void> {
    const nextStatus = !target.is_active

    const action = nextStatus ? 'activar' : 'desactivar'

    const confirmed = window.confirm(
      `¿Estás seguro de que deseas ${action} la cuenta de ${target.full_name}?`
    )

    if (!confirmed) return

    try {
      await updateUserStatus(target.id, nextStatus)
      await loadUsers()
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError))
    }
  }

  async function handleSavePassword(
    password: string
  ): Promise<void> {
    if (!passwordTarget) {
      throw new Error('No se seleccionó ningún usuario.')
    }

    await updateUserPassword(passwordTarget.id, password)

    setPasswordTarget(null)

    await loadUsers()
  }

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const rangeStart = total === 0 ? 0 : offset + 1
  const rangeEnd = Math.min(offset + PAGE_SIZE, total)

  return (
    <main className="users-page">
      <header className="users-page-heading">
        <div>
          <span className="eyebrow">
            ADMINISTRACIÓN DEL SISTEMA
          </span>

          <h1>Usuarios</h1>

          <p>
            Administra las cuentas, roles y accesos de tu equipo.
          </p>
        </div>

        <AppButton
          type="button"
          onClick={openCreateForm}
        >
          <UserPlus size={17} />
          Registrar usuario
        </AppButton>
      </header>

      <section className="users-summary">
        <div className="users-summary-icon">
          <Users size={24} />
        </div>

        <div>
          <span>Usuarios registrados</span>
          <strong>{total}</strong>
        </div>

        <button
          type="button"
          className="users-refresh"
          onClick={() => void loadUsers()}
          disabled={loading}
          title="Actualizar listado"
          aria-label="Actualizar listado"
        >
          <RefreshCw
            size={17}
            className={loading ? 'users-refresh-spinning' : ''}
          />
        </button>
      </section>

      <section className="users-panel">
        <div className="users-toolbar">
          <div className="users-search">
            <Search size={17} />

            <TextInput
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Buscar por nombre o usuario..."
              aria-label="Buscar usuarios"
            />
          </div>

          <div className="users-filter">
            <label htmlFor="users-role-filter">Rol</label>

            <select
              id="users-role-filter"
              className="users-select"
              value={roleFilter}
              onChange={(event) => {
                setRoleFilter(event.target.value as RoleFilter)
                setOffset(0)
              }}
            >
              <option value="ALL">Todos los roles</option>
              <option value="ADMIN">Administrador</option>
              <option value="CASHIER">Cajero</option>
            </select>
          </div>

          <div className="users-filter">
            <label htmlFor="users-status-filter">Estado</label>

            <select
              id="users-status-filter"
              className="users-select"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as StatusFilter)
                setOffset(0)
              }}
            >
              <option value="ALL">Todos los estados</option>
              <option value="ACTIVE">Activos</option>
              <option value="INACTIVE">Inactivos</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="users-error" role="alert">
            <strong>No se pudo completar la operación.</strong>
            <span>{error}</span>
          </div>
        )}

        <UsersTable
          users={users}
          loading={loading}
          currentUserId={currentUser?.id ?? null}
          onEdit={openEditForm}
          onPassword={setPasswordTarget}
          onToggleStatus={(target) => {
            void handleToggleStatus(target)
          }}
        />

        <footer className="users-pagination">
          <span>
            Mostrando {rangeStart}–{rangeEnd} de {total} usuarios
          </span>

          <div>
            <button
              type="button"
              onClick={() =>
                setOffset((current) =>
                  Math.max(0, current - PAGE_SIZE)
                )
              }
              disabled={offset === 0 || loading}
            >
              Anterior
            </button>

            <span>
              Página {currentPage} de {totalPages}
            </span>

            <button
              type="button"
              onClick={() =>
                setOffset((current) =>
                  current + PAGE_SIZE
                )
              }
              disabled={offset + PAGE_SIZE >= total || loading}
            >
              Siguiente
            </button>
          </div>
        </footer>
      </section>

      <UserFormModal
        mode={formMode}
        user={selectedUser}
        currentUserId={currentUser?.id ?? null}
        onClose={closeUserForm}
        onSave={handleSaveUser}
      />

      <UserPasswordModal
        user={passwordTarget}
        onClose={() => setPasswordTarget(null)}
        onSave={handleSavePassword}
      />
    </main>
  )
}