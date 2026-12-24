import { CHARACTER_BODIES } from '@ff2/shared'
import { expect, it } from 'vitest'
import { CharacterDraft } from '../character/CharacterDraft'
import { OPTION_VALUE } from './entry'

it('gives every selectable colour a distinct swatch and keeps hats and facial hair as text', () => {
  const draft = new CharacterDraft()
  for (const [index] of CHARACTER_BODIES.entries()) {
    draft.pick('corpo', index)
    for (const row of ['pele', 'cabelo', 'camisa', 'calca', 'botas', 'cor-chapeu'] as const) {
      const samples = draft.option(row)!.choices.map((id) => OPTION_VALUE[row][id])
      for (const value of samples) expect(value, row).toBeTypeOf('number')
      expect(new Set(samples).size).toBe(samples.length)
    }
  }
  expect(OPTION_VALUE.chapeu.chapeu).toBe('Palha')
  expect(OPTION_VALUE.barba.bigode).toBe('Bigode')
})
