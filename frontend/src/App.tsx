import { WalletConn } from './components/WalletConn'
import { CreateBatch } from './components/CreateBatch'
import { MyBatches } from './components/MyBatches'
import { useConnection } from 'wagmi'
import { chainId, coffeeRegistryAddress } from './contracts/coffee'

function App() {
  const connection = useConnection()
  const isConnected = connection.status === 'connected'
  return (
    <>
      <WalletConn/>
      {isConnected &&
        <>
          {!coffeeRegistryAddress ? (
            <p className="error-text">
              Implante o CoffeeRegistry e configure VITE_COFFEE_REGISTRY_ADDRESS.
            </p>
          ) : connection.chainId !== chainId ? (
            <p className="error-text">
              Conecte a carteira à rede {chainId} para consultar e interagir com os lotes.
            </p>
          ) : (
            <>
              <CreateBatch/>
              <MyBatches registryAddress={coffeeRegistryAddress}/>
            </>
          )}
        </>
      }
    </>
  )
}

export default App
