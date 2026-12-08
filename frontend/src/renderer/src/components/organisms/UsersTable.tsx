import type { JSX } from 'react'

import {
  KeyRound,
  Pencil,
  UserCheck,
  UserX,
  Users
} from 'lucide-react'

import type { AuthUser } from '../../features/auth/auth.types'

interface UsersTableProps {
  users: AuthUser[]
  loading: boolean
  currentUserId: number | null
  onEdit: (user: AuthUser) => void
  onPassword: (user: AuthUser) => void
  onToggleStatus: (user: AuthUser) => void
}

function formatDate(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'No disponible'
  }

  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium'
  }).format(date)
}

export function UsersTable({
  users,
  loading,
  currentUserId,
  onEdit,
  onPassword,
  onToggleStatus
}: UsersTableProps): JSX.Element {
  if (loading && users.length === 0) {
    return (
      <div className="users-table-state">
        <span className="users-loader" />
        <p>Cargando usuarios desde PostgreSQL...</p>
      </div>
    )
  }

  if (users.length === 0) {
    return (
      <div className="users-table-state">
        <Users size={34} strokeWidth={1.5} />
        <strong>No hay usuarios para mostrar</strong>
        <p>Prueba cambiando los filtros o registra un usuario.</p>
      </div>
    )
  }

  return (
    <div className="users-table-container">
      <table className="users-table">
        <thead>
          <tr>
            <th>USUARIO</th>
            <th>ROL</th>
            <th>ESTADO</th>
            <th>FECHA DE REGISTRO</th>
            <th className="users-actions-heading">ACCIONES</th>
          </tr>
        </thead>

        <tbody>
          {users.map((item) => {
            const isCurrentUser = item.id === currentUserId

            return (
              <tr key={item.id}>
                <td>
                  <div className="users-person">
                    <div className="users-avatar">
                      {item.full_name.trim().charAt(0).toUpperCase()}
                    </div>

                    <div>
                      <strong>{item.full_name}</strong>
                      <span>@{item.username}</span>

                      {isCurrentUser && (
                        <small>Tu cuenta</small>
                      )}
                    </div>
                  </div>
                </td>

                <td>
                  <span
                    className={`users-role ${
                      item.role === 'ADMIN'
                        ? 'users-role-admin'
                        : 'users-role-cashier'
                    }`}
                  >
                    {item.role === 'ADMIN'
                      ? 'Administrador'
                      : 'Cajero'}
                  </span>
                </td>

                <td>
                  <span
                    className={`users-status ${
                      item.is_active
                        ? 'users-status-active'
                        : 'users-status-inactive'
                    }`}
                  >
                    <span />
                    {item.is_active ? 'Activo' : 'Inactivo'}
                  </span>
                </td>

                <td className="users-date">
                  {formatDate(item.created_at)}
                </td>

                <td>
                  <div className="users-row-actions">
                    <button
                      type="button"
                      title="Editar usuario"
                      aria-label={`Editar ${item.full_name}`}
                      onClick={() => onEdit(item)}
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      type="button"
                      title={
                        isCurrentUser
                          ? 'No puedes cambiar tu propia contraseña desde esta opción'
                          : 'Cambiar contraseña'
                      }
                      aria-label={`Cambiar contraseña de ${item.full_name}`}
                      disabled={isCurrentUser}
                      onClick={() => onPassword(item)}
                    >
                      <KeyRound size={17} />
                    </button>

                    <button
                      type="button"
                      title={
                        isCurrentUser
                          ? 'No puedes desactivar tu propia cuenta'
                          : item.is_active
                            ? 'Desactivar usuario'
                            : 'Activar usuario'
                      }
                      aria-label={
                        item.is_active
                          ? `Desactivar ${item.full_name}`
                          : `Activar ${item.full_name}`
                      }
                      disabled={isCurrentUser}
                      onClick={() => onToggleStatus(item)}
                    >
                      {item.is_active
                        ? <UserX size={17} />
                        : <UserCheck size={17} />}
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
