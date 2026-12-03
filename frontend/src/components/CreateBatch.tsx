import { useEffect, useState, type FormEvent } from 'react'
import type { Address } from 'viem'

import { coffeeRegistryAbi } from '../contracts/coffee'
import { useTransaction } from '../hooks/useTransaction'
import { encodeStepData, HARVEST } from '../stepData'
import { Field } from './Field'
import { StepDataForm, type StepValues } from './StepDataForm'
import { TxStatus } from './TxStatus'

const MAX_SACKS = 0xffffffff


export function CreateBatch({ registryAddress }: { registryAddress: Address }) {
  const [sacks, setSacks] = useState('')
  const [harvest, setHarvest] = useState<StepValues>({})
  const [formError, setFormError] = useState('')
  const tx = useTransaction()

  // limpar o formulário.
  useEffect(() => {
    if (!tx.isConfirmed) return
    setSacks('')
    setHarvest({})
  }, [tx.isConfirmed])

  function createBatch(event: FormEvent) {
    event.preventDefault()
    const amount = Number(sacks)
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_SACKS) {
      return setFormError(`Informe uma quantidade entre 1 e ${MAX_SACKS} sacas.`)
    }
    try {
      const harvestData = encodeStepData(HARVEST, harvest)
      setFormError('')
      tx.send({ address: registryAddress, abi: coffeeRegistryAbi, functionName: 'createBatch', args: [amount, harvestData] })
    } catch (error) {
      setFormError((error as Error).message)
    }
  }

  return (
    <form onSubmit={createBatch} className="card">
      <div className="form-grid">
        <Field label="Sacas" type="number" min="1" max={MAX_SACKS} step="1" required value={sacks} onChange={setSacks} />
      </div>
      <StepDataForm stepType={HARVEST} values={harvest} onChange={setHarvest} />
      <div>
        <button type="submit" className="primary" disabled={tx.busy}>
          {tx.isConfirming ? 'Criando o lote...' : tx.busy ? 'Confirme na carteira...' : 'Criar lote'}
        </button>
      </div>
      <TxStatus tx={tx} formError={formError} />
    </form>
  )
}
