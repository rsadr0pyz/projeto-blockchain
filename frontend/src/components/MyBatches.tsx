import { useCallback, useState } from 'react'
import { isAddress, toHex, type Address } from 'viem'
import {
  useConnection,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
  useWatchContractEvent,
} from 'wagmi'

import { coffeeBatchAbi, coffeeRegistryAbi } from '../contracts/coffee'

function BatchCard({
  batchAddress,
}: {
  batchAddress: Address
}) {
  const connection = useConnection()
  const account = connection.addresses?.[0]
  const [stepTypeId, setStepTypeId] = useState('')
  const [details, setDetails] = useState('')
  const [newOwner, setNewOwner] = useState('')
  const [formError, setFormError] = useState('')
  const writer = useWriteContract()
  const { data: hash, isPending, error: writeError } = writer
  const {
    isLoading: isConfirming,
    error: receiptError,
  } = useWaitForTransactionReceipt({ hash })
  const { data: batchId } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'batchId',
  })
  const { data: owner, refetch: refetchOwner } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'owner',
  })
  const { data: steps, refetch: refetchSteps } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'getSteps',
  })
  const { data: pending, refetch: refetchPending } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'getPendingSteps',
  })

  useWatchContractEvent({
    address: batchAddress,
    abi: coffeeBatchAbi,
    onLogs(logs) {
      const eventNames = new Set(logs.map(({ eventName }) => eventName))

      if (eventNames.has('OwnershipTransferred')) void refetchOwner()
      if (eventNames.has('StepProposed') || eventNames.has('StepRejected') || eventNames.has('StepCancelled') || eventNames.has('StepConfirmed')) {
        void refetchPending()
      }
      if (eventNames.has('StepConfirmed') || eventNames.has('StepRecorded')) {
        void refetchSteps()
      }
    },
  })

  const isOwner = Boolean(owner && account && owner.toLowerCase() === account.toLowerCase())
  const transactionPending = isPending || isConfirming

  function submitStep(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsedStepTypeId = Number(stepTypeId)
    if (!Number.isInteger(parsedStepTypeId) || parsedStepTypeId < 0 || parsedStepTypeId > 0xffffffff) {
      setFormError('Informe um identificador de etapa entre 0 e 4294967295.')
      return
    }

    setFormError('')
    writer.mutate({
      address: batchAddress,
      abi: coffeeBatchAbi,
      functionName: 'submitStep',
      args: [parsedStepTypeId, toHex(details)],
    })
  }

  function transferOwnership(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isAddress(newOwner)) {
      setFormError('Informe um endereço Ethereum válido.')
      return
    }

    setFormError('')
    writer.mutate({
      address: batchAddress,
      abi: coffeeBatchAbi,
      functionName: 'transferOwnership',
      args: [newOwner],
    })
  }

  return (
    <article className="batch-card">
      <h3>Lote #{batchId?.toString() ?? '...'}</h3>
      <p>Contrato: <code>{batchAddress}</code></p>
      <p>Titular: <code>{owner ?? 'Carregando...'}</code></p>

      <details>
        <summary>Histórico ({steps?.length ?? 0} etapas) e ações</summary>
        <h4>Etapas registradas</h4>
        {steps?.length ? (
          <ol>
            {steps.map(({ step, approvedBy, confirmedAt }, index) => (
              <li key={`${index}-${step.proposedAt}`}>
                Etapa {step.stepTypeId} — ator <code>{step.actor}</code>;
                aprovada por <code>{approvedBy}</code>;
                registrada em {new Date(Number(confirmedAt) * 1000).toLocaleString()}.
                <br />
                Dados: <code>{step.details}</code>
              </li>
            ))}
          </ol>
        ) : <p>Nenhuma etapa registrada.</p>}

        <h4>Propostas pendentes</h4>
        {pending?.[0].length ? (
          <ul>
            {pending[0].map((id, index) => {
              const proposal = pending[1][index]
              const isProposer = Boolean(account && proposal.actor.toLowerCase() === account.toLowerCase())
              return (
                <li key={id.toString()}>
                  Proposta #{id.toString()}, etapa {proposal.stepTypeId}, por <code>{proposal.actor}</code>.
                  {' '}Dados: <code>{proposal.details}</code>
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        disabled={transactionPending}
                        onClick={() => writer.mutate({
                          address: batchAddress,
                          abi: coffeeBatchAbi,
                          functionName: 'confirmStep',
                          args: [id],
                        })}
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        disabled={transactionPending}
                        onClick={() => writer.mutate({
                          address: batchAddress,
                          abi: coffeeBatchAbi,
                          functionName: 'rejectStep',
                          args: [id, '0x'],
                        })}
                      >
                        Rejeitar
                      </button>
                    </>
                  )}
                  {isProposer && (
                    <button
                      type="button"
                      disabled={transactionPending}
                      onClick={() => writer.mutate({
                        address: batchAddress,
                        abi: coffeeBatchAbi,
                        functionName: 'cancelStep',
                        args: [id],
                      })}
                    >
                      Cancelar minha proposta
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        ) : <p>Nenhuma proposta pendente.</p>}

        <form className="form-stack" onSubmit={submitStep}>
          <h4>Registrar uma etapa</h4>
          <label>
            Identificador da etapa:
            <input
              type="number"
              min="0"
              max="4294967295"
              step="1"
              required
              value={stepTypeId}
              onChange={(event) => setStepTypeId(event.target.value)}
            />
          </label>
          <label>
            Detalhes (texto):
            <input
              type="text"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
            />
          </label>
          <button type="submit" disabled={transactionPending}>Enviar etapa</button>
        </form>

        {isOwner && (
          <form className="form-stack" onSubmit={transferOwnership}>
            <h4>Transferir titularidade</h4>
            <label>
              Novo titular:
              <input
                type="text"
                required
                value={newOwner}
                onChange={(event) => setNewOwner(event.target.value)}
              />
            </label>
            <button type="submit" disabled={transactionPending}>Transferir lote</button>
          </form>
        )}
      </details>

      {hash && <p className="status-text">Transação: <code>{hash}</code></p>}
      {(formError || writeError || receiptError) && (
        <p className="error-text">{formError || writeError?.message || receiptError?.message}</p>
      )}
      {isConfirming && <p className="status-text">Aguardando confirmação na rede...</p>}
    </article>
  )
}

function OwnedBatches({ account, registryAddress }: { account: Address; registryAddress: Address }) {
  const { data: batches, isLoading, error, refetch } = useReadContract({
    address: registryAddress,
    abi: coffeeRegistryAbi,
    functionName: 'getBatchesByOwner',
    args: [account],
  })
  const refreshBatches = useCallback(() => {
    void refetch()
  }, [refetch])

  useWatchContractEvent({
    address: registryAddress,
    abi: coffeeRegistryAbi,
    onLogs(logs) {
      if (logs.length > 0) refreshBatches()
    },
  })

  if (isLoading) return <p className="status-text">Buscando lotes da carteira...</p>
  if (error) return <p className="error-text">Não foi possível buscar os lotes: {error.message}</p>

  return (
    <section>
      <h2>Meus lotes</h2>
      <p>Contratos atualmente pertencentes a <code>{account}</code></p>
      {batches?.length ? (
        <div className="batch-list">
          {batches.map((batchAddress) => (
            <BatchCard
              key={batchAddress}
              batchAddress={batchAddress}
            />
          ))}
        </div>
      ) : <p>Nenhum lote associado a esta carteira.</p>}
    </section>
  )
}

export function MyBatches({ registryAddress }: { registryAddress: Address }) {
  const connection = useConnection()
  const account = connection.addresses?.[0]

  if (!account) return <p className="muted">Conecte uma carteira para ver seus lotes.</p>
  return <OwnedBatches account={account} registryAddress={registryAddress} />
}
