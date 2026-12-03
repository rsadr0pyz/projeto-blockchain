import { isAddress, type Address } from 'viem'
import { useReadContract } from 'wagmi'

import { coffeeRegistryAbi, type CoffeeChainId } from '../contracts/coffee'
import { errorMessage } from '../utils'
import { BatchCard } from './BatchCard'

// Informaçoes completas de um lote + interface de edicao
export function SharedBatchPage({ batchAddress, registryAddress, chainId }: {
  batchAddress: string
  registryAddress: Address
  chainId: CoffeeChainId
}) {
  const valid = isAddress(batchAddress)
  const { data: isBatch, isLoading, error } = useReadContract({
    address: registryAddress,
    abi: coffeeRegistryAbi,
    functionName: 'isBatch',
    args: valid ? [batchAddress] : undefined,
    chainId,
    query: { enabled: valid },
  })

  let content
  if (!valid) content = <p className="empty">O endereço do lote no link é inválido.</p>
  else if (isLoading) content = <p className="status-text">Verificando o lote...</p>
  else if (error) content = <p className="empty">Não foi possível verificar o lote: {errorMessage(error)}</p>
  else if (!isBatch) content = <p className="empty">Esse endereço não pertence a um lote registrado.</p>
  else content = <BatchCard batchAddress={batchAddress} chainId={chainId} sharedView />


  const backHref = new URLSearchParams(window.location.search).has('batch')
    ? window.location.pathname
    : '#lotes'

  return (
    <section className="section">
      <a className="muted back" href={backHref}>← Voltar</a>
      {content}
    </section>
  )
}
