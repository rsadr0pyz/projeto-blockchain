// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/proxy/Clones.sol";

import "./CoffeeBatch.sol";
import "./ICoffeeRegistry.sol";

/// @title CoffeeRegistry
/// @notice Creates one CoffeeBatch contract per batch.
///
///         Batches are EIP-1167 minimal proxy clones of a single CoffeeBatch
///         implementation: each new batch is its own contract (own address and
///         storage), but costs a fraction of a full deployment.
///
contract CoffeeRegistry is ICoffeeRegistry {
    /// @notice The code every batch clone runs.
    address public immutable batchImplementation;

    address[] private _batches;
    mapping(address => bool) public isBatch;
    mapping(address => address[]) private _ownedBatches;
    mapping(address => mapping(address => uint256)) private _ownedBatchPositions;

    event BatchCreated(uint256 indexed batchId, address indexed batch, address indexed producer);
    /// @notice Mirrors every batch's ownership changes, so "batches owned by X" can be found here.
    event BatchOwnershipTransferred(address indexed batch, address indexed from, address indexed to);

    error NotABatch(address caller);

    constructor() {
        batchImplementation = address(new CoffeeBatch());
    }

    // ─── Batches ─────────────────────────────────────────────────────────

    /// @notice Creates a new batch contract in the initial Cereja stage.
    ///         The caller becomes its producer and owner.
    function createBatch(
        uint32 sacks,
        string calldata origin,
        string calldata storageLocation,
        bytes calldata details
    ) external returns (address batch) {
        uint256 batchId = _batches.length;
        CoffeeBatch.BatchMetadata memory metadata =
            CoffeeBatch.BatchMetadata(sacks, origin, storageLocation);
        batch = Clones.clone(batchImplementation);
        _batches.push(batch);
        isBatch[batch] = true;
        _addOwnedBatch(msg.sender, batch);

        emit BatchCreated(batchId, batch, msg.sender);
        CoffeeBatch(batch).initialize(batchId, msg.sender, metadata, details);
    }

    function batchCount() external view returns (uint256) {
        return _batches.length;
    }

    function batchAt(uint256 batchId) external view returns (address) {
        return _batches[batchId];
    }

    /// @notice Batch addresses in [offset, offset + limit), for paging through many batches.
    function getBatches(uint256 offset, uint256 limit) external view returns (address[] memory page) {
        uint256 end = offset + limit;
        if (end > _batches.length) end = _batches.length;
        if (offset >= end) return new address[](0);
        page = new address[](end - offset);
        for (uint256 i; i < page.length; ++i) page[i] = _batches[offset + i];
    }

    function getBatchesByOwner(address account) external view returns (address[] memory) {
        return _ownedBatches[account];
    }

    function onBatchOwnershipTransferred(address from, address to) external {
        if (!isBatch[msg.sender]) revert NotABatch(msg.sender);
        _removeOwnedBatch(from, msg.sender);
        _addOwnedBatch(to, msg.sender);
        emit BatchOwnershipTransferred(msg.sender, from, to);
    }

    // ─── Internals ───────────────────────────────────────────────────────

    function _addOwnedBatch(address account, address batch) private {
        _ownedBatches[account].push(batch);
        _ownedBatchPositions[account][batch] = _ownedBatches[account].length;
    }

    function _removeOwnedBatch(address account, address batch) private {
        uint256 position = _ownedBatchPositions[account][batch];
        uint256 lastIndex = _ownedBatches[account].length - 1;
        if (position - 1 != lastIndex) {
            address lastBatch = _ownedBatches[account][lastIndex];
            _ownedBatches[account][position - 1] = lastBatch;
            _ownedBatchPositions[account][lastBatch] = position;
        }
        _ownedBatches[account].pop();
        delete _ownedBatchPositions[account][batch];
    }
}
