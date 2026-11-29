
import { useEffect, useState } from 'react'

import { useConnection, useWaitForTransactionReceipt, useWriteContract} from 'wagmi'

import { coffeeRegistryAddress, coffeeRegistryAbi } from '../contracts/coffee'
import { chainId } from '../contracts/coffee'

export function CreateBatch() {
  const connection = useConnection()

  const [quantitySack, setQuantitySack] = useState('')
  const [originLocation, setOriginLocation] = useState('')
  const [storageLocation, setStorageLocation] = useState('')
  const [formError, setFormError] = useState('')

  const isConnected = connection.status === 'connected'

  const {
    data: hash,
    isPending,
    error: writeError,
    mutate: writeContract,
  } = useWriteContract()

  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    error: receiptError,
  } = useWaitForTransactionReceipt({ hash })

  const isDisabled =
    !isConnected ||
    !coffeeRegistryAddress ||
    connection.chainId !== chainId ||
    isPending ||
    isConfirming

  function handleCreateBatch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!isConnected || !coffeeRegistryAddress || connection.chainId !== chainId) return
    const sacks = Number(quantitySack)
    if (!Number.isSafeInteger(sacks) || sacks < 1 || sacks > 0xffffffff) {
      setFormError('Informe uma quantidade entre 1 e 4294967295 sacas.')
      return
    }

    setFormError('')
    writeContract({
      address: coffeeRegistryAddress,
      abi: coffeeRegistryAbi,
      functionName: 'createBatch',
      args: [
        0,
        sacks,
        originLocation.trim(),
        storageLocation.trim(),
        '0x',
      ],
    })
  }

  useEffect(() => {
    if (isConfirmed) {
      setQuantitySack('')
      setOriginLocation('')
      setStorageLocation('')
    }
  }, [isConfirmed])

  return (
    <section >
      <h2>Criar Novo Lote</h2>
      <form onSubmit={handleCreateBatch} className="form-stack">
        <label>
          Quantidade (Sacas):
          <input
            type="number"
            min="1"
            max="4294967295"
            step="1"
            required
            value={quantitySack}
            onChange={(e) => setQuantitySack(e.target.value)}
            />
        </label>

        <label>
            Origem:
            <input
              type="text"
              required
              value={originLocation}
              onChange={(e) => setOriginLocation(e.target.value)}
            />
        </label>

        <label>
          Local de Armazenamento:
          <input
            type="text"
            required
            value={storageLocation}
            onChange={(e) => setStorageLocation(e.target.value)}
          />
        </label>

        <button type="submit" disabled={isDisabled}>
          {isPending ? 'Assinando na carteira...'
          : isConfirming ? 'Criando contrato do lote...'
          : 'Registrar Lote'}
        </button>
      </form>

      {hash && (
        <p className="status-text">
          Transação enviada: <code>{hash}</code>
        </p>
      )}

      {(formError || writeError || receiptError) && (
        <p className="error-text">
          {formError || writeError?.message || receiptError?.message}
        </p>
      )}
    </section>
  )
}