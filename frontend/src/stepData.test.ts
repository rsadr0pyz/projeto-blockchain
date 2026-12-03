// Run with: npm test (uses Node's built-in test runner).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { decodeStepData, encodeStepData, LAST_USER_STEP, stepSchemas } from './stepData.ts'

const textOf = (decoded: ReturnType<typeof decodeStepData>) =>
  Object.fromEntries((decoded ?? []).map(({ field, text }) => [field.key, text]))

test('roast data is packed byte by byte as documented', () => {
  const data = encodeStepData(5, {
    profile: '2', finalTemperature: '215.5', duration: '720', greenWeight: '1000', roastedWeight: '850',
    roastedAt: '2026-01-02T10:30', equipment: 'Probat', roaster: 'Ana', description: 'Lote teste',
  })
  // profile(1) temp(2) duration(2) green(4) roasted(4) date(4), then 3 strings ending in 0x00
  const date = (Date.parse('2026-01-02T10:30') / 1000).toString(16).padStart(8, '0')
  const strings = Buffer.from('Probat\0Ana\0Lote teste\0').toString('hex')
  assert.equal(data, '0x02' + '086b' + '02d0' + '000003e8' + '00000352' + date + strings)

  const text = textOf(decodeStepData(5, data))
  assert.equal(text.profile, 'Escura')
  assert.equal(text.roaster, 'Ana')
  assert.equal(text.description, 'Lote teste')
})

test('every user step type round-trips with optional fields left empty', () => {
  for (let type = 1; type <= LAST_USER_STEP; type++) {
    const values: Record<string, string> = {}
    for (const field of stepSchemas[type].fields) {
      if (field.optional) continue
      values[field.key] = field.type === 'string' ? 'texto ç'
        : field.type === 'date' ? '2026-03-04'
        : field.type === 'datetime' ? '2026-03-04T05:06'
        : field.type === 'bytes32' ? '0x' + 'ab'.repeat(32)
        : field.type === 'i16' ? '-12.5'
        : '1'
    }
    const decoded = decodeStepData(type, encodeStepData(type, values))
    assert.ok(decoded, `type ${type} decodes`)
    const shown = decoded.map(({ field }) => field.key)
    const optional = stepSchemas[type].fields.filter((f) => f.optional).map((f) => f.key)
    assert.ok(optional.every((key) => !shown.includes(key)), `type ${type} hides empty optional fields`)
  }
})

test('negative numbers, decimals and dates come back as typed', () => {
  const data = encodeStepData(1, {
    variety: '0', method: '1', altitude: '1100', latitude: '-21.123456', longitude: '-45.5',
    harvestDate: '2026-05-20', quantity: '600', producerId: 'P1', farm: 'Talhão 3', description: '',
  })
  const text = textOf(decodeStepData(1, data))
  assert.match(text.latitude, /^-21[.,]123456 °$/)
  assert.equal(text.harvestDate, new Date('2026-05-20T00:00Z').toLocaleDateString(undefined, { timeZone: 'UTC' }))
  assert.equal(text.farm, 'Talhão 3')
  assert.equal(text.description, undefined)
})

test('system steps written by the contract are decoded', () => {
  const from = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'
  const to = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'
  assert.deepEqual(textOf(decodeStepData(100, `0x${from.slice(2)}${to.slice(2)}`)), { from, to })
  assert.deepEqual(textOf(decodeStepData(101, `0x${to.slice(2)}00000004`)), { child: to, sacks: '4' })
})

test('bad input is reported, bad bytes are not decoded', () => {
  assert.throws(() => encodeStepData(5, { profile: '' }), /Preencha "Perfil de torra"/)
  assert.throws(() => encodeStepData(4, { method: '0', sieve: '300' }), /fora do limite em "Peneira"/)
  assert.equal(decodeStepData(5, '0x0102'), undefined) // too short
  assert.equal(decodeStepData(100, `0x${'11'.repeat(41)}`), undefined) // extra byte
  assert.equal(decodeStepData(42, '0x'), undefined) // unknown type
})
