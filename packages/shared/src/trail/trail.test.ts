import { describe, expect, it } from 'vitest'
import { BLOCK_ORDER, biomeAt, blockCentroid } from '../world'
import { BiomeSignGate } from './biomeSignGate'
import { BIOME_SIGN_REPEAT_AFTER_MS, SUGGESTION_ACTIVE_WITHIN_MS } from './trailConstants'
import { TRAIL_GATE_KIND, trailReplyOf } from './trailGates'
import { rankSuggestions, sortByTrailOrder, trailBiomeOf, type TrailFarm } from './trailRules'
import { trailSkyPoint } from './trailSky'

const NOW = Date.UTC(2026, 11, 18, 12)
const farm = (id: string, x: number, y: number, over: Partial<TrailFarm> = {}): TrailFarm => ({
  id,
  world: { x, y },
  lastPlayedAt: NOW,
  acceptsVisits: true,
  blocked: false,
  ...over,
})

describe('trail order', () => {
  it('runs north to south, the west farm first on a tie', () => {
    const sorted = sortByTrailOrder([farm('c', 5, 9), farm('a', 7, 3), farm('b', 6, 3)])
    expect(sorted.map((f) => f.id)).toEqual(['b', 'a', 'c'])
  })

  it("reads a farm's biome from its point, one per block", () => {
    for (const biome of BLOCK_ORDER) expect(trailBiomeOf({ world: blockCentroid(biome) })).toBe(biome)
  })
})

describe('suggested neighbours', () => {
  const me = { id: 'me', world: blockCentroid('campo') }
  const near = farm('near', me.world.x + 1, me.world.y)
  const far = farm('far', me.world.x + 3, me.world.y)
  const serra = farm('serra', blockCentroid('serra').x, blockCentroid('serra').y)

  it('ranks own biome first, then by distance, at most two', () => {
    expect(rankSuggestions(me, new Set(), [serra, far, near], NOW).map((f) => f.id)).toEqual(['near', 'far'])
  })

  it('falls back to other biomes when the own one is empty', () => {
    expect(rankSuggestions(me, new Set(), [serra], NOW).map((f) => f.id)).toEqual(['serra'])
  })

  it('gives no one when nobody else plays', () => {
    expect(rankSuggestions(me, new Set(), [farm('me', me.world.x, me.world.y)], NOW)).toEqual([])
  })

  it('skips friends, blocked, closed and idle farms', () => {
    const idle = farm('idle', me.world.x + 0.5, me.world.y, { lastPlayedAt: NOW - SUGGESTION_ACTIVE_WITHIN_MS - 1 })
    const closed = farm('closed', me.world.x + 0.6, me.world.y, { acceptsVisits: false })
    const blocked = farm('blocked', me.world.x + 0.7, me.world.y, { blocked: true })
    const friend = farm('friend', me.world.x + 0.8, me.world.y)
    expect(
      rankSuggestions(me, new Set(['friend']), [idle, closed, blocked, friend, far], NOW).map((f) => f.id),
    ).toEqual(['far'])
  })

  it('goes to whoever played last on a tie, and is gone at three friends', () => {
    const older = farm('older', me.world.x + 1, me.world.y + 0, { lastPlayedAt: NOW - 1000 })
    expect(rankSuggestions(me, new Set(), [older, near], NOW)[0]!.id).toBe('near')
    expect(rankSuggestions(me, new Set(['a', 'b', 'c']), [near], NOW)).toEqual([])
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
