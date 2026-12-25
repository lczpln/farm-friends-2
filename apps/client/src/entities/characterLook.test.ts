import { readFileSync } from 'node:fs'
import { STARTER_WEAR } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { DEFAULT_LOOK, type CharacterLook } from '../constants/character'
import { characterKey, cycleTag, layerKeys, layersInfoKey, type CharacterLayersInfo } from './characterLook'

const INFO: CharacterLayersInfo = {
  frameArt: [29, 34],
  pivot: [14, 28],
  layers: [
    { item: 'botas', layer: 1 },
    { item: 'calca', layer: 2 },
    { item: 'camisa', layer: 3 },
    { item: 'cabelo-curto', layer: 4 },
    { item: 'cabelo-curto-chapeu', layer: 4 },
    { item: 'chapeu', layer: 5, slot: 'hat' },
  ],
}

/** The colours an item of art/wear is drawn in. */
const coloursOf = (item: string): string[] =>
  Object.keys(JSON.parse(readFileSync(new URL(`../../../../art/wear/${item}.json`, import.meta.url), 'utf8')).variants)

/** The haircut that no hat needs to press down: a shaved head. */
const LOW_CUT = 'cabelo-raspado'

describe('character look', () => {
  it("names a sheet by its body, skin, item and colour, and a body's layer order whatever the skin", () => {
    const look: CharacterLook = { body: 'mulher', tone: 'escura', wearing: [] }
    expect(characterKey(look, 'camisa', 'azul')).toBe('personagem_mulher_escura__camisa_azul')
    expect(characterKey({ ...look, tone: undefined }, 'corpo')).toBe('personagem_mulher__corpo')
    expect(layersInfoKey(look)).toBe('personagem_mulher__camadas')
  })

  it('draws the body first, then the clothes by their atelier layer, whatever order they are listed in', () => {
    const look: CharacterLook = { body: 'homem', wearing: [{ item: 'chapeu' }, { item: 'botas', variant: 'claras' }] }
    expect(layerKeys(look, INFO)).toEqual([
      'personagem_homem__corpo',
      'personagem_homem__botas_claras',
      'personagem_homem__chapeu',
    ])
  })

  it('presses the hair flat only while a hat is on, in its own colour', () => {
    const hair = { item: 'cabelo-curto', variant: 'ruivo' }
    const bare = layerKeys({ body: 'homem', wearing: [hair] }, INFO)
    expect(bare).toEqual(['personagem_homem__corpo', 'personagem_homem__cabelo-curto_ruivo'])
    const hatted = layerKeys({ body: 'homem', wearing: [{ item: 'chapeu' }, hair] }, INFO)
    expect(hatted).toContain('personagem_homem__cabelo-curto-chapeu_ruivo')
    expect(hatted).not.toContain('personagem_homem__cabelo-curto_ruivo')
  })

  it('has every haircut on offer drawn under a hat too, in the same colours', () => {
    const cuts = STARTER_WEAR.find(({ slot }) => slot === 'cabelo')!.itemsByBody.homem
    for (const cut of cuts.filter((cut) => cut !== LOW_CUT))
      expect(coloursOf(`${cut}-chapeu`), cut).toEqual(coloursOf(cut))
  })

  it('refuses an item the wardrobe does not have', () => {
    expect(() => layerKeys({ body: 'homem', wearing: [{ item: 'capa' }] }, INFO)).toThrow(/capa/)
  })

  it('dresses the default farmer from the wardrobe', () => {
    expect(layerKeys(DEFAULT_LOOK, INFO)).toHaveLength(DEFAULT_LOOK.wearing.length + 1)
    expect(cycleTag('walk', 'up-left')).toBe('walk-up-left')
  })
})
