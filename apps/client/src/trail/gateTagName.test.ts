import { describe, expect, it } from 'vitest'
import { GATE_TAG } from '../constants/trail'
import { shortFarmName, shortName } from './gateTagName'

describe('gate tag names', () => {
  it('keeps accents and digits even at the exact limit', () => {
    const name = 'Sítio da Iara 42'
    expect(name).toHaveLength(GATE_TAG.maxChars)
    expect(shortName(name)).toBe(name)
  })

  it('keeps whole words and counts the dots toward the limit', () => {
    expect(shortName('Fazenda Boa Esperança do Norte')).toBe('Fazenda Boa...')
    expect(shortName('Sítio da Iara Azul')).toBe('Sítio da Iara...')
  })

  it('cuts a single long word before the dots', () => {
    expect(shortName('Abcdefghijklmnopqrstuvwx')).toBe('Abcdefghijklm...')
  })

  it('drops "Fazenda" from a farm name only when it is too long and stands on its own without it', () => {
    expect(shortFarmName('Fazenda Boa Esperança')).toBe('Boa Esperança')
    expect(shortFarmName('Fazenda Ana')).toBe('Fazenda Ana')
    expect(shortFarmName('Fazenda da Esperança Velha')).toBe('Fazenda da...')
  })
})
