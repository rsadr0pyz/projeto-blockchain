// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/proxy/Clones.sol";

import "./CoffeeBatch.sol";
import "./ICoffeeRegistry.sol";
import "./StepTypes.sol";

/// @title CoffeeRegistry
/// 
///
///         Contrato de gerenciamento
///         Cria os lotes usando o padrao contract factory
///         
contract CoffeeRegistry is ICoffeeRegistry {

    address public immutable batchImplementation;

    address[] private _batches;
    mapping(address => bool) public isBatch;
    mapping(address => address[]) private _ownedBatches;
    mapping(address => mapping(address => uint256)) private _ownedBatchPositions;

    event BatchCreated(uint256 indexed batchId, address indexed batch, address indexed producer);
    event BatchOwnershipTransferred(address indexed batch, address indexed from, address indexed to);

    error NotABatch(address caller);

    constructor() {
        batchImplementation = address(new CoffeeBatch());
    }

    // ============  Lotes  ============

    //Cria um novo lote. Inclui a etapa de colheita por padrao.
    function createBatch(uint32 sacks, bytes calldata harvestData) external returns (address) {
        return _newBatch(msg.sender, msg.sender, sacks, address(0), HARVEST, harvestData);
    }

    // Divide um lote em dois contratos.
    function createSplitBatch(address producer, address owner, uint32 sacks) external returns (address) {
        if (!isBatch[msg.sender]) revert NotABatch(msg.sender);
        return _newBatch(producer, owner, sacks, msg.sender, SPLIT_FROM, abi.encodePacked(msg.sender, sacks));
    }

    function batchCount() external view returns (uint256) {
        return _batches.length;
    }

    function batchAt(uint256 batchId) external view returns (address) {
        return _batches[batchId];
    }

    // Recebe os lotes no intervalo [offset, offset + limit)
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

    // funcao chamada pelo contrato do lote
    function onBatchOwnershipTransferred(address from, address to) external {
        if (!isBatch[msg.sender]) revert NotABatch(msg.sender);
        _removeOwnedBatch(from, msg.sender);
        _addOwnedBatch(to, msg.sender);
        emit BatchOwnershipTransferred(msg.sender, from, to);
    }



    // INTERNO

    function _newBatch(
        address producer,
        address owner,
        uint32 sacks,
        address parent,
        uint8 firstStepType,
        bytes memory firstStepData
    ) private returns (address batch) {
        uint256 batchId = _batches.length;
        batch = Clones.clone(batchImplementation);
        _batches.push(batch);
        isBatch[batch] = true;
        _addOwnedBatch(owner, batch);

        emit BatchCreated(batchId, batch, producer);
        CoffeeBatch(batch).initialize(batchId, producer, owner, sacks, parent, firstStepType, firstStepData);
    }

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
