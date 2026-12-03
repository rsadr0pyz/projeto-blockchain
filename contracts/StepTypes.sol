// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.19;

// Etapas definidas na ABI (especificação modificável pelo grupo responsável)
// Apenas etapas que são adicionadas pelo próprio contrato.
uint8 constant HARVEST = 1;
uint8 constant LAST_USER_STEP = 8; 


uint8 constant OWNERSHIP_TRANSFER = 100;
uint8 constant SPLIT = 101; // no lote original da divisão
uint8 constant SPLIT_FROM = 102; // no lote derivado da divisão
