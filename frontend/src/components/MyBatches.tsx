import { useCallback, useState } from 'react'
import { isAddress, toHex, type Address } from 'viem'
import {
  useConnection,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
  useWatchContractEvent,
} from 'wagmi'

import {
  coffeeBatchAbi,
  coffeeRegistryAbi,
  coffeeStageLabels,
  transportStepTypeId,
  type CoffeeChainId,
} from '../contracts/coffee'

export function BatchCard({
  batchAddress,
  chainId,
  sharedView = false,
}: {
  batchAddress: Address
  chainId: CoffeeChainId
  sharedView?: boolean
}) {
  const connection = useConnection()
  const account = connection.addresses?.[0]
  const [details, setDetails] = useState('')
  const [transportDestination, setTransportDestination] = useState('')
  const [transportDetails, setTransportDetails] = useState('')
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
    chainId,
  })
  const { data: producer } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'producer',
    chainId,
  })
  const { data: createdAt } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'createdAt',
    chainId,
  })
  const { data: sacks } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'sacks',
    chainId,
  })
  const { data: origin } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'origin',
    chainId,
  })
  const { data: storageLocation } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'storageLocation',
    chainId,
  })
  const { data: currentLocation, refetch: refetchCurrentLocation } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'currentLocation',
    chainId,
  })
  const { data: currentStage, refetch: refetchCurrentStage } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'currentStage',
    chainId,
  })
  const { data: owner, refetch: refetchOwner } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'owner',
    chainId,
  })
  const { data: steps, refetch: refetchSteps } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'getSteps',
    chainId,
  })
  const { data: pending, refetch: refetchPending } = useReadContract({
    address: batchAddress,
    abi: coffeeBatchAbi,
    functionName: 'getPendingSteps',
    chainId,
  })

  useWatchContractEvent({
    address: batchAddress,
    abi: coffeeBatchAbi,
    chainId,
    onLogs(logs) {
      const eventNames = new Set(logs.map(({ eventName }) => eventName))

      if (eventNames.has('OwnershipTransferred')) void refetchOwner()
      if (eventNames.has('StepProposed') || eventNames.has('StepRejected') || eventNames.has('StepCancelled') || eventNames.has('StepConfirmed')) {
        void refetchPending()
      }
      if (eventNames.has('StepConfirmed') || eventNames.has('StepRecorded')) {
        void refetchSteps()
      }
      if (eventNames.has('StepRecorded')) {
        void refetchCurrentStage()
        void refetchCurrentLocation()
      }
    },
  })

  const isOwner = Boolean(owner && account && owner.toLowerCase() === account.toLowerCase())
  const canInteract = Boolean(account && connection.chainId === chainId)
  const transactionPending = isPending || isConfirming
  const currentStageId = currentStage === undefined ? undefined : Number(currentStage)
  const nextStageId = currentStageId === undefined ? undefined : currentStageId + 1
  const currentStageLabel = currentStageId === undefined
    ? 'Carregando...'
    : coffeeStageLabels[currentStageId] ?? 'Etapa inválida'
  const nextStageLabel = nextStageId === undefined ? undefined : coffeeStageLabels[nextStageId]
  const HistoryContainer = sharedView ? 'section' : 'details'

  function submitStep(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!account || connection.chainId !== chainId) {
      setFormError('Conecte uma carteira à rede correta para sugerir uma etapa.')
      return
    }

    if (nextStageId === undefined || nextStageLabel === undefined) {
      setFormError('O lote já está no último estágio.')
      return
    }

    setFormError('')
    writer.mutate({
      address: batchAddress,
      abi: coffeeBatchAbi,
      functionName: 'submitStep',
      args: [nextStageId, toHex(details)],
    })
  }

  function submitTransport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!account || connection.chainId !== chainId) {
      setFormError('Conecte uma carteira à rede correta para sugerir um transporte.')
      return
    }

    const destination = transportDestination.trim()
    if (!destination) {
      setFormError('Informe o destino do transporte.')
      return
    }

    setFormError('')
    writer.mutate({
      address: batchAddress,
      abi: coffeeBatchAbi,
      functionName: 'submitTransport',
      args: [destination, toHex(transportDetails)],
    })
  }

  function transferOwnership(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!account || connection.chainId !== chainId) {
      setFormError('Conecte uma carteira à rede correta para transferir a titularidade.')
      return
    }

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
      <p>Estágio atual: {currentStageLabel}</p>
      {sharedView && (
        <>
          <p>Produtor: <code>{producer ?? 'Carregando...'}</code></p>
          <p>Sacas: {sacks?.toString() ?? 'Carregando...'}</p>
          <p>Origem: {origin ?? 'Carregando...'}</p>
          <p>Local inicial: {storageLocation ?? 'Carregando...'}</p>
          <p>Local atual: {currentLocation ?? 'Carregando...'}</p>
          <p>
            Criado em:{' '}
            {createdAt === undefined
              ? 'Carregando...'
              : new Date(Number(createdAt) * 1000).toLocaleString()}
          </p>
        </>
      )}
      {!sharedView && (
        <p>
          <a href={`?batch=${batchAddress}`} target="_blank" rel="noreferrer">
            Abrir visualização detalhada
          </a>
        </p>
      )}

      <HistoryContainer>
        {!sharedView && (
          <summary>Histórico ({steps?.length ?? 0} etapas) e ações</summary>
        )}
        <h4>Etapas registradas</h4>
        {steps?.length ? (
          <ol>
            {steps.map(({ step, approvedBy, confirmedAt }, index) => (
              <li key={`${index}-${step.proposedAt}`}>
                {Number(step.stepTypeId) === transportStepTypeId
                  ? `Transporte: ${step.sourceLocation} → ${step.destination}`
                  : `Estágio: ${coffeeStageLabels[Number(step.stepTypeId)] ?? `ID ${step.stepTypeId}`}`}
                {' '}— ator <code>{step.actor}</code>;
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
              const isTransport = Number(proposal.stepTypeId) === transportStepTypeId
              return (
                <li key={id.toString()}>
                  Proposta #{id.toString()},{' '}
                  {isTransport
                    ? `transporte: ${proposal.sourceLocation} → ${proposal.destination}`
                    : `estágio ${coffeeStageLabels[Number(proposal.stepTypeId)] ?? `ID ${proposal.stepTypeId}`}`},
                  {' '}por <code>{proposal.actor}</code>.
                  {' '}Dados: <code>{proposal.details}</code>
                  {!sharedView && isOwner && canInteract && (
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
                  {isProposer && canInteract && (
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
                      Cancelar proposta
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        ) : <p>Nenhuma proposta pendente.</p>}

        {canInteract && nextStageLabel !== undefined && (
          <form className="form-stack" onSubmit={submitStep}>
            <h4>{isOwner ? 'Registrar próxima etapa' : 'Sugerir próxima etapa'}</h4>
            <p>Próximo estágio: {nextStageLabel}</p>
            <label>
              Detalhes:
              <input
                type="text"
                value={details}
                onChange={(event) => setDetails(event.target.value)}
              />
            </label>
            <button type="submit" disabled={transactionPending}>Enviar etapa</button>
          </form>
        )}
        {canInteract && nextStageLabel === undefined && currentStageId !== undefined && (
          <p className="muted">O lote já está no estágio final.</p>
        )}

        {sharedView && !account && (
          <p className="muted">Conecte sua carteira para sugerir uma etapa.</p>
        )}
        {sharedView && account && connection.chainId !== chainId && (
          <p className="error-text">Conecte a carteira à rede {chainId} para sugerir uma etapa.</p>
        )}

        {canInteract && (
          <form className="form-stack" onSubmit={submitTransport}>
            <h4>{isOwner ? 'Registrar transporte' : 'Sugerir transporte'}</h4>
            <label>
              Destino:
              <input
                type="text"
                required
                value={transportDestination}
                onChange={(event) => setTransportDestination(event.target.value)}
              />
            </label>
            <label>
              Detalhes:
              <input
                type="text"
                value={transportDetails}
                onChange={(event) => setTransportDetails(event.target.value)}
              />
            </label>
            <button type="submit" disabled={transactionPending}>Enviar transporte</button>
          </form>
        )}

        {isOwner && canInteract && (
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
      </HistoryContainer>

      {hash && <p className="status-text">Transação: <code>{hash}</code></p>}
      {(formError || writeError || receiptError) && (
        <p className="error-text">{formError || writeError?.message || receiptError?.message}</p>
      )}
      {isConfirming && <p className="status-text">Aguardando confirmação na rede...</p>}
    </article>
  )
}

function OwnedBatches({ account, registryAddress, chainId }: {
  account: Address
  registryAddress: Address
  chainId: CoffeeChainId
}) {
  const { data: batches, isLoading, error, refetch } = useReadContract({
    address: registryAddress,
    abi: coffeeRegistryAbi,
    functionName: 'getBatchesByOwner',
    args: [account],
    chainId,
  })
  const refreshBatches = useCallback(() => {
    void refetch()
  }, [refetch])

  useWatchContractEvent({
    address: registryAddress,
    abi: coffeeRegistryAbi,
    chainId,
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
              chainId={chainId}
            />
          ))}
        </div>
      ) : <p>Nenhum lote associado a esta carteira.</p>}
    </section>
  )
}

export function MyBatches({
  registryAddress,
  chainId,
}: {
  registryAddress: Address
  chainId: CoffeeChainId
}) {
  const connection = useConnection()
  const account = connection.addresses?.[0]

  if (!account) return <p className="muted">Conecte uma carteira para ver seus lotes.</p>
  return <OwnedBatches account={account} registryAddress={registryAddress} chainId={chainId} />
}
