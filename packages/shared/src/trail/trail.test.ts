import { describe, expect, it } from 'vitest'
import type { Biome } from '../account/biomes'
import { BLOCK_ORDER, biomeAt, blockCentroid } from '../world'
import { BiomeSignGate } from './biomeSignGate'
import { BIOME_SIGN_REPEAT_AFTER_MS } from './trailConstants'
import { sortByTrailOrder, trailBiomeOf } from './trailRules'
import { trailSkyPoint } from './trailSky'

describe('trail order', () => {
  it('runs the biomes north to south and the oldest farm first in each, by name on a tie', () => {
    const [north, south] = [BLOCK_ORDER[0]!, BLOCK_ORDER[1]!]
    const farm = (name: string, biome: Biome, createdAt: number) => ({ farm: name, biome, createdAt })
    const sorted = sortByTrailOrder([
      farm('d', south, 1),
      farm('c', north, 9),
      farm('b', north, 3),
      farm('a', north, 3),
    ])
    expect(sorted.map((place) => place.farm)).toEqual(['a', 'b', 'c', 'd'])
  })

  it("reads a farm's biome from its point, one per block", () => {
    for (const biome of BLOCK_ORDER) expect(trailBiomeOf({ world: blockCentroid(biome) })).toBe(biome)
  })
})

describe('biome sign gate', () => {
  it('drops on entering a biome, once', () => {
    const gate = new BiomeSignGate()
    expect(gate.enter('serra', 0)).toBe(true)
    expect(gate.enter('serra', 100)).toBe(false)
  })

  it('stays quiet when the farmer crosses a border and back within the repeat time', () => {
    const gate = new BiomeSignGate()
    gate.enter('campo', 0)
    expect(gate.enter('rio', 10_000)).toBe(true)
    expect(gate.enter('campo', 10_000 + BIOME_SIGN_REPEAT_AFTER_MS - 1)).toBe(false)
  })

  it('drops again after enough time in another stretch', () => {
    const gate = new BiomeSignGate()
    gate.enter('campo', 0)
    gate.enter('rio', 10_000)
    expect(gate.enter('campo', 10_000 + BIOME_SIGN_REPEAT_AFTER_MS)).toBe(true)
  })
})

describe('trail sky points (#337)', () => {
  it('reads each biome on the corridor, north to south in the block order, at the same east edge', () => {
    const points = BLOCK_ORDER.map(trailSkyPoint)
    expect(new Set(points.map((point) => point.x)).size).toBe(1)
    const ys = points.map((point) => point.y)
    expect([...ys].sort((a, b) => a - b)).toEqual(ys)
    BLOCK_ORDER.forEach((biome, index) => expect(biomeAt({ x: points[index]!.x - 1, y: ys[index]! })).toBe(biome))
  })
})
