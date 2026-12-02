import { isAddress, type Address } from 'viem'
import { useReadContract } from 'wagmi'

import { coffeeRegistryAbi, type CoffeeChainId } from '../contracts/coffee'
import { BatchCard } from './MyBatches'

function RegisteredBatch({
  batchAddress,
  registryAddress,
  chainId,
}: {
  batchAddress: Address
  registryAddress: Address
  chainId: CoffeeChainId
}) {
  const { data: isBatch, isLoading, error } = useReadContract({
    address: registryAddress,
    abi: coffeeRegistryAbi,
    functionName: 'isBatch',
    args: [batchAddress],
    chainId,
  })

  if (isLoading) return <p className="status-text">Verificando o lote...</p>
  if (error) return <p className="error-text">Não foi possível verificar o lote: {error.message}</p>
  if (!isBatch) return <p className="error-text">Esse endereço não pertence a um lote registrado.</p>

  return <BatchCard batchAddress={batchAddress} chainId={chainId} sharedView />
}

export function SharedBatchPage({
  batchAddress: rawBatchAddress,
  registryAddress,
  chainId,
}: {
  batchAddress: string
  registryAddress: Address
  chainId: CoffeeChainId
}) {
  if (!isAddress(rawBatchAddress)) {
    return <p className="error-text">O endereço do lote na URL é inválido.</p>
  }

  return (
    <section>
      <p><a href={window.location.pathname}>Voltar à página inicial</a></p>
      <h2>Lote detalhado</h2>
      <RegisteredBatch
        batchAddress={rawBatchAddress}
        registryAddress={registryAddress}
        chainId={chainId}
      />
    </section>
  )
}
