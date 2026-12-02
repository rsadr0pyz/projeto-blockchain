import { useState } from 'react'
import { isAddress } from 'viem'

import { WalletConn } from './components/WalletConn'
import { CreateBatch } from './components/CreateBatch'
import { MyBatches } from './components/MyBatches'
import { SharedBatchPage } from './components/SharedBatchPage'
import { useConnection } from 'wagmi'
import { chainId, coffeeRegistryAddress } from './contracts/coffee'

function OpenBatchForm() {
  const [batchAddress, setBatchAddress] = useState('')
  const [error, setError] = useState('')

  function openBatch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isAddress(batchAddress)) {
      setError('Informe um endereço Ethereum válido.')
      return
    }

    setError('')
    const query = new URLSearchParams({ batch: batchAddress })
    window.location.search = query.toString()
  }

  return (
    <section>
      <h2>Visualizar um Lote</h2>
      <form className="form-stack" onSubmit={openBatch}>
        <label>
          Endereço do contrato:
          <input
            type="text"
            required
            value={batchAddress}
            onChange={(event) => setBatchAddress(event.target.value)}
          />
        </label>
        <button type="submit">Abrir lote</button>
      </form>
      {error && <p className="error-text">{error}</p>}
    </section>
  )
}

function App() {
  const connection = useConnection()
  const isConnected = connection.status === 'connected'
  const sharedBatchAddress = new URLSearchParams(window.location.search).get('batch')

  return (
    <>
      <WalletConn />
      {!coffeeRegistryAddress ? (
        <p className="error-text">
          Implante o CoffeeRegistry e configure VITE_COFFEE_REGISTRY_ADDRESS.
        </p>
      ) : sharedBatchAddress !== null ? (
        <SharedBatchPage
          batchAddress={sharedBatchAddress}
          registryAddress={coffeeRegistryAddress}
          chainId={chainId}
        />
      ) : (
        <>
          <OpenBatchForm />
          {isConnected ? (
            connection.chainId !== chainId ? (
              <p className="error-text">
                Conecte a carteira à rede {chainId} para consultar e interagir com seus lotes.
              </p>
            ) : (
              <>
                <CreateBatch />
                <MyBatches registryAddress={coffeeRegistryAddress} chainId={chainId} />
              </>
            )
          ) : (
            <p className="muted">Conecte uma carteira para criar ou consultar seus lotes.</p>
          )}
        </>
      )}
    </>
  )
}

export default App
