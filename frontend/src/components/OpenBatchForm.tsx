import { useState, type FormEvent } from 'react'
import { isAddress } from 'viem'

// Pagina para abrir um contrato por endereço
export function OpenBatchForm() {
  const [batchAddress, setBatchAddress] = useState('')
  const [error, setError] = useState('')

  function openBatch(event: FormEvent) {
    event.preventDefault()
    if (!isAddress(batchAddress.trim())) return setError('Esse não parece um endereço válido (começa com 0x e tem 42 caracteres).')
    window.location.search = new URLSearchParams({ batch: batchAddress.trim() }).toString()
  }

  return (
    <form className="card" onSubmit={openBatch}>
      <div className="inline-form">
        <input
          aria-label="Endereço do contrato do lote"
          placeholder="0x… endereço do contrato do lote"
          required
          value={batchAddress}
          onChange={(e) => setBatchAddress(e.target.value)}
        />
        <button type="submit" className="primary">Abrir lote</button>
      </div>
      {error && <p className="error-text">{error}</p>}
    </form>
  )
}
