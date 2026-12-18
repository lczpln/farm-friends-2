import { describe, expect, it } from 'vitest'
import { GATE_TAG } from '../constants/trail'
import { shortName } from './gateTagName'

describe('gate tag names', () => {
  it('keeps a name that fits and cuts a long one at a word', () => {
    expect(shortName('Sítio da Iara')).toBe('Sítio da Iara')
    const cut = shortName('Fazenda Boa Esperança do Norte')
    expect(cut).toBe('Fazenda Boa')
    expect(cut.length).toBeLessThanOrEqual(GATE_TAG.maxChars)
  })

  it('cuts a single long word at the limit', () => {
    expect(shortName('Abcdefghijklmnopqrstuvwx')).toHaveLength(GATE_TAG.maxChars)
  })
})
