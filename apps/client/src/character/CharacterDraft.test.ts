import { BALD_STYLE, CLOTHES_COLOURS, isStarterLook, variantOf } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { CharacterDraft } from './CharacterDraft'

describe('CharacterDraft.randomize', () => {
  it('reaches the last choice of every row and still makes a starter look', () => {
    const draft = new CharacterDraft()
    draft.randomize(undefined, () => 0.999)
    // the woman's last top is the dress, which leaves no trousers to roll
    for (const { id, index, choices } of draft.options())
      expect(index, id).toBe(id === 'parte-baixo' ? -1 : choices.length - 1)
    expect(isStarterLook(draft.look())).toBe(true)
  })

  it('picks the first choice of every row on a zero roll', () => {
    const draft = new CharacterDraft()
    draft.randomize(undefined, () => 0.999)
    draft.randomize(undefined, () => 0)
    for (const option of draft.options()) expect(option.index, option.id).toBe(0)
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

describe('starter wardrobe', () => {
  it('dresses every garment, boot and hat in any one colour, on both bodies', () => {
    const draft = new CharacterDraft()
    for (const body of [0, 1]) {
      draft.pick('corpo', body)
      for (const [top, item] of draft.option('blusa')!.choices.entries()) {
        const garments = item === 'vestido' ? 2 : 3
        draft.pick('blusa', top)
        for (const hat of draft.option('chapeu')!.choices.keys()) {
          draft.pick('chapeu', hat)
          for (const [index, colour] of CLOTHES_COLOURS.entries()) {
            for (const row of ['camisa', 'calca', 'botas', 'cor-chapeu'] as const) draft.pick(row, index)
            const look = draft.look()
            const clothes = look.wearing.filter((worn) => !worn.item.startsWith('cabelo'))
            expect(clothes).toHaveLength(garments + (hat === 0 ? 0 : 1))
            for (const worn of clothes) expect(worn.variant).toBe(variantOf(worn.item, colour))
            expect(isStarterLook(look)).toBe(true)
          }
        }
      }
    }
  })

  it('shows every hat in the marked colour from the start and keeps it from hat to hat', () => {
    const draft = new CharacterDraft()
    const colour = () => CLOTHES_COLOURS[draft.option('cor-chapeu')!.index]
    draft.pick('chapeu', draft.option('chapeu')!.choices.indexOf('bone'))
    expect(colour()).toBe('marrom')
    expect(draft.look().wearing).toContainEqual({ item: 'bone', variant: 'marrom' })
    expect(new CharacterDraft(draft.look()).option('cor-chapeu')).toEqual(draft.option('cor-chapeu'))
    draft.pick('cor-chapeu', CLOTHES_COLOURS.indexOf('rosa'))
    draft.pick('chapeu', draft.option('chapeu')!.choices.indexOf('boina'))
    expect(draft.look().wearing).toContainEqual({ item: 'boina', variant: 'rosa' })
  })

  it('wears any hat and glasses or none, and the dice leave them off half the time', () => {
    const draft = new CharacterDraft()
    expect(draft.look().wearing).toContainEqual({ item: 'chapeu' })
    for (const row of ['oculos', 'chapeu'] as const) {
      for (const [index, item] of draft.option(row)!.choices.entries()) {
        draft.pick(row, index)
        const look = draft.look()
        expect(look.wearing.some((worn) => worn.item === item)).toBe(index > 0)
        expect(draft.copy().look()).toEqual(look)
        expect(isStarterLook(look)).toBe(true)
        expect(new CharacterDraft(look).look()).toEqual(look)
      }
      draft.randomize([row], () => 0.49)
      expect(draft.option(row)!.index).toBe(0)
      expect(draft.copy().option(row)!.index).toBe(0)
      draft.randomize([row], () => 0.5)
      expect(draft.option(row)!.index).toBe(1)
    }
  })

  it('keeps the skirt and colour independent of the top, across reopening and changing bodies', () => {
    const draft = new CharacterDraft()
    draft.pick('corpo', 1)
    draft.pick('pele', 2)
    draft.pick('parte-baixo', draft.option('parte-baixo')!.choices.indexOf('saia'))
    draft.pick('calca', draft.option('calca')!.choices.indexOf('verde-escuro'))
    draft.pick('camisa', draft.option('camisa')!.choices.indexOf('lilas'))
    for (const [index, item] of [
      'camisa',
      'camisa-botoes',
      'camisa-xadrez',
      'camisa-listrada',
      'blusa-alca',
    ].entries()) {
      draft.pick('blusa', index)
      const look = draft.look()
      expect(look.wearing).toContainEqual({ item, variant: 'lilas' })
      expect(look.wearing).toContainEqual({ item: 'saia', variant: 'verde-escuro' })
      expect(isStarterLook(look)).toBe(true)
      expect(new CharacterDraft(look).look()).toEqual(look)
    }
    const before = draft.look()
    expect(isStarterLook({ ...before, body: 'homem' })).toBe(false)
    draft.pick('corpo', 0)
    expect(draft.option('parte-baixo')!.choices).not.toContain('saia')
    expect(draft.look().wearing).toContainEqual({ item: 'calca', variant: 'verde-escuro' })
    expect(isStarterLook(draft.look())).toBe(true)
    draft.pick('corpo', 1)
    expect(draft.look()).toEqual(before)
  })

  it('wears a dress without trousers, and picking trousers or a skirt goes back to a shirt', () => {
    const draft = new CharacterDraft()
    draft.pick('corpo', 1)
    draft.pick('blusa', draft.option('blusa')!.choices.indexOf('vestido'))
    draft.pick('camisa', CLOTHES_COLOURS.indexOf('lilas'))
    const dressed = draft.look()
    expect(dressed.wearing.map((worn) => worn.item)).toEqual(['cabelo-longo', 'vestido', 'botas', 'chapeu'])
    expect(new CharacterDraft(dressed).look()).toEqual(dressed)
    expect(isStarterLook({ ...dressed, wearing: [...dressed.wearing, { item: 'calca' }] })).toBe(false)
    draft.pick('parte-baixo', draft.option('parte-baixo')!.choices.indexOf('shorts'))
    expect(draft.look().wearing).toEqual(
      expect.arrayContaining([{ item: 'camisa', variant: 'lilas' }, expect.objectContaining({ item: 'shorts' })]),
    )
    expect(isStarterLook(draft.look())).toBe(true)
  })

  it('restores the facial hair style and colour even on a bald head', () => {
    const draft = new CharacterDraft()
    for (const [style, item] of ['barba', 'barba-longa', 'bigode', 'cavanhaque'].entries()) {
      draft.pick('barba', style + 1)
      for (const [index, colour] of draft.option('cabelo')!.choices.entries()) {
        draft.pick('cabelo', index)
        for (const hair of ['cabelo-militar', 'cabelo-maria-chiquinha', BALD_STYLE]) {
          draft.pick('corte', draft.option('corte')!.choices.indexOf(hair))
          const look = draft.look()
          const variant = colour === 'grisalho' ? 'cinza' : colour
          expect(look.wearing).toContainEqual(colour === 'base' ? { item } : { item, variant })
          expect(isStarterLook(look)).toBe(true)
          expect(new CharacterDraft(look).look()).toEqual(look)
        }
      }
    }
  })
})
