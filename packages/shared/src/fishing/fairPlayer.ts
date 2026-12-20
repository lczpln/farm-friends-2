import { type Fish, type Rod } from './catalogue'
import { FIGHT_STATE, HIT_GOOD, HIT_PERFECT, RhythmFight, RING_TARGET, seededRandom } from './rhythm'

/**
 * The "fair player" of fishing-balance.md: a 40+ player on Normal who misses 9 % of beats at difficulty 1 up to 25 % at 5
 * (a fifth more on a fading ring), taps half the rest perfect and the others good, and taps one feint in five.
 */
const MISS_BY_DIFFICULTY = [0, 0.09, 0.13, 0.17, 0.21, 0.25]
const VANISH_MISS_FACTOR = 1.2
const FEINT_TAP_ODDS = 0.2
const PERFECT_TAP_SHARE = 0.5

/** Reuse the same tap profile in the rhythm regression and the income report. */
export function simulateFights(fish: Fish, rod: Rod, count: number, onLand?: (fight: RhythmFight) => void): number {
  const player = seededRandom(fish.difficulty * 1000 + fish.fight.hits)
  let landed = 0
  for (let n = 0; n < count; n++) {
    const fight = new RhythmFight(fish, n * 7919 + 1, rod)
    while (fight.state === FIGHT_STATE.fighting) {
      const { startMs, gapMs, closeMs, feint, vanish } = fight.beat
      const end = startMs + gapMs + closeMs
      const closing = (ring: number) => startMs + gapMs + Math.round((1 - ring) * closeMs)
      if (feint) {
        if (player() < FEINT_TAP_ODDS) fight.tap(closing(RING_TARGET))
      } else if (player() >= (MISS_BY_DIFFICULTY[fish.difficulty] ?? 0) * (vanish ? VANISH_MISS_FACTOR : 1)) {
        const side = player() < 0.5 ? 1 : -1
        const off =
          player() < PERFECT_TAP_SHARE
            ? side * player() * HIT_PERFECT * 0.9
            : side * (HIT_PERFECT + player() * (HIT_GOOD - HIT_PERFECT) * 0.95)
        fight.tap(closing(RING_TARGET + off))
      }
      fight.advanceTo(end)
    }
    if (fight.state === FIGHT_STATE.landed) {
      landed += 1
      onLand?.(fight)
    }
  }
  return landed / count
}
