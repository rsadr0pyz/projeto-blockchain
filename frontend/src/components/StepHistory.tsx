import type { Batch } from '../hooks/useBatch'
import { stepName } from '../stepData'
import { formatDate, sameAddress } from '../utils'
import { Address } from './Address'
import { StepDataView } from './StepDataView'

export function StepHistory({ steps }: { steps: Batch['steps'] }) {
  return (
    <div className="form-stack">
      {steps.length === 0 ? <p className="muted">Nenhuma etapa registrada.</p> : (
        <ol className="timeline">
          {steps.map(({ step, approvedBy, confirmedAt }, index) => (
            <li key={index}>
              <div className="step-title">
                <strong>{stepName(step.stepType)}</strong>
                <span className="step-meta">{formatDate(confirmedAt)}</span>
              </div>
              <p className="step-meta">
                <Address value={step.actor} />
                {!sameAddress(step.actor, approvedBy) && <> · aprovada por <Address value={approvedBy} /></>}
              </p>
              <StepDataView stepType={step.stepType} data={step.data} />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
