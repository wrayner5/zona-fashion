import type { ReactNode } from 'react'
import type { JSX } from 'react'

interface FormFieldProps {
  id: string
  label: string
  children: ReactNode
  hint?: string
}

export function FormField({ id, label, children, hint }: FormFieldProps): JSX.Element {
  return (
    <div className="form-field">
      <label className="form-label" htmlFor={id}>{label}</label>
      {children}
      {hint ? <span className="form-hint">{hint}</span> : null}
    </div>
  )
}
