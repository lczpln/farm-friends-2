import { describe, expect, it } from 'vitest'
import { DEFAULT_LOOK, type CharacterLook } from '../constants/character'
import { characterKey, cycleTag, layerKeys, wornWithin, type CharacterLayersInfo } from './characterLook'

const INFO: CharacterLayersInfo = {
  frameArt: [29, 34],
  pivot: [14, 28],
  layers: [
    { item: 'botas', layer: 1 },
    { item: 'calca', layer: 2 },
    { item: 'camisa', layer: 3 },
    { item: 'cabelo-curto', layer: 4 },
    { item: 'chapeu', layer: 5 },
  ],
}

describe('character look', () => {
  it("names sheets as atelier's paperdoll export does", () => {
    const look: CharacterLook = { body: 'mulher', tone: 'escura', wearing: [] }
    expect(characterKey(look, 'camisa', 'azul')).toBe('personagem_mulher_escura__camisa_azul')
    expect(characterKey({ ...look, tone: undefined }, 'corpo')).toBe('personagem_mulher__corpo')
  })

  it('draws the body first, then the clothes by their atelier layer, whatever order they are listed in', () => {
    const look: CharacterLook = { body: 'homem', wearing: [{ item: 'chapeu' }, { item: 'botas', variant: 'claras' }] }
    expect(layerKeys(look, INFO)).toEqual([
      'personagem_homem__corpo',
      'personagem_homem__botas_claras',
      'personagem_homem__chapeu',
    ])
  })

  it('refuses an item the wardrobe does not have', () => {
    expect(() => layerKeys({ body: 'homem', wearing: [{ item: 'capa' }] }, INFO)).toThrow(/capa/)
  })

  it("leaves off, for a portrait, what another drawing's wardrobe lacks (an NPC's apron, #194)", () => {
    const look: CharacterLook = { body: 'homem', wearing: [{ item: 'capa' }, { item: 'chapeu' }] }
    expect(layerKeys(wornWithin(look, INFO), INFO)).toEqual(['personagem_homem__corpo', 'personagem_homem__chapeu'])
  })

  it('dresses the default farmer from the wardrobe', () => {
    expect(layerKeys(DEFAULT_LOOK, INFO)).toHaveLength(DEFAULT_LOOK.wearing.length + 1)
    expect(cycleTag('walk', 'up-left')).toBe('walk-up-left')
  })
})
