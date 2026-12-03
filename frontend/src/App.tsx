import { useEffect, useState, type ReactNode } from 'react'
import type { Address } from 'viem'
import { useAccount } from 'wagmi'

import { CreateBatch } from './components/CreateBatch'
import { Logo } from './components/Logo'
import { MyBatches } from './components/MyBatches'
import { OpenBatchForm } from './components/OpenBatchForm'
import { SharedBatchPage } from './components/SharedBatchPage'
import { WalletConn } from './components/WalletConn'
import { chainId, coffeeRegistryAddress } from './contracts/coffee'

// Opcoes na navbar
const pages = [
  { id: 'lotes', title: 'Meus lotes' },
  { id: 'criar', title: 'Criar lote' },
  { id: 'ver', title: 'Ver lote' },
]

// Hook para sincronizar a pagina atual com a url.
function usePage() {
  const read = () => {
    const hash = window.location.hash
    if (hash.startsWith('#batch=')) return 'batch'
    return pages.find((p) => `#${p.id}` === hash)?.id ?? pages[0].id
  }
  const [page, setPage] = useState(read)
  useEffect(() => {
    const onChange = () => setPage(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return page
}

// Conteudo da pagina
function Page({ id, registryAddress }: { id: string; registryAddress: Address }) {
  const { address: account, chainId: connectedChainId } = useAccount()
  const ready = Boolean(account) && connectedChainId === chainId

  if (id === 'ver') return <OpenBatchForm />
  if (!account) return <p className="empty">Conecte a carteira.</p>
  if (!ready) return <p className="empty">Troque para a rede {chainId}.</p>
  if (id === 'criar') return <CreateBatch registryAddress={registryAddress} />
  return <MyBatches account={account} registryAddress={registryAddress} chainId={chainId} />
}

export default function App() {
  const current = usePage()

  const sharedBatch =
    new URLSearchParams(window.location.search).get('batch') ??
    (current === 'batch' ? window.location.hash.slice('#batch='.length) : null)

  let content: ReactNode
  if (!coffeeRegistryAddress) {
    content = <p className="empty">Implante o CoffeeRegistry e configure VITE_COFFEE_REGISTRY_ADDRESS.</p>
  } else if (sharedBatch !== null) {
    content = <SharedBatchPage batchAddress={sharedBatch} registryAddress={coffeeRegistryAddress} chainId={chainId} />
  } else {
    content = (
      <section className="section">
        <h2>{pages.find((p) => p.id === current)?.title}</h2>
        <Page id={current} registryAddress={coffeeRegistryAddress} />
      </section>
    )
  }

  return (
    <div className="frame">
      <header className="topbar">
        <Logo />
        <nav className="nav">
          {pages.map((p) => (
            <a key={p.id} href={`/#${p.id}`} className={!sharedBatch && p.id === current ? 'active' : undefined}>{p.title}</a>
          ))}
        </nav>
        <WalletConn />
      </header>
      {content}
    </div>
  )
}
