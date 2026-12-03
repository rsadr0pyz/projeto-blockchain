import { useWaitForTransactionReceipt, useWriteContract } from 'wagmi'

// Manda uma transação e espera ela ser confirmada
export function useTransaction() {
  const { data: hash, isPending, error, mutate: send } = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash })

  return {
    send,
    hash,
    isConfirming: receipt.isLoading,
    isConfirmed: receipt.isSuccess,
    busy: isPending || receipt.isLoading,
    error: error ?? receipt.error,
  }
  
}

export type Transaction = ReturnType<typeof useTransaction>
