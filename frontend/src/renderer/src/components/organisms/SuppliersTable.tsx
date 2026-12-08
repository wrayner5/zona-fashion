import type { JSX } from 'react'
import { Mail, MapPin, Pencil, Phone, Power, Truck } from 'lucide-react'

import type { Supplier } from '../../features/suppliers/suppliers.types'

interface SuppliersTableProps {
  suppliers: Supplier[]
  loading: boolean
  isAdmin: boolean
  onEdit: (supplier: Supplier) => void
  onToggleStatus: (supplier: Supplier) => void
}

function formatDate(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'No disponible'

  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium'
  }).format(date)
}

export function SuppliersTable({
  suppliers,
  loading,
  isAdmin,
  onEdit,
  onToggleStatus
}: SuppliersTableProps): JSX.Element {
  if (loading && suppliers.length === 0) {
    return (
      <div className="suppliers-table-state">
        <span className="suppliers-loader" />
        <p>Cargando proveedores desde PostgreSQL...</p>
      </div>
    )
  }

  if (suppliers.length === 0) {
    return (
      <div className="suppliers-table-state">
        <Truck size={36} strokeWidth={1.5} />
        <strong>No hay proveedores para mostrar</strong>
        <p>Prueba cambiando la búsqueda o el filtro de estado.</p>
      </div>
    )
  }

  return (
    <div className="suppliers-table-container">
      <table className="suppliers-table">
        <thead>
          <tr>
            <th>PROVEEDOR</th>
            <th>NIT / DOCUMENTO</th>
            <th>CONTACTO</th>
            <th>ESTADO</th>
            <th>REGISTRO</th>
            {isAdmin && <th className="suppliers-actions-heading">ACCIONES</th>}
          </tr>
        </thead>

        <tbody>
          {suppliers.map((supplier) => (
            <tr key={supplier.id}>
              <td>
                <div className="suppliers-person">
                  <div className="suppliers-avatar">
                    {supplier.name.trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="suppliers-primary-info">
                    <strong>{supplier.name}</strong>
                    {supplier.address ? (
                      <span className="suppliers-subline">
                        <MapPin size={12} /> {supplier.address}
                      </span>
                    ) : (
                      <span>Proveedor #{supplier.id}</span>
                    )}
                  </div>
                </div>
              </td>

              <td className="suppliers-tax-id">{supplier.tax_id || '—'}</td>

              <td>
                <div className="suppliers-contact-info">
                  {supplier.contact_name && <strong>{supplier.contact_name}</strong>}
                  {supplier.phone && (
                    <span><Phone size={12} /> {supplier.phone}</span>
                  )}
                  {supplier.email && (
                    <span><Mail size={12} /> {supplier.email}</span>
                  )}
                  {!supplier.contact_name && !supplier.phone && !supplier.email && (
                    <span>Sin datos de contacto</span>
                  )}
                </div>
              </td>

              <td>
                <span className={`suppliers-status ${supplier.is_active ? 'suppliers-status-active' : 'suppliers-status-inactive'}`}>
                  <span />
                  {supplier.is_active ? 'Activo' : 'Inactivo'}
                </span>
              </td>

              <td className="suppliers-date">{formatDate(supplier.created_at)}</td>

              {isAdmin && (
                <td>
                  <div className="suppliers-row-actions">
                    <button
                      type="button"
                      title="Editar proveedor"
                      aria-label={`Editar proveedor ${supplier.name}`}
                      onClick={() => onEdit(supplier)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      title={supplier.is_active ? 'Desactivar proveedor' : 'Activar proveedor'}
                      aria-label={`${supplier.is_active ? 'Desactivar' : 'Activar'} proveedor ${supplier.name}`}
                      onClick={() => onToggleStatus(supplier)}
                    >
                      <Power size={16} />
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
