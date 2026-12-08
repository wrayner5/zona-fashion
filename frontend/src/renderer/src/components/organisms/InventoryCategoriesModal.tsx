import { useEffect, useState, type FormEvent, type JSX } from 'react'
import { FolderPlus, Pencil, Power, X } from 'lucide-react'
import { AppButton } from '../atoms/AppButton'
import { TextInput } from '../atoms/TextInput'
import { FormField } from '../molecules/FormField'
import type { CategoryCreatePayload, CategoryUpdatePayload, InventoryCategory } from '../../features/inventory/inventory.types'

interface InventoryCategoriesModalProps {
  open: boolean
  categories: InventoryCategory[]
  loading: boolean
  onClose: () => void
  onCreate: (payload: CategoryCreatePayload) => Promise<void>
  onUpdate: (id: number, payload: CategoryUpdatePayload) => Promise<void>
}

export function InventoryCategoriesModal({ open, categories, loading, onClose, onCreate, onUpdate }: InventoryCategoriesModalProps): JSX.Element | null {
  const [editing, setEditing] = useState<InventoryCategory | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setEditing(null)
    setName('')
    setDescription('')
    setError('')
  }, [open])

  if (!open) return null

  function startEdit(category: InventoryCategory): void {
    setEditing(category)
    setName(category.name)
    setDescription(category.description ?? '')
    setError('')
  }

  function resetForm(): void {
    setEditing(null)
    setName('')
    setDescription('')
    setError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    if (name.trim().length < 2) {
      setError('El nombre debe tener al menos dos caracteres.')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await onUpdate(editing.id, { name: name.trim(), description: description.trim() || null })
      } else {
        await onCreate({ name: name.trim(), description: description.trim() || null })
      }
      resetForm()
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar la categoría.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleCategory(category: InventoryCategory): Promise<void> {
    const next = !category.is_active
    if (!window.confirm(`¿Deseas ${next ? 'activar' : 'desactivar'} la categoría «${category.name}»?`)) return
    setError('')
    try {
      await onUpdate(category.id, { is_active: next })
      if (editing?.id === category.id) resetForm()
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo cambiar el estado de la categoría.')
    }
  }

  return (
    <div className="inventory-modal-overlay">
      <section className="inventory-modal inventory-category-modal" role="dialog" aria-modal="true" aria-labelledby="inventory-categories-title">
        <header className="inventory-modal-header">
          <div className="inventory-modal-icon"><FolderPlus size={22} /></div>
          <div>
            <span className="eyebrow">ORGANIZACIÓN DEL INVENTARIO</span>
            <h2 id="inventory-categories-title">Administrar categorías</h2>
          </div>
          <button type="button" className="inventory-modal-close" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
        </header>

        <form className="inventory-form inventory-category-form" onSubmit={handleSubmit}>
          <FormField id="category-name" label="Nombre de la categoría">
            <TextInput id="category-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej. Blusas" minLength={2} maxLength={80} required disabled={saving} />
          </FormField>
          <FormField id="category-description" label="Descripción (opcional)">
            <TextInput id="category-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Descripción breve" maxLength={255} disabled={saving} />
          </FormField>
          {error && <p className="inventory-form-error" role="alert">{error}</p>}
          <div className="inventory-modal-actions">
            {editing && <button type="button" className="inventory-secondary-button" onClick={resetForm} disabled={saving}>Cancelar edición</button>}
            <AppButton type="submit" loading={saving}>{editing ? 'Guardar categoría' : 'Agregar categoría'}</AppButton>
          </div>
        </form>

        <div className="inventory-category-list-heading">
          <strong>Categorías registradas</strong>
          <span>{categories.length}</span>
        </div>

        {loading ? (
          <div className="inventory-table-state"><span className="inventory-loader" />Cargando categorías...</div>
        ) : (
          <div className="inventory-category-list">
            {categories.map((category) => (
              <div className="inventory-category-row" key={category.id}>
                <div>
                  <strong>{category.name}</strong>
                  <small>{category.description || 'Sin descripción'}</small>
                </div>
                <span className={`inventory-state ${category.is_active ? 'is-active' : 'is-inactive'}`}><span />{category.is_active ? 'Activa' : 'Inactiva'}</span>
                <button type="button" title="Editar categoría" aria-label={`Editar ${category.name}`} onClick={() => startEdit(category)}><Pencil size={15} /></button>
                <button type="button" title={category.is_active ? 'Desactivar categoría' : 'Activar categoría'} aria-label={`${category.is_active ? 'Desactivar' : 'Activar'} ${category.name}`} onClick={() => void toggleCategory(category)}><Power size={15} /></button>
              </div>
            ))}
            {categories.length === 0 && <p className="inventory-empty-note">No hay categorías registradas.</p>}
          </div>
        )}
      </section>
    </div>
  )
}
