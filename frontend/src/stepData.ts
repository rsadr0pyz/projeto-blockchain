import { bytesToHex, bytesToNumber, concat, getAddress, hexToBytes, isHex, numberToHex, size, stringToHex, type Hex } from 'viem'

// Byte layout of each step type's data. docs/ABI.md describes the same thing for humans.
// Fields are written one after the other with no padding: numbers are big-endian,
// strings are UTF-8 ending in a 0x00 byte. Fixed-size fields come first, strings last.

export type FieldType = 'enum' | 'u8' | 'u16' | 'i16' | 'u32' | 'i32' | 'date' | 'datetime' | 'address' | 'bytes32' | 'string'

export type Field = {
  key: string
  label: string
  type: FieldType
  options?: string[] // enum: the stored byte is the option's index
  decimals?: number // stored value = typed value × 10^decimals
  unit?: string
  optional?: boolean // an empty value is stored as NONE[type]
  batchLink?: boolean // address of a batch: shown as a link
}

export type StepSchema = { name: string; fields: Field[] }

export const SIZES: Record<Exclude<FieldType, 'string'>, number> = {
  enum: 1, u8: 1, u16: 2, i16: 2, u32: 4, i32: 4, date: 4, datetime: 4, address: 20, bytes32: 32,
}

// Value stored when an optional field is left empty ("not measured").
export const NONE: Partial<Record<FieldType, number>> = { u16: 0xffff, i16: -0x8000, u32: 0, i32: -0x80000000, date: 0, datetime: 0 }

const description: Field = { key: 'description', label: 'Descrição', type: 'string' }
const temperature: Field = { key: 'temperature', label: 'Temperatura', type: 'i16', decimals: 1, unit: '°C', optional: true }
const humidity: Field = { key: 'humidity', label: 'Umidade relativa', type: 'u16', decimals: 1, unit: '%', optional: true }

export const HARVEST = 1
export const LAST_USER_STEP = 8

