import { describe, expect, it } from 'vitest'
import { BLOCK_ORDER, biomeAt, blockCentroid } from '../world'
import { BiomeSignGate } from './biomeSignGate'
import { BIOME_SIGN_REPEAT_AFTER_MS } from './trailConstants'
import { TRAIL_GATE_KIND, trailReplyOf } from './trailGates'
import { sortByTrailOrder, trailBiomeOf } from './trailRules'
import { trailSkyPoint } from './trailSky'

const farm = (id: string, x: number, y: number) => ({ id, world: { x, y } })

describe('trail order', () => {
  it('runs north to south, the west farm first on a tie', () => {
    const sorted = sortByTrailOrder([farm('c', 5, 9), farm('a', 7, 3), farm('b', 6, 3)])
    expect(sorted.map((f) => f.id)).toEqual(['b', 'a', 'c'])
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

describe('trail reply', () => {
  it('lists every gate north to south', () => {
    const gate = (farmName: string, y: number) => ({
      kind: TRAIL_GATE_KIND.friend,
      owner: farmName,
      farm: farmName,
      biome: 'campo' as const,
      world: { x: 1, y },
      online: false,
    })
    const reply = trailReplyOf([gate('sul', 9), gate('norte', 5), gate('meio', 7)])
    expect(reply.gates.map((g) => g.farm)).toEqual(['norte', 'meio', 'sul'])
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
