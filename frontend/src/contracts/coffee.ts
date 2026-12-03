import { isAddress, parseAbi } from 'viem'
import { hardhat, mainnet, sepolia } from 'wagmi/chains'


const configuredAddress = import.meta.env.VITE_COFFEE_REGISTRY_ADDRESS

export const coffeeRegistryAddress = 
                    configuredAddress && isAddress(configuredAddress) ? configuredAddress : undefined

const supportedChainIds = [hardhat.id, mainnet.id, sepolia.id] as const
const configuredChainId = Number(import.meta.env.VITE_COFFEE_CHAIN_ID ?? hardhat.id)
const resolvedChainId = supportedChainIds.find((id) => id === configuredChainId)

if (resolvedChainId === undefined) 
{
  throw new Error(`VITE_COFFEE_CHAIN_ID must be one of: ${supportedChainIds.join(', ')}`)
}

export const chainId = resolvedChainId
export type CoffeeChainId = typeof chainId

// ABI do contrato
export const coffeeRegistryAbi = parseAbi([
  'event BatchCreated(uint256 indexed batchId, address indexed batch, address indexed producer)',
  'event BatchOwnershipTransferred(address indexed batch, address indexed from, address indexed to)',
  'function createBatch(uint32 sacks, bytes harvestData) returns (address)',
  'function getBatchesByOwner(address account) view returns (address[])',
  'function isBatch(address batch) view returns (bool)',
])

export const coffeeBatchAbi = parseAbi([
  'struct Step { uint8 stepType; address actor; uint64 proposedAt; bytes data; }',
  'struct ApprovedStep { Step step; address approvedBy; uint64 confirmedAt; }',

  'event OwnershipTransferred(address indexed from, address indexed to)',
  'event StepProposed(uint256 indexed pendingId, address indexed proposer, uint8 indexed stepType, bytes data)',
  'event StepConfirmed(uint256 indexed pendingId, address indexed owner)',
  'event StepRejected(uint256 indexed pendingId, address indexed owner, bytes reason)',
  'event StepCancelled(uint256 indexed pendingId, address indexed proposer)',
  'event StepRecorded(uint8 indexed stepType, address indexed actor, address indexed approvedBy, bytes data)',

  'function batchId() view returns (uint256)',
  'function producer() view returns (address)',
  'function owner() view returns (address)',
  'function parent() view returns (address)',
  'function createdAt() view returns (uint64)',
  'function sacks() view returns (uint32)',
  'function getSteps() view returns (ApprovedStep[])',
  'function getPendingSteps() view returns (uint256[] ids, Step[] steps)',

  'function submitStep(uint8 stepType, bytes data) returns (uint256 pendingId)',
  'function confirmStep(uint256 pendingId)',
  'function rejectStep(uint256 pendingId, bytes reason)',
  'function cancelStep(uint256 pendingId)',
  'function transferOwnership(address newOwner)',
  'function split(uint32 childSacks) returns (address child)',
])
