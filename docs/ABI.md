# ABI dos dados das etapas

Cada etapa de um lote é gravada no contrato como **um tipo** (`uint8`) e **bytes crus** (`bytes data`).
O contrato não lê esses bytes, só guarda quem enviou e quando. Este documento diz o que cada byte significa.
O frontend usa exatamente este formato para montar os bytes (`encodeStepData`) e para mostrá-los (`decodeStepData`),
em `frontend/src/stepData.ts`.

## Regras gerais

- Os campos vêm **um depois do outro, sem espaço entre eles** (como `abi.encodePacked`).
- Números inteiros são **big-endian** (o byte mais significativo vem primeiro). `int` usa complemento de dois.
- **Decimais**: guarda-se `valor × 10^casas`. Ex.: 12,5 % com 1 casa vira `125` (`0x007D`).
- **Data**: `uint32` com segundos Unix. "Data" (sem hora) é meia-noite UTC daquele dia.
- **Lista**: um byte com o índice da opção. Índices sem opção ficam reservados para o futuro.
- **Texto**: UTF-8 terminado em `0x00` (null-terminated). Texto vazio é só o byte `0x00`. O texto não pode conter `0x00`.
- Os campos de tamanho fixo vêm primeiro; os textos vêm no fim, na ordem da tabela. Todo tipo termina com uma **Descrição** livre.
- Campos opcionais usam um valor especial para "não informado" (indicado na tabela).
- Os dados precisam acabar exatamente no último `0x00`. Se sobrar ou faltar byte, o frontend mostra "Dados fora do formato".

## Tipos de etapa

| Tipo | Etapa | Quem grava |
|---|---|---|
| 1 | Cultivo e colheita | Produtor, ao criar o lote (`createBatch`); qualquer um depois, via proposta |
| 2 | Secagem | Qualquer um (proposta, se não for o dono) |
| 3 | Armazenamento | Qualquer um (proposta, se não for o dono) |
| 4 | Seleção de grãos | Qualquer um (proposta, se não for o dono) |
| 5 | Torra | Qualquer um (proposta, se não for o dono) |
| 6 | Empacotamento | Qualquer um (proposta, se não for o dono) |
| 7 | Transporte | Qualquer um (proposta, se não for o dono); pode ocorrer várias vezes |
| 8 | Certificação | Qualquer um (proposta, se não for o dono) |
| 9–99 | reservado | — |
| 100 | Transferência de titularidade | Só o contrato, em `transferOwnership` |
| 101 | Divisão do lote | Só o contrato, no lote original, em `split` |
| 102 | Criado por divisão | Só o contrato, como primeira etapa do lote novo |

As etapas 1 a 8 podem vir em qualquer ordem e repetir. O contrato não controla mais o "estado" do café.

## Exemplo: Torra

Perfil escura, 215,5 °C, 720 s, 1000 g cru, 850 g torrado, 02/01/2026 13:30 UTC, equipamento "Probat", torrefador "Ana", descrição "Lote teste":

```
02                    perfil = 2 (Escura)
086B                  temperatura final = 2155 → 215,5 °C
02D0                  tempo total = 720 s
000003E8              peso cru = 1000 g
00000352              peso torrado = 850 g
6957C858              data e hora = 1767360600
50726F62617400        "Probat" + 0x00
416E6100              "Ana" + 0x00
4C6F746520746573746500  "Lote teste" + 0x00
```

Bytes enviados: `0x02086b02d0000003e8000003526957c85850726f62617400416e61004c6f746520746573746500`

## Layout de cada tipo

A coluna **Bytes** é a posição dentro de `data` (começando em 0). Textos não têm posição fixa: cada um vai até o seu `0x00`.

### 1 — Cultivo e colheita

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0 | Variedade | uint8 (lista) | 0 = Arábica, 1 = Conilon (robusta), 2 = Bourbon, 3 = Catuaí, 4 = Mundo Novo, 5 = Outra, 6–255 = reservado |
| 1 | Método de colheita | uint8 (lista) | 0 = Manual, 1 = Mecanizada, 2 = Semimecanizada, 3–255 = reservado |
| 2–3 | Altitude | uint16 | em m; 0xFFFF = não informado |
| 4–7 | Latitude | int32 | valor × 1000000; em °; 0x80000000 = não informado |
| 8–11 | Longitude | int32 | valor × 1000000; em °; 0x80000000 = não informado |
| 12–15 | Data da colheita | uint32 (data) | segundos Unix, meia-noite UTC |
| 16–19 | Quantidade colhida | uint32 | em kg |
| — | ID do produtor | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Propriedade / talhão | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Descrição | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |

Parte fixa: 20 bytes.

### 2 — Secagem

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0 | Método | uint8 (lista) | 0 = Terreiro, 1 = Secador mecânico, 2 = Estufa, 3 = Leito suspenso, 4–255 = reservado |
| 1–4 | Início | uint32 (data) | segundos Unix, meia-noite UTC |
| 5–8 | Fim | uint32 (data) | segundos Unix, meia-noite UTC |
| 9–10 | Umidade inicial do grão | uint16 | valor × 10; em % |
| 11–12 | Umidade final do grão | uint16 | valor × 10; em % |
| — | Local | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Responsável | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Condições climáticas | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Descrição | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |

