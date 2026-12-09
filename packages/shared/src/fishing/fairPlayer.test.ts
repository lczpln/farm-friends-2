import { describe, expect, it } from 'vitest'
import { FISH, type Fish } from './catalogue'
import { FIGHT_STATE, HIT_GOOD, HIT_PERFECT, RhythmFight, RING_TARGET, seededRandom } from './rhythm'

/**
 * The "fair player" of fishing-balance.md: a 40+ player on Normal who misses 9 % of beats at ★ up to 25 % at ★★★★★
 * (a fifth more on a fading ring), taps half the rest perfect and the others good, and taps one feint in five.
 */
const MISS_BY_STARS = [0, 0.09, 0.13, 0.17, 0.21, 0.25]
const VANISH_MISS_FACTOR = 1.2
const FEINT_TAP_ODDS = 0.2
const PERFECT_TAP_SHARE = 0.5
const FIGHTS = 400

/** The doc's landing targets by stars, as [lowest, highest] share landed by the fair player. */
const LANDED_BY_STARS: Readonly<Record<number, readonly [number, number]>> = {
  1: [0.95, 1],
  2: [0.9, 1],
  3: [0.8, 1],
  4: [0.65, 0.9],
  5: [0.45, 0.72],
}

function landedShare(fish: Fish): number {
  const player = seededRandom(fish.stars * 1000 + fish.fight.hits)
  let landed = 0
  for (let n = 0; n < FIGHTS; n++) {
    const fight = new RhythmFight(fish, n * 7919 + 1)
    while (fight.state === FIGHT_STATE.fighting) {
      const { startMs, gapMs, closeMs, feint, vanish } = fight.beat
      const end = startMs + gapMs + closeMs
      const closing = (ring: number) => startMs + gapMs + Math.round((1 - ring) * closeMs)
      if (feint) {
        if (player() < FEINT_TAP_ODDS) fight.tap(closing(RING_TARGET))
      } else if (player() >= (MISS_BY_STARS[fish.stars] ?? 0) * (vanish ? VANISH_MISS_FACTOR : 1)) {
        const side = player() < 0.5 ? 1 : -1
        const off =
          player() < PERFECT_TAP_SHARE
            ? side * player() * HIT_PERFECT * 0.9
            : side * (HIT_PERFECT + player() * (HIT_GOOD - HIT_PERFECT) * 0.95)
        fight.tap(closing(RING_TARGET + off))
      }
      fight.advanceTo(end)
    }
    if (fight.state === FIGHT_STATE.landed) landed += 1
  }
  return landed / FIGHTS
}

describe('rhythm balance (fishing-balance.md landing targets)', () => {
  it.each(FISH.map((f) => [f.id, f] as const))('a fair player lands %s about as often as decided', (_id, fish) => {
    const [low, high] = LANDED_BY_STARS[fish.stars]!
    const share = landedShare(fish)
    expect(share).toBeGreaterThanOrEqual(low)
    expect(share).toBeLessThanOrEqual(high)
  })
})
