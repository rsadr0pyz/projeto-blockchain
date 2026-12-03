import type { InputHTMLAttributes } from 'react'

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  label: string
  value: string
  onChange: (value: string) => void
}

export function Field({ label, value, onChange, ...inputProps }: FieldProps) {
  return (
    <label>
      {label}
      <input type="text" {...inputProps} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
