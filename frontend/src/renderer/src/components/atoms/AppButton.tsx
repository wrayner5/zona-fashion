import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { JSX } from 'react'

interface AppButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  loading?: boolean
}

export function AppButton({
  children,
  loading = false,
  disabled,
  className = '',
  ...props
}: AppButtonProps): JSX.Element {
  return (
    <button
      className={`app-button ${className}`.trim()}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="button-spinner" aria-hidden="true" />
      ) : null}

      <span>
        {loading ? 'Procesando…' : children}
      </span>
    </button>
  )
}