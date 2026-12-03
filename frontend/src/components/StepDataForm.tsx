import { keccak256 } from 'viem'

import { stepSchemas, type Field as StepField } from '../stepData'
import { Field } from './Field'

export type StepValues = Record<string, string>

// Formulario das etapas
export function StepDataForm({ stepType, values, onChange }: {
  stepType: number
  values: StepValues
  onChange: (values: StepValues) => void
}) {
  return (
    <div className="form-grid">
      {stepSchemas[stepType].fields.map((field) => (
        <div key={field.key} className={field.key === 'description' ? 'wide' : undefined}>
          <FieldInput
            field={field}
            value={values[field.key] ?? ''}
            onChange={(value) => onChange({ ...values, [field.key]: value })}
          />
        </div>
      ))}
    </div>
  )
}

const inputTypes: Partial<Record<StepField['type'], string>> = { date: 'date', datetime: 'datetime-local', string: 'text' }

function FieldInput({ field, value, onChange }: { field: StepField; value: string; onChange: (value: string) => void }) {
  const required = !field.optional && field.type !== 'string'
  const label = `${field.label}${field.unit ? ` (${field.unit})` : ''}`

  if (field.type === 'enum') {
    return (
      <label>
        {label}
        <select required={required} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Selecione...</option>
          {field.options?.map((option, index) => <option key={option} value={index}>{option}</option>)}
        </select>
      </label>
    )
  }

  // Hash do arquivo 
  if (field.type === 'bytes32') {
    async function hashFile(file?: File) {
      if (file) onChange(keccak256(new Uint8Array(await file.arrayBuffer())))
    }
    return (
      <label>
        {label}
        <input type="file" required={required && !value} onChange={(e) => void hashFile(e.target.files?.[0])} />
        {value && <code>{value}</code>}
      </label>
    )
  }

  return (
    <Field label={label} type={inputTypes[field.type] ?? 'number'} step="any" required={required} value={value} onChange={onChange} />
  )
}
