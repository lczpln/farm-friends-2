import { describe, expect, it } from 'vitest'
import { CharacterDraft } from './CharacterDraft'
import { lookOnly, lookWithout, pickItems } from './pickItems'

describe('pickItems', () => {
  it('shows the character of now in every cut, the hat off, and marks the one worn', () => {
    const draft = new CharacterDraft()
    draft.pick('cabelo', 2)
    draft.pick('chapeu', 1)
    draft.pick('corte', 3)
    const items = pickItems(draft, 'corte', (choice) => choice, ['chapeu'])
    expect(items.map((item) => item.chosen).indexOf(true)).toBe(3)
    expect(items).toHaveLength(draft.option('corte')!.choices.length)
    for (const { look, label } of items) {
      expect(look.wearing.some((worn) => worn.item === 'chapeu')).toBe(false)
      if (label.startsWith('cabelo')) expect(look.wearing).toContainEqual({ item: label, variant: 'ruivo' })
    }
    expect(draft.option('corte')!.index).toBe(3)
  })

  it('offers the one item of a place that has no choice yet', () => {
    const draft = new CharacterDraft()
    expect(pickItems(draft, 'parte-baixo', () => 'Calça')).toEqual([
      { label: 'Calça', look: draft.look(), chosen: true },
    ])
  })

  it('shows each body with its own first cut until one is picked', () => {
    const [, woman] = pickItems(new CharacterDraft(), 'corpo', (body) => body)
    expect(woman!.look.wearing.map((worn) => worn.item)).toContain('cabelo-longo')
  })

  it('takes only the named places off', () => {
    const look = new CharacterDraft().look()
    expect(lookWithout(look, ['cabelo']).wearing.map((worn) => worn.item)).toEqual(
      look.wearing.map((worn) => worn.item).filter((item) => !item.startsWith('cabelo')),
    )
    expect(lookOnly(look, 'calca').wearing.map((worn) => worn.item)).toEqual(['calca'])
  })
})
