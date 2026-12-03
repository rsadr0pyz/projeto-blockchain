import type { Address as AddressType } from 'viem'

import { coffeeBatchAbi } from '../contracts/coffee'
import type { Batch } from '../hooks/useBatch'
import type { Transaction } from '../hooks/useTransaction'
import { stepName } from '../stepData'
import { formatDate, sameAddress } from '../utils'
import { Address } from './Address'
import { StepDataView } from './StepDataView'

// Componente com as etapas pendentes
export function PendingSteps({ pending, batchAddress, tx, account, canConfirm }: {
  pending: Batch['pending']
  batchAddress: AddressType
  tx: Transaction
  account?: AddressType 
  canConfirm: boolean
}) {
  const call = (functionName: 'confirmStep' | 'cancelStep', id: bigint) =>
    tx.send({ address: batchAddress, abi: coffeeBatchAbi, functionName, args: [id] })
  const reject = (id: bigint) =>
    tx.send({ address: batchAddress, abi: coffeeBatchAbi, functionName: 'rejectStep', args: [id, '0x'] })

  if (pending.length === 0) return null

  return (
    <div className="form-stack">
      <h4>Propostas ({pending.length})</h4>
      {pending.map((proposal) => (
        <div className="proposal" key={proposal.id.toString()}>
          <div className="step-title">
            <strong>{stepName(proposal.stepType)}</strong>
            <span className="step-meta"><Address value={proposal.actor} /> · {formatDate(proposal.proposedAt)}</span>
          </div>
          <StepDataView stepType={proposal.stepType} data={proposal.data} />
          <div className="proposal-actions">
            {canConfirm && (
              <>
                <button type="button" className="primary small" disabled={tx.busy} onClick={() => call('confirmStep', proposal.id)}>Aprovar</button>
                <button type="button" className="small danger" disabled={tx.busy} onClick={() => reject(proposal.id)}>Recusar</button>
              </>
            )}
            {sameAddress(proposal.actor, account) && (
              <button type="button" className="small" disabled={tx.busy} onClick={() => call('cancelStep', proposal.id)}>Cancelar</button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
