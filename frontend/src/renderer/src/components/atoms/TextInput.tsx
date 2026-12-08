import type { InputHTMLAttributes } from 'react'
import type { JSX } from 'react'

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean
}

export function TextInput({ invalid = false, className = '', ...props }: TextInputProps): JSX.Element {
  return (
    <input
      className={`text-input${invalid ? ' text-input--invalid' : ''} ${className}`.trim()}
      {...props}
    />
  )
}
