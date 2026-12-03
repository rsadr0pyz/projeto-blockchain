// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/proxy/utils/Initializable.sol";

import "./ICoffeeRegistry.sol";
import "./StepTypes.sol";

/// @title CoffeeBatch
/// @notice Um lote de café, inclui todo o histórico de etapas, divisão de lote, etc.
///         é criado por CoffeeRegistry usando contract factory.
///
///         Quando um passo é feito por outra pessoa, ela pode propor uma etapa ao lote,
///         se o dono aceitar, a etapa é incorporada considerando quem realizou. 
///         As etapas feitas pelo dono são registradas imediatamente.
contract CoffeeBatch is Initializable {

    // Um Step é um id junto de bytes livres, os bytes são interpretados de acordo com um
    // formato pré-estabelecido. Isso permite a adição de novas etapas sem modificar o contrato,
    // apenas alterando o padrão estabelecido na ABI.
    struct Step {
        uint8 stepType;
        address actor;
        uint64 proposedAt;
        bytes data;
    }

    // Uma etapa que foi incorporada.
    struct ApprovedStep {
        Step step;
        address approvedBy;
        uint64 confirmedAt;
    }

    ICoffeeRegistry public registry;
    uint256 public batchId; // indice do lote
    address public producer;
    address public owner;

    // caso esse lote seja produto de uma divisão de lote e não uma criação do zero (nesse caso, o valor é 0)
    address public parent; 

    uint64 public createdAt;
    uint32 public sacks;

    ApprovedStep[] private _steps;

    // controle de propostas
    uint256 public pendingCount; 
    mapping(uint256 => Step) private _stepMap;
    uint256[] private _openProposals;
    mapping(uint256 => uint256) private _indexPendingIdMap; 

    event OwnershipTransferred(address indexed from, address indexed to);
    event StepProposed(uint256 indexed pendingId, address indexed proposer, uint8 indexed stepType, bytes data);
    event StepConfirmed(uint256 indexed pendingId, address indexed owner);
    event StepRejected(uint256 indexed pendingId, address indexed owner, bytes reason);
    event StepCancelled(uint256 indexed pendingId, address indexed proposer);
    event StepRecorded(uint8 indexed stepType, address indexed actor, address indexed approvedBy, bytes data);

    error PendingStepNotFound(uint256 pendingId);
    error NotOwner(address caller);
    error NotProposer(uint256 pendingId, address caller);
    error InvalidOwner();
    error InvalidStepType(uint8 stepType);
    error InvalidSacks(uint32 sacks);

    // O contrato modelo não pode ser inicializado, só os clones.
    constructor() {
        _disableInitializers();
    }


    function initialize(
        uint256 batchId_,
        address producer_,
        address owner_,
        uint32 sacks_,
        address parent_,
        uint8 firstStepType,
        bytes calldata firstStepData
    ) external initializer {
        if (sacks_ == 0) revert InvalidSacks(sacks_);
        registry = ICoffeeRegistry(msg.sender);
        batchId = batchId_;
        producer = producer_;
        owner = owner_;
        parent = parent_;
        sacks = sacks_;
        createdAt = uint64(block.timestamp);
        _record(firstStepType, firstStepData);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner(msg.sender);
        _;
    }

    // ======  Acoes exclusivas do dono  ======
 
    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert InvalidOwner();
        address from = owner;
        _record(OWNERSHIP_TRANSFER, abi.encodePacked(from, newOwner));
        owner = newOwner;
        emit OwnershipTransferred(from, newOwner);
        registry.onBatchOwnershipTransferred(from, newOwner);
    }

    // o novo lote vai para o mesmo dono
    function split(uint32 childSacks) external onlyOwner returns (address child) {
        if (childSacks == 0 || childSacks >= sacks) revert InvalidSacks(childSacks);
        sacks -= childSacks;
        child = registry.createSplitBatch(producer, owner, childSacks);
        _record(SPLIT, abi.encodePacked(child, childSacks));
    }

    // ======  Etapas  ====== 

    // Nova etapa. Sender é Dono ? registra direto : cria proposta
    function submitStep(uint8 stepType, bytes calldata data) external returns (uint256 pendingId) {
        if (stepType == 0 || stepType > LAST_USER_STEP) revert InvalidStepType(stepType);
        Step memory s = Step(stepType, msg.sender, uint64(block.timestamp), data);
        if (msg.sender != owner) return _queueStep(s);
        _apply(s);
    }

    // Confirmar proposta
    function confirmStep(uint256 pendingId) external onlyOwner {
        Step memory s = _openPending(pendingId);
        _closePending(pendingId);
        emit StepConfirmed(pendingId, msg.sender);
        _apply(s);
    }

    // Recusar proposta
    function rejectStep(uint256 pendingId, bytes calldata reason) external onlyOwner {
        _openPending(pendingId);
        _closePending(pendingId);
        emit StepRejected(pendingId, msg.sender, reason);
    }

    // Cancelar uma proposta feita
    function cancelStep(uint256 pendingId) external {
        if (_openPending(pendingId).actor != msg.sender) revert NotProposer(pendingId, msg.sender);
        _closePending(pendingId);
        emit StepCancelled(pendingId, msg.sender);
    }

    function stepCount() external view returns (uint256) {
        return _steps.length;
    }

    function getSteps() external view returns (ApprovedStep[] memory) {
        return _steps;
    }

    function getPendingStep(uint256 pendingId) external view returns (Step memory) {
        return _openPending(pendingId);
    }

    function getPendingSteps() external view returns (uint256[] memory ids, Step[] memory steps) {
        ids = _openProposals;
        steps = new Step[](ids.length);
        for (uint256 i; i < ids.length; ++i) steps[i] = _stepMap[ids[i]];
    }



    // ======  Interno  ====== 

    // Registra uma etapa feita pelo dono
    function _record(uint8 stepType, bytes memory data) private {
        _apply(Step(stepType, owner, uint64(block.timestamp), data));
    }

    // Aprova uma proposta
    function _apply(Step memory s) private {
        _steps.push(ApprovedStep(s, owner, uint64(block.timestamp)));
        emit StepRecorded(s.stepType, s.actor, owner, s.data);
    }

    // Registra uma proposta
    function _queueStep(Step memory s) private returns (uint256 pendingId) {
        pendingId = ++pendingCount;
        _stepMap[pendingId] = s;
        _openProposals.push(pendingId);
        _indexPendingIdMap[pendingId] = _openProposals.length;
        emit StepProposed(pendingId, msg.sender, s.stepType, s.data);
    }

    // Remove uma proposta da lista de pendentes
    function _closePending(uint256 pendingId) private {
        uint256 index = _indexPendingIdMap[pendingId] - 1;
        uint256 lastId = _openProposals[_openProposals.length - 1];
        _openProposals[index] = lastId;
        _indexPendingIdMap[lastId] = index + 1; // como 0 é o valor padrao para n existe, usa-se essa maracutaia
        _openProposals.pop();
        delete _indexPendingIdMap[pendingId];
        delete _stepMap[pendingId];
    }

    function _openPending(uint256 pendingId) private view returns (Step storage) {
        if (_indexPendingIdMap[pendingId] == 0) revert PendingStepNotFound(pendingId);
        return _stepMap[pendingId];
    }
}
