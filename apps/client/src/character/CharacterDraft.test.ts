import { BALD_STYLE, isStarterLook } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { CharacterDraft } from './CharacterDraft'

describe('CharacterDraft.randomize', () => {
  it('reaches the last choice of every row and still makes a starter look', () => {
    const draft = new CharacterDraft()
    draft.randomize(undefined, () => 0.999)
    for (const option of draft.options()) expect(option.index).toBe(option.choices.length - 1)
    expect(isStarterLook(draft.look())).toBe(true)
  })

  it('picks the first choice of every row on a zero roll', () => {
    const draft = new CharacterDraft()
    draft.randomize(undefined, () => 0.999)
    draft.randomize(undefined, () => 0)
    for (const option of draft.options()) expect(option.index).toBe(0)
  })
})

describe('CharacterDraft rows', () => {
  it('colours the beard as the hair and offers it only to a body that has it', () => {
    const draft = new CharacterDraft()
    draft.pick('cabelo', 2)
    draft.pick('barba', 1)
    expect(draft.look().wearing).toContainEqual({ item: 'barba', variant: 'ruivo' })
    expect(isStarterLook(draft.look())).toBe(true)
    draft.pick('corpo', 1)
    expect(draft.option('barba')).toBeUndefined()
    expect(draft.look().wearing.some((w) => w.item === 'barba')).toBe(false)
  })

  it('keeps a picked hair style when the body changes', () => {
    const draft = new CharacterDraft()
    const corte = draft.option('corte')!
    draft.pick('corte', corte.choices.indexOf('cabelo-coque'))
    draft.pick('corpo', 1)
    expect(draft.look().wearing.map((w) => w.item)).toContain('cabelo-coque')
  })

  it('goes bald and keeps the hair colour for the beard, also when the look comes back', () => {
    const draft = new CharacterDraft()
    draft.pick('cabelo', 2)
    draft.pick('barba', 1)
    draft.pick('corte', draft.option('corte')!.choices.indexOf(BALD_STYLE))
    const look = draft.look()
    expect(look.wearing.some((w) => w.item.startsWith('cabelo'))).toBe(false)
    expect(look.wearing).toContainEqual({ item: 'barba', variant: 'ruivo' })
    expect(isStarterLook(look)).toBe(true)
    expect(new CharacterDraft(look).look()).toEqual(look)
    expect(new CharacterDraft(look).option('corte')!.choices[new CharacterDraft(look).option('corte')!.index]).toBe(
      BALD_STYLE,
    )
  })

  it('rolls only the rows it is given', () => {
    const draft = new CharacterDraft()
    draft.randomize(['camisa'], () => 0.999)
    expect(draft.option('camisa')!.index).toBe(draft.option('camisa')!.choices.length - 1)
    expect(draft.option('corpo')!.index).toBe(0)
  })
})
