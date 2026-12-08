import type { JSX } from 'react'
import { Search, X } from 'lucide-react'
import { TextInput } from '../atoms/TextInput'
import type { InventoryCategory, StockStatus } from '../../features/inventory/inventory.types'

export type InventoryActiveFilter = 'ACTIVE' | 'INACTIVE'

interface InventoryFiltersProps {
  search: string
  categoryId: string
  stockStatus: StockStatus | 'ALL'
  activeStatus: InventoryActiveFilter
  categories: InventoryCategory[]
  onSearchChange: (value: string) => void
  onCategoryChange: (value: string) => void
  onStockStatusChange: (value: StockStatus | 'ALL') => void
  onActiveStatusChange: (value: InventoryActiveFilter) => void
}

export function InventoryFilters({
  search,
  categoryId,
  stockStatus,
  activeStatus,
  categories,
  onSearchChange,
  onCategoryChange,
  onStockStatusChange,
  onActiveStatusChange
}: InventoryFiltersProps): JSX.Element {
  return (
    <div className="inventory-filters">
      <label className="inventory-search">
        <Search size={17} aria-hidden="true" />
        <TextInput
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Buscar por nombre, SKU, talla o color..."
          aria-label="Buscar prendas"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Limpiar búsqueda"
          >
            <X size={15} />
          </button>
        )}
      </label>

      <label className="inventory-filter-field">
        <span>Categoría</span>
        <select value={categoryId} onChange={(event) => onCategoryChange(event.target.value)}>
          <option value="ALL">Todas</option>
          {categories.filter((category) => category.is_active).map((category) => (
            <option key={category.id} value={String(category.id)}>{category.name}</option>
          ))}
        </select>
      </label>

      <label className="inventory-filter-field">
        <span>Existencias</span>
        <select
          value={stockStatus}
          onChange={(event) => onStockStatusChange(event.target.value as StockStatus | 'ALL')}
        >
          <option value="ALL">Todas</option>
          <option value="LOW">Stock bajo</option>
          <option value="OUT">Agotadas</option>
          <option value="AVAILABLE">Disponibles</option>
        </select>
      </label>

      <label className="inventory-filter-field">
        <span>Estado</span>
        <select
          value={activeStatus}
          onChange={(event) => onActiveStatusChange(event.target.value as InventoryActiveFilter)}
        >
          <option value="ACTIVE">Activas</option>
          <option value="INACTIVE">Inactivas</option>
        </select>
      </label>
    </div>
  )
}
