import { isStarterLook } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { CharacterDraft } from './CharacterDraft'

describe('CharacterDraft.randomize', () => {
  it('reaches the last choice of every row and still makes a starter look', () => {
    const draft = new CharacterDraft()
    draft.randomize(() => 0.999)
    for (const option of draft.options()) expect(option.index).toBe(option.choices.length - 1)
    expect(isStarterLook(draft.look())).toBe(true)
  })

  it('picks the first choice of every row on a zero roll', () => {
    const draft = new CharacterDraft()
    draft.randomize(() => 0.999)
    draft.randomize(() => 0)
    for (const option of draft.options()) expect(option.index).toBe(0)
  })
})
