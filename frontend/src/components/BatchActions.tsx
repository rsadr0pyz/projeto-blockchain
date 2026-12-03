import { useState, type SubmitEvent } from 'react'
import { isAddress, type Address } from 'viem'

import { coffeeBatchAbi } from '../contracts/coffee'
import type { Batch } from '../hooks/useBatch'
import type { Transaction } from '../hooks/useTransaction'
import { encodeStepData, LAST_USER_STEP, stepName } from '../stepData'
import { Field } from './Field'
import { StepDataForm, type StepValues } from './StepDataForm'

const userStepTypes = Array.from({ length: LAST_USER_STEP }, (_, i) => i + 1)

// Formulario de interação com o lote
// Se estiver mexendo no próprio lote, faz a alteração diretamente. Se não, faz a proposta.
export function BatchActions({ batch, batchAddress, tx, isOwner }: {
  batch: Batch
  batchAddress: Address
  tx: Transaction
  isOwner: boolean
}) {
  
  const [stepType, setStepType] = useState(2)
  const [values, setValues] = useState<StepValues>({})
  const [splitSacks, setSplitSacks] = useState('')
  const [newOwner, setNewOwner] = useState('')
  const [formError, setFormError] = useState('')
  const contract = { address: batchAddress, abi: coffeeBatchAbi } as const

  function chooseStepType(type: number) {
    setStepType(type)
    setValues({})
  }

  function submitStep(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const data = encodeStepData(stepType, values)
      setFormError('')
      tx.send({ ...contract, functionName: 'submitStep', args: [stepType, data] })
    } catch (error) {
      setFormError((error as Error).message)
    }
  }

  function split(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const sacks = Number(splitSacks)
    if (!Number.isInteger(sacks) || sacks < 1 || sacks >= batch.sacks) {
      return setFormError(`Informe entre 1 e ${batch.sacks - 1} sacas para o novo lote.`)
    }
    setFormError('')
    tx.send({ ...contract, functionName: 'split', args: [sacks] })
  }

  function transferOwnership(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isAddress(newOwner)) return setFormError('Informe um endereço Ethereum válido.')
    setFormError('')
    tx.send({ ...contract, functionName: 'transferOwnership', args: [newOwner] })
  }

  return (
    <div className="actions">
      <details>
        <summary>{isOwner ? 'Registrar etapa' : 'Propor etapa'}</summary>
        <form className="form-stack" onSubmit={submitStep}>
          <label>
            Tipo
            <select value={stepType} onChange={(e) => chooseStepType(Number(e.target.value))}>
              {userStepTypes.map((type) => <option key={type} value={type}>{stepName(type)}</option>)}
            </select>
          </label>
          <StepDataForm stepType={stepType} values={values} onChange={setValues} />
          <div><button type="submit" className="primary" disabled={tx.busy}>{isOwner ? 'Registrar etapa' : 'Propor'}</button></div>
        </form>
      </details>

      {isOwner && batch.sacks > 1 && (
        <details>
          <summary>Dividir lote</summary>
          <form className="form-stack" onSubmit={split}>
            <Field label={`Sacas (1 a ${batch.sacks - 1})`} type="number" min="1" max={batch.sacks - 1} required value={splitSacks} onChange={setSplitSacks} />
            <div><button type="submit" className="primary" disabled={tx.busy}>Dividir</button></div>
          </form>
        </details>
      )}

      {isOwner && (
        <details>
          <summary>Transferir lote</summary>
          <form className="form-stack" onSubmit={transferOwnership}>
            <Field label="Novo dono" placeholder="0x…" required value={newOwner} onChange={setNewOwner} />
            <div><button type="submit" className="primary" disabled={tx.busy}>Transferir</button></div>
          </form>
        </details>
      )}

      {formError && <p className="error-text">{formError}</p>}
    </div>
  )
}
