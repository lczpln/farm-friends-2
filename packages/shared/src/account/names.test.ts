import { describe, expect, it } from 'vitest'
import { CHARACTER_NAME_MAX_LENGTH, validateCharacterName } from './characterName'
import { nameKey } from './names'

describe('nameKey', () => {
  it('ignores case, accents and extra spaces', () => {
    expect(nameKey('  Sítio   do Zé ')).toBe(nameKey('SITIO DO ZE'))
    expect(nameKey('Conceição')).toBe('conceicao')
  })

  it('keeps names that differ in letters apart', () => {
    expect(nameKey('Zeca')).not.toBe(nameKey('Zeka'))
    expect(nameKey("D'Água")).not.toBe(nameKey('Dagua'))
  })
})

describe('validateCharacterName', () => {
  it('accepts a tidy name and refuses too long or odd ones', () => {
    expect(validateCharacterName(' Maria  José ')).toEqual({ ok: true, name: 'Maria José' })
    expect(validateCharacterName('a'.repeat(CHARACTER_NAME_MAX_LENGTH + 1))).toEqual({ ok: false, problem: 'longo' })
    expect(validateCharacterName('Zé!')).toEqual({ ok: false, problem: 'caracteres' })
  })
})
