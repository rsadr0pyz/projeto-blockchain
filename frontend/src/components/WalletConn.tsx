import { useState } from 'react'
import { useAccount, useConnect, useConnection, useConnectors, useDisconnect } from 'wagmi'

import { chainId } from '../contracts/coffee'
import { errorMessage, shortAddress } from '../utils'

// Botao de conexao
export function WalletConn() {
  const connection = useConnection()
  const { address: account } = useAccount()
  const { connect, error, isPending } = useConnect()
  const connectors = useConnectors()
  const { disconnect } = useDisconnect()
  const [open, setOpen] = useState(false)

  async function switchAccount() {
    const provider = await connection.connector?.getProvider() as { request?: (args: { method: string; params?: unknown[] }) => Promise<unknown> } | undefined
    await provider?.request?.({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] })
  }

  if (account) {
    const wrongChain = connection.chainId !== chainId
    return (
      <div className="wallet">
        <span className="wallet-chip" title={wrongChain ? `Troque a carteira para a rede ${chainId}` : account}>
          <span className={wrongChain ? 'dot warn' : 'dot'} />
          {wrongChain ? 'Rede errada' : shortAddress(account)}
        </span>
        <button type="button" className="small" onClick={switchAccount}>Trocar conta</button>
        <button type="button" className="small" onClick={() => disconnect()}>Sair</button>
      </div>
    )
  }

  return (
    <div className="wallet">
      <button type="button" className="primary small" disabled={isPending} onClick={() => setOpen(!open)}>
        {isPending ? 'Conectando...' : 'Conectar carteira'}
      </button>
      {open && (
        <div className="menu">
          {connectors.length === 0 && <p className="muted">Nenhuma carteira encontrada. Instale a MetaMask.</p>}
          {connectors.map((connector) => (
            <button key={connector.uid} type="button" onClick={() => { setOpen(false); connect({ connector }) }}>
              {connector.name}
            </button>
          ))}
          {error && <p className="error-text">{errorMessage(error)}</p>}
        </div>
      )}
    </div>
  )
}
