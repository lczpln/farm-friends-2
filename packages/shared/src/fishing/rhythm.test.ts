import { describe, expect, it } from 'vitest'
import { rodOf, RODS, rodRank, FISH, type Fish } from './catalogue'
import {
  FEINT_MIN_HOOK,
  FEINT_MIN_CLOSE_MS,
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
  it.each([16, 28, 1000 / 30, 1000 / 60, 1000 / 120])('matches the replay with frames every %s ms', (frameMs) => {
    const fish = fishOf('piau')
    // At exactly 5500 ms five perfect taps fill the bar. Rounding used to favour the replay
    // for the 745 ms opening tap and the live fight for 722 ms at 28 ms per frame.
    for (const first of [745, 722]) {
      for (const last of [5499, 5500, 5501]) {
        const taps = [first, 1883, 2983, 4217, last]
        const live = new RhythmFight(fish, 3438)
        for (const tap of taps) {
          for (let t = live.timeMs + frameMs; t < tap; t += frameMs) live.advanceTo(t)
          expect(live.tap(tap)).toBe(TAP_RESULT.perfect)
        }
        const landed = last <= 5500
        expect(live.state).toBe(landed ? FIGHT_STATE.landed : FIGHT_STATE.fighting)
        if (landed) expect(live.hook).toBe(1)
        live.advanceTo(MAX_FIGHT_MS)
        expect(replayFight(fish, 3438, taps)).toEqual({
          landed,
          perfect: landed,
          care: live.care,
          endMs: live.endMs,
        })
      }
    }
  })

  it('keeps the same bar, beats and escape time across irregular frames', () => {
    for (const fish of FISH) {
      const live = new RhythmFight(fish, 42)
      const replay = new RhythmFight(fish, 42)
      for (const t of [700, 1490, 2300, 3550, 5500, 18000]) {
        for (let frame = live.timeMs + 17; frame < t; frame += 17) live.advanceTo(frame)
        expect(live.tap(t)).toBe(replay.tap(t))
        expect(live.hook).toBe(replay.hook)
        expect(live.beat).toEqual(replay.beat)
        expect(live.endMs).toBe(replay.endMs)
      }
    }
  })

  it('starts the hook bar by difficulty', () => {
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

  it.each(FISH)('keeps $id feints readable and separate from special beats', (fish) => {
    let seen = 0
    for (let seed = 0; seed < 200; seed++) {
      const fight = new RhythmFight(fish, seed)
      let previousRed = false
      while (fight.state === FIGHT_STATE.fighting) {
        const { startMs, gapMs, closeMs, feint, vanish } = fight.beat
        if (feint) {
          seen++
          expect(startMs).toBeGreaterThan(0)
          expect(previousRed || vanish).toBe(false)
          expect(gapMs).toBe(0)
          expect(closeMs).toBeGreaterThanOrEqual(FEINT_MIN_CLOSE_MS)
          expect(fight.hook).toBeGreaterThanOrEqual(FEINT_MIN_HOOK)
          const before = fight.hook
          fight.advanceTo(startMs + 100)
          expect(fight.hook).toBe(before)
          fight.advanceTo(startMs + closeMs)
          expect(fight.hook).toBe(before)
          expect(fight.clean).toBe(true)
        } else {
          fight.tap(startMs + gapMs + Math.round(closeMs * (1 - RING_TARGET)))
          fight.advanceTo(startMs + gapMs + closeMs)
        }
        previousRed = feint
      }
    }
    expect(seen > 0).toBe(fish.difficulty >= 2)
  })

  it('keeps low bars free of feints, even after the opening beat', () => {
    for (const fish of FISH) {
      const fight = new RhythmFight(fish, 42)
      for (let i = 0; i < 40; i++) {
        expect(fight.beat.feint).toBe(false)
        fight.hook = FEINT_MIN_HOOK
        const { startMs, gapMs, closeMs } = fight.beat
        fight.advanceTo(startMs + gapMs + closeMs)
      }
    }
  })

  it('charges a tapped feint once and resumes drain on the next ring', () => {
    const fight = new RhythmFight(fishOf('dourado'), 1)
    for (let i = 0; i < 100 && !fight.beat.feint; i++) {
      fight.hook = 0.9
      fight.advanceTo(fight.beat.startMs + fight.beat.closeMs)
    }
    expect(fight.beat.feint).toBe(true)
    const before = fight.hook
    const { startMs, closeMs } = fight.beat
    expect(fight.tap(startMs + 100)).toBe(TAP_RESULT.feint)
    expect(fight.tap(startMs + 200)).toBe(TAP_RESULT.ignored)
    fight.advanceTo(startMs + closeMs)
    expect(fight.hook).toBeCloseTo(before - HOOK_MISS)
    fight.advanceTo(startMs + closeMs + 50)
    expect(fight.hook).toBeLessThan(before - HOOK_MISS)
    expect(fight.clean).toBe(false)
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
    const bamboo = new RhythmFight(fish, 9, rodOf('bambu'))
    const tempered = new RhythmFight(fish, 9, rodOf('ouro'))
    expect(bamboo.tap(offBy(bamboo))).toBe(TAP_RESULT.miss)
    expect(tempered.tap(offBy(tempered))).toBe(TAP_RESULT.good)
  })
})

it('adjusts the hit count by rank, with a floor of three and a winnable fight', () => {
  for (const fish of FISH.filter((f) => f.spots.estrada || f.spots.brejo))
    for (const rod of RODS) {
      const gap = rodRank(fish.rod) - rodRank(rod.id)
      const fight = new RhythmFight(fish, 1, rod)
      expect(fight.hits).toBe(Math.max(3, fish.fight.hits + gap))
      for (let seed = 1; seed <= 20; seed++) {
        const play = replayFight(fish, seed, perfectTaps(fish, seed, rod), rod)
        expect(play).toMatchObject({ landed: true, care: 1 })
      }
    }
})
it('counts missed beats, missed taps and tapped feints once per ring for care', () => {
  const fight = new RhythmFight(fishOf('lambari'), 1)
  const next = () => fight.advanceTo(fight.beat.startMs + fight.beat.closeMs)
  fight.tap(fight.beat.closeMs * (1 - RING_TARGET))
  next()
  next()
  expect(fight.care).toBe(0.5)
  fight.tap(fight.beat.startMs + 10)
  next()
  expect(fight.care).toBeCloseTo(1 / 3)
  fight.beat.feint = true
  fight.tap(fight.beat.startMs + 10)
  expect(fight.care).toBe(0.25)
})
