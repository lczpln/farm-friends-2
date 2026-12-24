import { describe, expect, it } from 'vitest'
import { BIOMES, rollBiome } from './biomes'
import {
  MAX_WEAR_ITEMS,
  STARTER_WEAR,
  defaultStarterLook,
  isCharacterLook,
  isStarterLook,
  type CharacterLook,
} from './characterLook'
import { FARM_NAME_MAX_LENGTH, validateFarmName } from './farmName'

describe('rollBiome', () => {
  it('maps the unit interval evenly onto the four biomes', () => {
    expect(BIOMES.map((_, i) => rollBiome((i + 0.5) / BIOMES.length))).toEqual([...BIOMES])
  })

  it('stays in range at the edges and beyond', () => {
    expect(rollBiome(0)).toBe('rio')
    expect(rollBiome(0.999999)).toBe('campo')
    expect(rollBiome(1)).toBe('campo')
    expect(rollBiome(-3)).toBe('rio')
    expect(rollBiome(Number.NaN)).toBe('rio')
  })
})

describe('validateFarmName', () => {
  it('accepts Portuguese names and tidies spaces', () => {
    expect(validateFarmName('  Sítio   do Zé ')).toEqual({ ok: true, name: 'Sítio do Zé' })
    expect(validateFarmName("Recanto D'Água-2")).toEqual({ ok: true, name: "Recanto D'Água-2" })
  })

  it('counts characters, not bytes, against the limits', () => {
    expect(validateFarmName('Ã')).toEqual({ ok: false, problem: 'curto' })
    expect(validateFarmName('ç'.repeat(FARM_NAME_MAX_LENGTH)).ok).toBe(true)
    expect(validateFarmName('a'.repeat(FARM_NAME_MAX_LENGTH + 1))).toEqual({ ok: false, problem: 'longo' })
  })

  it('refuses symbols, markup and emoji', () => {
    expect(validateFarmName('<b>Sítio</b>')).toEqual({ ok: false, problem: 'caracteres' })
    expect(validateFarmName('Sítio 🌽')).toEqual({ ok: false, problem: 'caracteres' })
  })
})

describe('character looks', () => {
  it('starts each body with every required starter slot', () => {
    const look = defaultStarterLook('mulher')
    const required = STARTER_WEAR.filter((slot) => !slot.optional).length
    expect(look.wearing).toHaveLength(required)
    expect(look.wearing.map((w) => w.item)).toContain('cabelo-longo')
    expect(isStarterLook(look)).toBe(true)
  })

  it('accepts a starter look with variants, a tone and the optional hat', () => {
    const look: CharacterLook = {
      body: 'homem',
      tone: 'escura',
      wearing: [
        { item: 'chapeu' },
        { item: 'cabelo-curto', variant: 'grisalho' },
        { item: 'camisa', variant: 'verde' },
        { item: 'calca', variant: 'caqui' },
        { item: 'botas', variant: 'claras' },
      ],
    }
    expect(isStarterLook(look)).toBe(true)
  })

  it('accepts the lightest and darkest skin and a whole outfit of one colour', () => {
    const wearing = ['cabelo-curto', 'camisa', 'calca', 'botas', 'bone'].map((item) =>
      item === 'cabelo-curto' ? { item } : { item, variant: 'laranja' },
    )
    for (const tone of ['clara', 'retinta'] as const) expect(isStarterLook({ body: 'homem', tone, wearing })).toBe(true)
  })

  it('refuses a missing slot, an unknown variant or an extra item', () => {
    const base = defaultStarterLook('homem')
    expect(isStarterLook({ ...base, wearing: base.wearing.filter((w) => w.item !== 'camisa') })).toBe(false)
    expect(
      isStarterLook({ ...base, wearing: [...base.wearing.slice(1), { item: 'cabelo-curto', variant: 'azul' }] }),
    ).toBe(false)
    expect(isStarterLook({ ...base, wearing: [...base.wearing, { item: 'coroa' }] })).toBe(false)
    expect(isStarterLook({ ...base, wearing: [...base.wearing, { item: 'botas' }] })).toBe(false)
  })

  it('offers every hair style to both bodies', () => {
    const base = defaultStarterLook('homem')
    const withHair = (item: string) => ({ ...base, wearing: [{ item, variant: 'ruivo' }, ...base.wearing.slice(1)] })
    expect(isStarterLook(withHair('cabelo-coque'))).toBe(true)
    expect(isStarterLook(withHair('cabelo-raspado'))).toBe(true)
  })

  it('takes the beard in the hair’s colour, and only on a body that offers it', () => {
    const man = defaultStarterLook('homem')
    const hair = { item: 'cabelo-curto', variant: 'grisalho' }
    const withBeard = (variant?: string) => ({
      ...man,
      wearing: [hair, ...man.wearing.slice(1), variant ? { item: 'barba', variant } : { item: 'barba' }],
    })
    expect(isStarterLook(withBeard('cinza'))).toBe(true)
    expect(isStarterLook(withBeard('ruivo'))).toBe(false)
    expect(isStarterLook(withBeard())).toBe(false)
    const woman = defaultStarterLook('mulher')
    expect(isStarterLook({ ...woman, wearing: [...woman.wearing, { item: 'barba' }] })).toBe(false)
  })

  it('lets a new look go bald, the beard then in any offered colour', () => {
    const man = defaultStarterLook('homem')
    const bald = { ...man, wearing: man.wearing.slice(1) }
    expect(isStarterLook(bald)).toBe(true)
    expect(isStarterLook({ ...bald, wearing: [...bald.wearing, { item: 'barba', variant: 'ruivo' }] })).toBe(true)
    expect(isStarterLook({ ...bald, wearing: [...bald.wearing, { item: 'barba', variant: 'roxo' }] })).toBe(false)
  })

  it('checks the stored shape without knowing the catalogue', () => {
    expect(isCharacterLook({ body: 'homem', wearing: [{ item: 'coroa', variant: 'ouro' }] })).toBe(true)
    expect(isCharacterLook({ body: 'robô', wearing: [] })).toBe(false)
    expect(isCharacterLook({ body: 'homem', tone: 'verde', wearing: [] })).toBe(false)
    expect(isCharacterLook({ body: 'homem', wearing: [{ item: '' }] })).toBe(false)
    const tooMany = Array.from({ length: MAX_WEAR_ITEMS + 1 }, () => ({ item: 'x' }))
    expect(isCharacterLook({ body: 'homem', wearing: tooMany })).toBe(false)
  })
})
