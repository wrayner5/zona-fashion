import type { JSX } from 'react'
import { ArrowDownUp, History, Pencil, Power, Shirt } from 'lucide-react'
import type { InventoryProduct } from '../../features/inventory/inventory.types'
import '../../features/inventory/inventory-last-supplier.css'
interface InventoryProductTableProps {
  products: InventoryProduct[]
  loading: boolean
  isAdmin: boolean
  onEdit: (product: InventoryProduct) => void
  onMovement: (product: InventoryProduct) => void
  onHistory: (product: InventoryProduct) => void
  onToggleStatus: (product: InventoryProduct) => void
}

function money(value: number | string): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(Number(value))
}

export function InventoryProductTable({
  products,
  loading,
  isAdmin,
  onEdit,
  onMovement,
  onHistory,
  onToggleStatus
}: InventoryProductTableProps): JSX.Element {
  if (loading && products.length === 0) {
    return (
      <div className="inventory-table-state">
        <span className="inventory-loader" />
        <p>Consultando prendas en PostgreSQL...</p>
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="inventory-table-state">
        <Shirt size={35} strokeWidth={1.4} />
        <strong>No hay prendas para mostrar</strong>
        <p>Registra una prenda o modifica los filtros de búsqueda.</p>
      </div>
    )
  }

  return (
    <div className="inventory-table-wrap">
      <table className="inventory-table">
        <thead>
          <tr>
            <th>PRENDA</th>
            <th>SKU</th>
            <th>CATEGORÍA</th>
            <th>VARIANTE</th>
            <th>ÚLTIMO PROVEEDOR</th>
            <th>PRECIO VENTA</th>
            <th>EXISTENCIAS</th>
            <th>ESTADO</th>
            <th>ACCIONES</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const isLow = product.stock > 0 && product.stock <= product.min_stock
            const isOut = product.stock === 0
            const stockClass = isOut
              ? 'inventory-stock-out'
              : isLow
                ? 'inventory-stock-low'
                : 'inventory-stock-ok'

            return (
              <tr key={product.id}>
                <td>
                  <div className="inventory-product-name">
                    <span className="inventory-product-avatar"><Shirt size={17} /></span>
                    <span>
                      <strong>{product.name}</strong>
                      {product.description && <small>{product.description}</small>}
                    </span>
                  </div>
                </td>
                <td><span className="inventory-sku">{product.sku}</span></td>
                <td>{product.category_name}</td>
                <td>
                  <span className="inventory-variant">
                    {product.size || 'Sin talla'} · {product.color || 'Sin color'}
                  </span>
                </td>
                <td className="inventory-last-supplier-cell">
                  {product.last_supplier_name ? (
                    <span className="inventory-last-supplier-value" title={product.last_supplier_name}>
                      {product.last_supplier_name}
                    </span>
                  ) : (
                    <span className="inventory-no-supplier">Sin compras registradas</span>
                  )}
                </td>
                <td className="inventory-price">{money(product.sale_price)}</td>
                <td>
                  <span className={`inventory-stock ${stockClass}`}>
                    {product.stock} und.
                  </span>
                  <small className="inventory-min-stock">Mínimo: {product.min_stock}</small>
                </td>
                <td>
                  <span className={`inventory-state ${product.is_active ? 'is-active' : 'is-inactive'}`}>
                    <span />{product.is_active ? 'Activa' : 'Inactiva'}
                  </span>
                </td>
                <td>
                  <div className="inventory-row-actions">
                    <button
                      type="button"
                      title="Ver movimientos"
                      aria-label={`Ver movimientos de ${product.name}`}
                      onClick={() => onHistory(product)}
                    >
                      <History size={16} />
                    </button>
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          title="Editar prenda"
                          aria-label={`Editar ${product.name}`}
                          onClick={() => onEdit(product)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          title="Registrar movimiento"
                          aria-label={`Registrar movimiento de ${product.name}`}
                          disabled={!product.is_active}
                          onClick={() => onMovement(product)}
                        >
                          <ArrowDownUp size={16} />
                        </button>
                        <button
                          type="button"
                          title={product.is_active ? 'Desactivar prenda' : 'Activar prenda'}
                          aria-label={product.is_active ? `Desactivar ${product.name}` : `Activar ${product.name}`}
                          onClick={() => onToggleStatus(product)}
                        >
                          <Power size={16} />
                        </button>
                      </>
                    )}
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
