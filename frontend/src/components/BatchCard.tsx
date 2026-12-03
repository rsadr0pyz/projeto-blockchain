import { zeroAddress, type Address as AddressType } from 'viem'
import { useConnection } from 'wagmi'

import { type CoffeeChainId } from '../contracts/coffee'
import { useBatch } from '../hooks/useBatch'
import { useTransaction } from '../hooks/useTransaction'
import { formatDate, sameAddress } from '../utils'
import { Address } from './Address'
import { BatchActions } from './BatchActions'
import { PendingSteps } from './PendingSteps'
import { StepHistory } from './StepHistory'
import { TxStatus } from './TxStatus'

// compilação de todas as informações do lote
export function BatchCard({ batchAddress, chainId, sharedView = false }: {
  batchAddress: AddressType
  chainId: CoffeeChainId
  sharedView?: boolean //Só é editavel se estiver na shared view.
}) {
  const connection = useConnection()
  const account = connection.addresses?.[0]
  const batch = useBatch(batchAddress, chainId)
  const tx = useTransaction()

  if (!batch) return <article className="card"><p className="muted">Carregando lote...</p></article>

  const isOwner = sameAddress(batch.owner, account)
  const canInteract = Boolean(account) && connection.chainId === chainId //Esta logado e na rede certa.

  const history = (
    <>
      <StepHistory steps={batch.steps} />
      <PendingSteps
        pending={batch.pending}
        batchAddress={batchAddress}
        tx={tx}
        account={canInteract ? account : undefined}
        canConfirm={sharedView && isOwner && canInteract}
      />
    </>
  )

  return (
    <article className="card">
      <div className="batch-head">
        <h3>Lote #{batch.batchId.toString()}</h3>
        {sharedView
          ? <code>{batchAddress}</code>
          : <a className="button small" href={`#batch=${batchAddress}`}>Abrir</a>}
      </div>

      <div className="facts">
        <p className="fact"><span>Sacas</span>{batch.sacks}</p>
        <p className="fact"><span>Dono</span><Address value={batch.owner} /></p>
        <p className="fact"><span>Criado em</span>{formatDate(batch.createdAt)}</p>
        {batch.parent !== zeroAddress && (
          <p className="fact"><span>Origem</span><a href={`?batch=${batch.parent}`}><Address value={batch.parent} /></a></p>
        )}
      </div>

      {sharedView ? history : (
        <details>
          <summary>Histórico ({batch.steps.length})</summary>
          <div className="form-stack">{history}</div>
        </details>
      )}

      {sharedView && canInteract && <BatchActions batch={batch} batchAddress={batchAddress} tx={tx} isOwner={isOwner} />}
      {sharedView && account && !canInteract && <p className="error-text">Troque para a rede {chainId}.</p>} {/* Conectado na rede errada*/}
      <TxStatus tx={tx} />
    </article>
  )
}