export const stepSchemas: Record<number, StepSchema> = {
  1: {
    name: 'Cultivo e colheita',
    fields: [
      { key: 'variety', label: 'Variedade', type: 'enum', options: ['Arábica', 'Conilon (robusta)', 'Bourbon', 'Catuaí', 'Mundo Novo', 'Outra'] },
      { key: 'method', label: 'Método de colheita', type: 'enum', options: ['Manual', 'Mecanizada', 'Semimecanizada'] },
      { key: 'altitude', label: 'Altitude', type: 'u16', unit: 'm', optional: true },
      { key: 'latitude', label: 'Latitude', type: 'i32', decimals: 6, unit: '°', optional: true },
      { key: 'longitude', label: 'Longitude', type: 'i32', decimals: 6, unit: '°', optional: true },
      { key: 'harvestDate', label: 'Data da colheita', type: 'date' },
      { key: 'quantity', label: 'Quantidade colhida', type: 'u32', unit: 'kg' },
      { key: 'producerId', label: 'ID do produtor', type: 'string' },
      { key: 'farm', label: 'Propriedade / talhão', type: 'string' },
      description,
    ],
  },
  2: {
    name: 'Secagem',
    fields: [
      { key: 'method', label: 'Método', type: 'enum', options: ['Terreiro', 'Secador mecânico', 'Estufa', 'Leito suspenso'] },
      { key: 'start', label: 'Início', type: 'date' },
      { key: 'end', label: 'Fim', type: 'date' },
      { key: 'initialMoisture', label: 'Umidade inicial do grão', type: 'u16', decimals: 1, unit: '%' },
      { key: 'finalMoisture', label: 'Umidade final do grão', type: 'u16', decimals: 1, unit: '%' },
      { key: 'place', label: 'Local', type: 'string' },
      { key: 'responsible', label: 'Responsável', type: 'string' },
      { key: 'weather', label: 'Condições climáticas', type: 'string' },
      description,
    ],
  },
  3: {
    name: 'Armazenamento',
    fields: [
      { key: 'place', label: 'Tipo de local', type: 'enum', options: ['Armazém', 'Tulha', 'Silo', 'Cooperativa'] },
      { key: 'packaging', label: 'Embalagem', type: 'enum', options: ['Sacas de juta', 'Big bags', 'GrainPro', 'Outra'] },
      { key: 'entry', label: 'Entrada', type: 'date' },
      { key: 'exit', label: 'Saída', type: 'date', optional: true },
      temperature,
      humidity,
      { key: 'quantity', label: 'Quantidade armazenada', type: 'u32', unit: 'kg' },
      { key: 'address', label: 'Endereço', type: 'string' },
      { key: 'inspections', label: 'Inspeções e responsável', type: 'string' },
      description,
    ],
  },
  4: {
    name: 'Seleção de grãos',
    fields: [
      { key: 'method', label: 'Método', type: 'enum', options: ['Manual', 'Óptica', 'Densidade'] },
      { key: 'sieve', label: 'Peneira', type: 'u8' },
      { key: 'defects', label: 'Defeitos', type: 'u16', decimals: 1, unit: '%' },
      { key: 'score', label: 'Nota SCA', type: 'u16', decimals: 2, unit: 'pontos', optional: true },
      { key: 'weightBefore', label: 'Peso antes', type: 'u32', unit: 'kg' },
      { key: 'weightAfter', label: 'Peso depois', type: 'u32', unit: 'kg' },
      { key: 'date', label: 'Data', type: 'date' },
      { key: 'responsible', label: 'Responsável', type: 'string' },
      description,
    ],
  },
  5: {
    name: 'Torra',
    fields: [
      { key: 'profile', label: 'Perfil de torra', type: 'enum', options: ['Clara', 'Média', 'Escura'] },
      { key: 'finalTemperature', label: 'Temperatura final', type: 'i16', decimals: 1, unit: '°C' },
      { key: 'duration', label: 'Tempo total', type: 'u16', unit: 's' },
      { key: 'greenWeight', label: 'Peso cru', type: 'u32', unit: 'g' },
      { key: 'roastedWeight', label: 'Peso torrado', type: 'u32', unit: 'g' },
      { key: 'roastedAt', label: 'Data e hora', type: 'datetime' },
      { key: 'equipment', label: 'Equipamento', type: 'string' },
      { key: 'roaster', label: 'Torrefador responsável', type: 'string' },
      description,
    ],
  },
  6: {
    name: 'Empacotamento',
    fields: [
      { key: 'packageType', label: 'Tipo de embalagem', type: 'enum', options: ['Com válvula', 'Selada a vácuo', 'Comum'] },
      { key: 'packedAt', label: 'Data de empacotamento', type: 'date' },
      { key: 'expiresAt', label: 'Validade', type: 'date' },
      { key: 'netWeight', label: 'Peso líquido por unidade', type: 'u32', unit: 'g' },
      { key: 'units', label: 'Quantidade de unidades', type: 'u32' },
      { key: 'code', label: 'Código de barras / QR code', type: 'string' },
      description,
    ],
  },
  7: {
    name: 'Transporte',
    fields: [
      { key: 'status', label: 'Status da entrega', type: 'enum', options: ['Em trânsito', 'Entregue', 'Com problema'] },
      { key: 'departure', label: 'Saída', type: 'datetime' },
      { key: 'arrival', label: 'Chegada', type: 'datetime', optional: true },
      temperature,
      humidity,
      { key: 'origin', label: 'Origem', type: 'string' },
      { key: 'destination', label: 'Destino', type: 'string' },
      { key: 'carrier', label: 'Transportadora', type: 'string' },
      { key: 'vehicle', label: 'Veículo', type: 'string' },
      { key: 'deliveredBy', label: 'Entregue por', type: 'string' },
      { key: 'receivedBy', label: 'Recebido por', type: 'string' },
      description,
    ],
  },
  8: {
    name: 'Certificação',
    fields: [
      { key: 'certificate', label: 'Tipo', type: 'enum', options: ['Orgânico', 'Fairtrade', 'Rainforest Alliance', 'Indicação geográfica', 'Outra'] },
      { key: 'validUntil', label: 'Validade', type: 'date' },
      { key: 'documentHash', label: 'Hash do documento (keccak256)', type: 'bytes32' },
      { key: 'entity', label: 'Entidade certificadora', type: 'string' },
      { key: 'number', label: 'Número do certificado', type: 'string' },
      description,
    ],
  },

  // Written by the contracts, never by users.
  100: {
    name: 'Transferência de titularidade',
    fields: [
      { key: 'from', label: 'De', type: 'address' },
      { key: 'to', label: 'Para', type: 'address' },
    ],
  },
  101: {
    name: 'Divisão do lote',
    fields: [
      { key: 'child', label: 'Novo lote', type: 'address', batchLink: true },
      { key: 'sacks', label: 'Sacas movidas', type: 'u32' },
    ],
  },
  102: {
    name: 'Criado por divisão',
    fields: [
      { key: 'parent', label: 'Lote de origem', type: 'address', batchLink: true },
      { key: 'sacks', label: 'Sacas recebidas', type: 'u32' },
    ],
  },
}

