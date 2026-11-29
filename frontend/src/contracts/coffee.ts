import { isAddress } from 'viem'

const configuredAddress = import.meta.env.VITE_COFFEE_REGISTRY_ADDRESS

export const coffeeRegistryAddress =
  configuredAddress && isAddress(configuredAddress) ? configuredAddress : undefined
export const chainId = Number(import.meta.env.VITE_COFFEE_CHAIN_ID ?? 31337)

export const coffeeRegistryAbi = [
  {
    type: 'function',
    name: 'getBatchesByOwner',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'address[]' }],
  },
  {
    type: 'function',
    name: 'createBatch',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'stepTypeId', type: 'uint32' },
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
    type: 'function',
    name: 'batchId',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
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
