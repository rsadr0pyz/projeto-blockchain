// Compares two addresses ignoring upper/lower case.
export function sameAddress(a?: string, b?: string) {
  return Boolean(a && b && a.toLowerCase() === b.toLowerCase())
}

// 0x1234...abcd, easier to read than the full address.
export function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

// Turns a contract timestamp (seconds) into a local date string.
export function formatDate(seconds: bigint) {
  return new Date(Number(seconds) * 1000).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })
}

// Wallet/contract errors carry a long technical message; show the short one when there is one.
export function errorMessage(error: Error) {
  return (error as Error & { shortMessage?: string }).shortMessage ?? error.message
}