export function stepName(stepType: number) {
  return stepSchemas[stepType]?.name ?? `Tipo ${stepType}`
}

// ─── Encoding (form values → bytes) ─────────────────────────────────────

// Turns the form values (all strings) into the step's bytes. Throws a readable error on bad input.
export function encodeStepData(stepType: number, values: Record<string, string>): Hex {
  const fields = stepSchemas[stepType].fields
  return concat(fields.map((field) => encodeField(field, (values[field.key] ?? '').trim())))
}

function encodeField(field: Field, text: string): Hex {
  if (field.type === 'string') return concat([stringToHex(text.split('\0').join('')), '0x00'])
  if (field.type === 'address' || field.type === 'bytes32') {
    if (!isHex(text) || size(text) !== SIZES[field.type]) throw new Error(`Valor inválido em "${field.label}".`)
    return text
  }
  const value = toNumber(field, text)
  try {
    return numberToHex(value, { size: SIZES[field.type], signed: field.type.startsWith('i') })
  } catch {
    throw new Error(`Valor fora do limite em "${field.label}".`)
  }
}

function toNumber(field: Field, text: string): number {
  if (text === '') {
    if (field.optional) return NONE[field.type]!
    throw new Error(`Preencha "${field.label}".`)
  }
  // Dates (YYYY-MM-DD) are stored as midnight UTC; date-times as the local time typed.
  const value = field.type === 'date' ? Date.parse(`${text}T00:00Z`) / 1000
    : field.type === 'datetime' ? Date.parse(text) / 1000
    : Math.round(Number(text) * 10 ** (field.decimals ?? 0))
  if (!Number.isFinite(value)) throw new Error(`Valor inválido em "${field.label}".`)
  return value
}

// ─── Decoding (bytes → readable text) ───────────────────────────────────

export type DecodedField = { field: Field; text: string }

// Reads the step's bytes back into labeled text. Returns undefined if they don't match the layout.
export function decodeStepData(stepType: number, data: Hex): DecodedField[] | undefined {
  const schema = stepSchemas[stepType]
  if (!schema) return undefined
  const bytes = hexToBytes(data)
  const result: DecodedField[] = []
  let position = 0

  for (const field of schema.fields) {
    let text: string
    if (field.type === 'string') {
      const end = bytes.indexOf(0, position)
      if (end === -1) return undefined
      text = new TextDecoder().decode(bytes.slice(position, end))
      position = end + 1
    } else {
      const chunk = bytes.slice(position, position + SIZES[field.type])
      if (chunk.length !== SIZES[field.type]) return undefined
      text = formatField(field, chunk)
      position += chunk.length
    }
    if (text !== '') result.push({ field, text })
  }
  return position === bytes.length ? result : undefined
}

function formatField(field: Field, chunk: Uint8Array): string {
  if (field.type === 'address') return getAddress(bytesToHex(chunk))
  if (field.type === 'bytes32') return bytesToHex(chunk)

  const value = bytesToNumber(chunk, { signed: field.type.startsWith('i') })
  if (field.optional && value === NONE[field.type]) return ''
  if (field.type === 'enum') return field.options?.[value] ?? `Código ${value}`
  if (field.type === 'date') return new Date(value * 1000).toLocaleDateString(undefined, { timeZone: 'UTC' })
  if (field.type === 'datetime') return new Date(value * 1000).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })

  const number = (value / 10 ** (field.decimals ?? 0)).toLocaleString(undefined, { maximumFractionDigits: 6 })
  return field.unit ? `${number} ${field.unit}` : number
}
