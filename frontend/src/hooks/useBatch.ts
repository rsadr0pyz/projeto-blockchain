import type { Address, ContractFunctionName } from 'viem'
import { useReadContracts, useWatchContractEvent } from 'wagmi'

import { coffeeBatchAbi, type CoffeeChainId } from '../contracts/coffee'

// Le as informacoes do lote.
// Atualiza conforme ocrorrem eventos.
export function useBatch(address: Address, chainId: CoffeeChainId) {
  const read = <F extends ContractFunctionName<typeof coffeeBatchAbi, 'view'>>(functionName: F) =>
    ({ address, abi: coffeeBatchAbi, chainId, functionName }) as const

  const { data, refetch } = useReadContracts({
    allowFailure: false,
    contracts: [
      read('batchId'), read('producer'), read('owner'), read('parent'),
      read('createdAt'), read('sacks'), read('getSteps'), read('getPendingSteps'),
    ],
  })

  useWatchContractEvent({ address, abi: coffeeBatchAbi, chainId, onLogs: () => void refetch() })

  if (!data) return undefined
  const [batchId, producer, owner, parent, createdAt, sacks, steps, [pendingIds, pendingSteps]] = data

  return {
    batchId, producer, owner, parent, createdAt, sacks, steps,
    pending: pendingIds.map((id, i) => ({ id, ...pendingSteps[i] })),
  }
}

export type Batch = NonNullable<ReturnType<typeof useBatch>>
