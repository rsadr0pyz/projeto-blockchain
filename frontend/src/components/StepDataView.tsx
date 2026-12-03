import type { Hex } from 'viem'

import { decodeStepData } from '../stepData'
import { Address } from './Address'

// Mostra os dados da etapa
export function StepDataView({ stepType, data }: { stepType: number; data: Hex }) {
  const decoded = decodeStepData(stepType, data)
  if (!decoded) return <p className="error-text">Dados fora do formato esperado: <code>{data}</code></p>
  if (decoded.length === 0) return null

  return (
    <ul className="step-data">
      {decoded.map(({ field, text }) => (
        <li key={field.key}>
          <span>{field.label}</span>
          {field.batchLink ? <a href={`?batch=${text}`}><Address value={text} /></a>
            : field.type === 'address' ? <Address value={text} />
            : field.type === 'bytes32' ? <code title={text}>{text.slice(0, 18)}…</code>
            : text}
        </li>
      ))}
    </ul>
  )
}
