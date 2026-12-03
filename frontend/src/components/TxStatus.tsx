import type { Transaction } from '../hooks/useTransaction'
import { errorMessage } from '../utils'

// Progresso da transacao
export function TxStatus({ tx, formError }: { tx: Transaction; formError?: string }) {
  const error = formError || (tx.error && errorMessage(tx.error))
  if (error) return <p className="error-text">{error}</p>
  if (tx.isConfirming) return <p className="status-text">Enviado. Aguardando a rede confirmar...</p>
  if (tx.isConfirmed) return <p className="ok-text" title={tx.hash}>Pronto! Registrado na blockchain.</p>
  if (tx.busy) return <p className="status-text">Confirme na sua carteira...</p>
  return null
}
