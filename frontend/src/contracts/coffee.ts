import { isAddress } from 'viem'
import { hardhat, mainnet, sepolia } from 'wagmi/chains'

const configuredAddress = import.meta.env.VITE_COFFEE_REGISTRY_ADDRESS

export const coffeeRegistryAddress =
  configuredAddress && isAddress(configuredAddress) ? configuredAddress : undefined
const supportedChainIds = [hardhat.id, mainnet.id, sepolia.id] as const
const configuredChainId = Number(import.meta.env.VITE_COFFEE_CHAIN_ID ?? hardhat.id)
const resolvedChainId = supportedChainIds.find((supportedId) => supportedId === configuredChainId)

if (resolvedChainId === undefined) {
  throw new Error(`VITE_COFFEE_CHAIN_ID must be one of: ${supportedChainIds.join(', ')}`)
}

export const chainId = resolvedChainId
export type CoffeeChainId = typeof chainId
export const coffeeStageLabels = [
  'Cereja',
  'Tratado',
  'Seco',
  'Seco tratado',
  'Torrado',
  'Em pó',
  'Empacotado',
  'Avaliado',
] as const
export const transportStepTypeId = 8

export const coffeeRegistryAbi = [
  {
    type: 'event',
    name: 'BatchCreated',
    inputs: [
      { name: 'batchId', type: 'uint256', indexed: true },
      { name: 'batch', type: 'address', indexed: true },
      { name: 'producer', type: 'address', indexed: true },
    ],
  },
  {
    type: 'event',
    name: 'BatchOwnershipTransferred',
    inputs: [
      { name: 'batch', type: 'address', indexed: true },
      { name: 'from', type: 'address', indexed: true },
      { name: 'to', type: 'address', indexed: true },
    ],
  },
  {
    type: 'function',
    name: 'getBatchesByOwner',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'address[]' }],
  },
  {
    type: 'function',
    name: 'isBatch',
    stateMutability: 'view',
    inputs: [{ name: 'batch', type: 'address' }],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'createBatch',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'sacks', type: 'uint32' },
      { name: 'origin', type: 'string' },
      { name: 'storageLocation', type: 'string' },
      { name: 'details', type: 'bytes' },
    ],
    outputs: [{ name: 'batch', type: 'address' }],
  },
] as const

export const coffeeBatchAbi = [
  {
    type: 'event',
    name: 'OwnershipTransferred',
    inputs: [
      { name: 'from', type: 'address', indexed: true },
      { name: 'to', type: 'address', indexed: true },
    ],
  },
  {
    type: 'event',
    name: 'StepProposed',
    inputs: [
      { name: 'pendingId', type: 'uint256', indexed: true },
      { name: 'proposer', type: 'address', indexed: true },
      { name: 'stepTypeId', type: 'uint32', indexed: true },
      { name: 'sourceLocation', type: 'string', indexed: false },
      { name: 'destination', type: 'string', indexed: false },
      { name: 'details', type: 'bytes', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'StepConfirmed',
    inputs: [
      { name: 'pendingId', type: 'uint256', indexed: true },
      { name: 'owner', type: 'address', indexed: true },
    ],
  },
  {
    type: 'event',
    name: 'StepRejected',
    inputs: [
      { name: 'pendingId', type: 'uint256', indexed: true },
      { name: 'owner', type: 'address', indexed: true },
      { name: 'reason', type: 'bytes', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'StepCancelled',
    inputs: [
      { name: 'pendingId', type: 'uint256', indexed: true },
      { name: 'proposer', type: 'address', indexed: true },
    ],
  },
  {
    type: 'event',
    name: 'StepRecorded',
    inputs: [
      { name: 'stepTypeId', type: 'uint32', indexed: true },
      { name: 'actor', type: 'address', indexed: true },
      { name: 'approvedBy', type: 'address', indexed: true },
      { name: 'sourceLocation', type: 'string', indexed: false },
      { name: 'destination', type: 'string', indexed: false },
      { name: 'details', type: 'bytes', indexed: false },
    ],
  },
  {
    type: 'function',
    name: 'currentStage',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }],
  },
  {
    type: 'function',
    name: 'currentLocation',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
  },
  {
    type: 'function',
    name: 'submitTransport',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'destination', type: 'string' },
      { name: 'details', type: 'bytes' },
    ],
    outputs: [{ name: 'pendingId', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'batchId',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'producer',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'function',
    name: 'createdAt',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint64' }],
  },
  {
    type: 'function',
    name: 'sacks',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint32' }],
  },
  {
    type: 'function',
    name: 'origin',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
  },
  {
    type: 'function',
    name: 'storageLocation',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
  },
  {
    type: 'function',
    name: 'owner',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'function',
    name: 'getSteps',
    stateMutability: 'view',
    inputs: [],
    outputs: [{
      name: '',
      type: 'tuple[]',
      components: [
        {
          name: 'step',
          type: 'tuple',
          components: [
            { name: 'stepTypeId', type: 'uint32' },
            { name: 'actor', type: 'address' },
            { name: 'proposedAt', type: 'uint64' },
            { name: 'sourceLocation', type: 'string' },
            { name: 'destination', type: 'string' },
            { name: 'details', type: 'bytes' },
          ],
        },
        { name: 'approvedBy', type: 'address' },
        { name: 'confirmedAt', type: 'uint64' },
      ],
    }],
  },
  {
    type: 'function',
    name: 'getPendingSteps',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { name: 'ids', type: 'uint256[]' },
      {
        name: 'steps',
        type: 'tuple[]',
        components: [
          { name: 'stepTypeId', type: 'uint32' },
          { name: 'actor', type: 'address' },
          { name: 'proposedAt', type: 'uint64' },
          { name: 'sourceLocation', type: 'string' },
          { name: 'destination', type: 'string' },
          { name: 'details', type: 'bytes' },
        ],
      },
    ],
  },
  {
    type: 'function',
    name: 'submitStep',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'stepTypeId', type: 'uint32' },
      { name: 'details', type: 'bytes' },
    ],
    outputs: [{ name: 'pendingId', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'confirmStep',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'pendingId', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'rejectStep',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'pendingId', type: 'uint256' },
      { name: 'reason', type: 'bytes' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'cancelStep',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'pendingId', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'transferOwnership',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'newOwner', type: 'address' }],
    outputs: [],
  },
] as const
