import { describe, expect, it } from 'vitest'
import { FISH, RODS, rodRank, rodOf } from './catalogue'
import { simulateFights } from './fairPlayer'

const FIGHTS = 400

/** The doc's landing targets by difficulty, as [lowest, highest] share landed by the fair player. */
const LANDED_BY_DIFFICULTY: Readonly<Record<number, readonly [number, number]>> = {
  1: [0.95, 1],
  2: [0.9, 1],
  3: [0.8, 1],
  4: [0.65, 0.9],
  5: [0.45, 0.72],
}

describe('rhythm balance (fishing-balance.md landing targets)', () => {
  it.each(FISH.map((f) => [f.id, f] as const))('a fair player lands %s about as often as decided', (_id, fish) => {
    const [low, high] = LANDED_BY_DIFFICULTY[fish.difficulty]!
    const share = simulateFights(fish, rodOf(fish.rod), FIGHTS)
    expect(share).toBeGreaterThanOrEqual(low)
    expect(share).toBeLessThanOrEqual(high)
  })
})

describe('fishing above the rod group', () => {
  it.each([
    [1, 0.25, 0.35],
    [2, 0.1, 0.16],
  ] as const)('lands the target share %i rank(s) above the rod', (gap, min, max) => {
    const fish = FISH.filter((f) => f.spots.estrada && rodRank(f.rod) >= gap)
    const mean = fish.reduce((sum, f) => sum + simulateFights(f, RODS[rodRank(f.rod) - gap]!, 1200), 0) / fish.length
    expect(mean).toBeGreaterThanOrEqual(min)
    expect(mean).toBeLessThanOrEqual(max)
  })
})
