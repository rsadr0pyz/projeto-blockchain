import { useConnection } from 'wagmi'

import { sameAddress, shortAddress } from '../utils'

// Componente para mostrar o endereço
export function Address({ value }: { value: string }) {
  const account = useConnection().addresses?.[0]
  return (
    <code title={value}>
      {shortAddress(value)}
      {sameAddress(value, account) && ' (você)'}
    </code>
  )
}
