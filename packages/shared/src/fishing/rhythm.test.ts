import { describe, expect, it } from 'vitest'
import { FISH, type Fish } from './catalogue'
import {
  FEINT_MIN_HOOK,
  FIGHT_STATE,
  HOOK_MISS,
  HOOK_START_BY_STARS,
  MAX_FIGHT_MS,
  perfectTaps,
  replayFight,
  RhythmFight,
  RING_TARGET,
  seededRandom,
  TAP_RESULT,
} from './rhythm'

const fishOf = (id: string): Fish => FISH.find((f) => f.id === id)!
const SEEDS = [1, 7, 42, 1234, 99_999, 2 ** 31 + 5]

describe('seeded fight dice', () => {
  it('gives the same rolls for the same seed and different ones for another', () => {
    const a = seededRandom(42)
    const b = seededRandom(42)
    const c = seededRandom(43)
    const rollsA = [a(), a(), a()]
    expect([b(), b(), b()]).toEqual(rollsA)
    expect([c(), c(), c()]).not.toEqual(rollsA)
    for (const roll of rollsA) expect(roll >= 0 && roll < 1).toBe(true)
  })
})

describe('rhythm fight', () => {
  it('starts the hook bar by the fish stars', () => {
    expect(new RhythmFight(fishOf('lambari'), 1).hook).toBe(HOOK_START_BY_STARS[1])
    expect(new RhythmFight(fishOf('dourado'), 1).hook).toBe(HOOK_START_BY_STARS[4])
  })

  it('lands every fish with perfect taps, as a perfect catch', () => {
    for (const fish of FISH) {
      for (const seed of SEEDS) {
        const taps = perfectTaps(fish, seed)
        const result = replayFight(fish, seed, taps)
        expect(result, `${fish.id} seed ${seed}`).toMatchObject({ landed: true, perfect: true })
        expect(taps.length).toBeGreaterThanOrEqual(fish.fight.hits - 1)
      }
    }
  })

  it('loses the fish when nobody taps: the bar drains and late beats cost', () => {
    for (const fish of FISH) {
      const result = replayFight(fish, 3, [])
      expect(result.landed).toBe(false)
      expect(result.endMs).toBeLessThan(MAX_FIGHT_MS)
    }
  })

  it('replays the same taps to the same result (the server replays the client)', () => {
    const fish = fishOf('traira')
    const taps = perfectTaps(fish, 77).map((t, i) => t + (i % 2 ? 40 : -30))
    expect(replayFight(fish, 77, taps)).toEqual(replayFight(fish, 77, taps))
  })

  it('scores a tap on target as perfect, slightly off as good, far off as a miss', () => {
    const fish = fishOf('lambari')
    const target = (fight: RhythmFight) =>
      fight.beat.startMs + fight.beat.gapMs + Math.round((1 - RING_TARGET) * fight.beat.closeMs)
    const perfect = new RhythmFight(fish, 5)
    expect(perfect.tap(target(perfect))).toBe(TAP_RESULT.perfect)
    const good = new RhythmFight(fish, 5)
    expect(good.tap(target(good) + Math.round(0.08 * good.beat.closeMs))).toBe(TAP_RESULT.good)
    const miss = new RhythmFight(fish, 5)
    const before = miss.hook
    expect(miss.tap(miss.beat.startMs + 10)).toBe(TAP_RESULT.miss)
    expect(miss.hook).toBeLessThan(before - HOOK_MISS + 1e-9)
    expect(miss.clean).toBe(false)
  })

  it('counts only the first tap of a beat', () => {
    const fight = new RhythmFight(fishOf('lambari'), 5)
    const at = fight.beat.startMs + Math.round((1 - RING_TARGET) * fight.beat.closeMs)
    fight.tap(at)
    expect(fight.tap(at + 5)).toBe(TAP_RESULT.ignored)
  })

  it('never feints while the hook bar is under half (no unwinnable beat when low)', () => {
    const fish = fishOf('dourado')
    for (const seed of SEEDS) {
      const fight = new RhythmFight(fish, seed)
      while (fight.state === FIGHT_STATE.fighting) {
        const startHook = fight.hook
        const { startMs, gapMs, closeMs, feint } = fight.beat
        if (feint) expect(startHook).toBeGreaterThanOrEqual(FEINT_MIN_HOOK)
        fight.advanceTo(startMs + gapMs + closeMs)
      }
    }
  })

  it('makes jump fish feint and strike fish pause when the bar is high', () => {
    const feints = (id: string, field: 'feint' | 'gapMs') => {
      let seen = 0
      for (let seed = 0; seed < 40; seed++) {
        const fish = fishOf(id)
        const fight = new RhythmFight(fish, seed)
        fight.hook = 0.9
        for (let i = 0; i < 20 && fight.state === FIGHT_STATE.fighting; i++) {
          if (fight.beat[field]) seen += 1
          const { startMs, gapMs, closeMs } = fight.beat
          fight.hook = 0.9
          fight.advanceTo(startMs + gapMs + closeMs)
          fight.hook = 0.9
        }
      }
      return seen
    }
    expect(feints('dourado', 'feint')).toBeGreaterThan(0)
    expect(feints('traira', 'gapMs')).toBeGreaterThan(0)
    expect(feints('lambari', 'feint')).toBe(0)
  })

  it('lets a wider rod ring turn a miss into a hit', () => {
    const fish = fishOf('lambari')
    const offBy = (fight: RhythmFight) => fight.beat.startMs + Math.round((1 - RING_TARGET - 0.13) * fight.beat.closeMs)
    const bamboo = new RhythmFight(fish, 9, 1)
    const tempered = new RhythmFight(fish, 9, 1.45)
    expect(bamboo.tap(offBy(bamboo))).toBe(TAP_RESULT.miss)
    expect(tempered.tap(offBy(tempered))).toBe(TAP_RESULT.good)
  })
})
