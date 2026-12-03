// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.19;

// Interface relevante para o contrato do lote
interface ICoffeeRegistry {
    function onBatchOwnershipTransferred(address from, address to) external;
    function createSplitBatch(address producer, address owner, uint32 sacks) external returns (address);
}
