import { describe, expect, it } from 'vitest'
import type { LevelProgress } from '../player/PlayerDoc'
import {
  addFarmXp,
  LEVEL_XP_SCALE,
  levelShare,
  levelSpan,
  LEVEL_SPAN_POINTS,
  MAX_SPAN_STEP_SHARE,
  SPAN_STEP_AFTER_TABLE,
  totalXpToReach,
} from './level'
import { emptyJar } from './rested'

const fresh = (): LevelProgress => ({ level: 1, xp: 0, restedXp: 0, jar: emptyJar() })

describe('farm level', () => {
  it('follows the old curve L³ + 4L times the scale', () => {
    expect(totalXpToReach(1)).toBe(0)
    expect(totalXpToReach(2)).toBe(LEVEL_XP_SCALE * 16)
    expect(totalXpToReach(10)).toBe(LEVEL_XP_SCALE * 1040)
    expect(levelSpan(1)).toBe(totalXpToReach(2))
  })

  it('keeps levels 1 to 19 on the old curve and totals the spans', () => {
    expect(levelSpan(19)).toBe(9_160)
    expect(totalXpToReach(20)).toBe(LEVEL_XP_SCALE * (20 ** 3 + 80))
    expect(totalXpToReach(22)).toBe(totalXpToReach(20) + levelSpan(20) + levelSpan(21))
  })

  it("matches the table's points exactly and adds a fixed step past the last one", () => {
    for (const [level, span] of LEVEL_SPAN_POINTS) expect(levelSpan(level)).toBe(span)
    const [lastLevel, lastSpan] = LEVEL_SPAN_POINTS[LEVEL_SPAN_POINTS.length - 1]!
    expect(levelSpan(lastLevel + 10)).toBe(lastSpan + 10 * SPAN_STEP_AFTER_TABLE)
  })

  it('never asks more than 20 % over the level before, from 19 to 80', () => {
    for (let level = 20; level <= 80; level++) {
      expect(levelSpan(level) / levelSpan(level - 1)).toBeLessThanOrEqual(1 + MAX_SPAN_STEP_SHARE + 1e-9)
    }
  })

  it('carries leftover XP into the next level and can cross several', () => {
    const p = fresh()
    expect(addFarmXp(p, levelSpan(1) + 3)).toBe(1)
    expect(p).toMatchObject({ level: 2, xp: 3 })
    expect(addFarmXp(p, totalXpToReach(5) - totalXpToReach(2))).toBe(3)
    expect(p).toMatchObject({ level: 5, xp: 3 })
  })

  it('has no level cap', () => {
    const p = fresh()
    addFarmXp(p, totalXpToReach(80))
    expect(p.level).toBe(80)
  })

  it('tells how far into its level the farm is (the XP ring)', () => {
    expect(levelShare({ level: 1, xp: 0 })).toBe(0)
    expect(levelShare({ level: 3, xp: levelSpan(3) / 4 })).toBe(0.25)
    expect(levelShare({ level: 3, xp: levelSpan(3) * 2 })).toBe(1)
  })
})
