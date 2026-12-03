import type { Address } from 'viem'
import { useReadContract, useWatchContractEvent } from 'wagmi'

import { coffeeRegistryAbi, type CoffeeChainId } from '../contracts/coffee'
import { errorMessage } from '../utils'
import { BatchCard } from './BatchCard'

// Os lotes do usuario conectado.
export function MyBatches({ account, registryAddress, chainId }: {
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
  useWatchContractEvent({ address: registryAddress, abi: coffeeRegistryAbi, chainId, onLogs: () => void refetch() })

  if (isLoading) return <p className="status-text">Buscando seus lotes...</p>
  if (error) return <p className="error-text">Não foi possível buscar os lotes: {errorMessage(error)}</p>
  if (!batches?.length) return <p className="empty">Nenhum lote. <a href="#criar">Criar lote</a></p>

  return (
    <div className="batch-list">
      {batches.map((batch) => <BatchCard key={batch} batchAddress={batch} chainId={chainId} />)}
    </div>
  )
}
