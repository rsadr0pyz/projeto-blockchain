import { createConfig, http } from 'wagmi'
import { hardhat, mainnet, sepolia } from 'wagmi/chains'

export const config = createConfig({
  chains: [hardhat, mainnet, sepolia],
  transports: {
    [hardhat.id]: http(),
    [mainnet.id]: http(),
    [sepolia.id]: http(),
  },
})

declare module 'wagmi' {
  interface Register {
    config: typeof config
  }
}