Parte fixa: 13 bytes.

### 3 — Armazenamento

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0 | Tipo de local | uint8 (lista) | 0 = Armazém, 1 = Tulha, 2 = Silo, 3 = Cooperativa, 4–255 = reservado |
| 1 | Embalagem | uint8 (lista) | 0 = Sacas de juta, 1 = Big bags, 2 = GrainPro, 3 = Outra, 4–255 = reservado |
| 2–5 | Entrada | uint32 (data) | segundos Unix, meia-noite UTC |
| 6–9 | Saída | uint32 (data) | segundos Unix, meia-noite UTC; 0x00000000 = não informado |
| 10–11 | Temperatura | int16 | valor × 10; em °C; 0x8000 = não informado |
| 12–13 | Umidade relativa | uint16 | valor × 10; em %; 0xFFFF = não informado |
| 14–17 | Quantidade armazenada | uint32 | em kg |
| — | Endereço | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Inspeções e responsável | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Descrição | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |

Parte fixa: 18 bytes.

### 4 — Seleção de grãos

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0 | Método | uint8 (lista) | 0 = Manual, 1 = Óptica, 2 = Densidade, 3–255 = reservado |
| 1 | Peneira | uint8 |  |
| 2–3 | Defeitos | uint16 | valor × 10; em % |
| 4–5 | Nota SCA | uint16 | valor × 100; em pontos; 0xFFFF = não informado |
| 6–9 | Peso antes | uint32 | em kg |
| 10–13 | Peso depois | uint32 | em kg |
| 14–17 | Data | uint32 (data) | segundos Unix, meia-noite UTC |
| — | Responsável | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Descrição | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |

Parte fixa: 18 bytes.

### 5 — Torra

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0 | Perfil de torra | uint8 (lista) | 0 = Clara, 1 = Média, 2 = Escura, 3–255 = reservado |
| 1–2 | Temperatura final | int16 | valor × 10; em °C |
| 3–4 | Tempo total | uint16 | em s |
| 5–8 | Peso cru | uint32 | em g |
| 9–12 | Peso torrado | uint32 | em g |
| 13–16 | Data e hora | uint32 (data e hora) | segundos Unix |
| — | Equipamento | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Torrefador responsável | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Descrição | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |

Parte fixa: 17 bytes.

### 6 — Empacotamento

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0 | Tipo de embalagem | uint8 (lista) | 0 = Com válvula, 1 = Selada a vácuo, 2 = Comum, 3–255 = reservado |
| 1–4 | Data de empacotamento | uint32 (data) | segundos Unix, meia-noite UTC |
| 5–8 | Validade | uint32 (data) | segundos Unix, meia-noite UTC |
| 9–12 | Peso líquido por unidade | uint32 | em g |
| 13–16 | Quantidade de unidades | uint32 |  |
| — | Código de barras / QR code | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Descrição | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |

Parte fixa: 17 bytes.

### 7 — Transporte

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0 | Status da entrega | uint8 (lista) | 0 = Em trânsito, 1 = Entregue, 2 = Com problema, 3–255 = reservado |
| 1–4 | Saída | uint32 (data e hora) | segundos Unix |
| 5–8 | Chegada | uint32 (data e hora) | segundos Unix; 0x00000000 = não informado |
| 9–10 | Temperatura | int16 | valor × 10; em °C; 0x8000 = não informado |
| 11–12 | Umidade relativa | uint16 | valor × 10; em %; 0xFFFF = não informado |
| — | Origem | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Destino | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Transportadora | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Veículo | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Entregue por | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Recebido por | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Descrição | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |

Parte fixa: 13 bytes.

### 8 — Certificação

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0 | Tipo | uint8 (lista) | 0 = Orgânico, 1 = Fairtrade, 2 = Rainforest Alliance, 3 = Indicação geográfica, 4 = Outra, 5–255 = reservado |
| 1–4 | Validade | uint32 (data) | segundos Unix, meia-noite UTC |
| 5–36 | Hash do documento (keccak256) | bytes32 |  |
| — | Entidade certificadora | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Número do certificado | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |
| — | Descrição | texto | UTF-8 terminado em 0x00 (vazio = só 0x00) |

Parte fixa: 37 bytes.

### 100 — Transferência de titularidade

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0–19 | De | address |  |
| 20–39 | Para | address |  |

Parte fixa: 40 bytes.

### 101 — Divisão do lote

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0–19 | Novo lote | address |  |
| 20–23 | Sacas movidas | uint32 |  |

Parte fixa: 24 bytes.

### 102 — Criado por divisão

| Bytes | Campo | Tipo | Valores |
|---|---|---|---|
| 0–19 | Lote de origem | address |  |
| 20–23 | Sacas recebidas | uint32 |  |

Parte fixa: 24 bytes.

## Etapas gravadas pelo contrato

- **100** é escrita em `transferOwnership` com `abi.encodePacked(dono antigo, dono novo)`.
- **101** é escrita no lote original em `split` com `abi.encodePacked(endereço do lote novo, sacas movidas)`.
- **102** é a primeira etapa do lote novo, com `abi.encodePacked(endereço do lote original, sacas recebidas)`.

Nesses três casos o ator e o aprovador são o dono do lote naquele momento.
