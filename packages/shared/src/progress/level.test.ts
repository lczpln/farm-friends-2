import { describe, expect, it } from 'vitest'
import type { LevelProgress } from '../player/PlayerDoc'
import {
  addFarmXp,
  addHarvestXp,
  AWAY_AFTER_MS,
  LEVEL_XP_SCALE,
  levelShare,
  levelSpan,
  seePlayer,
  totalXpToReach,
} from './level'

const fresh = (): LevelProgress => ({ level: 1, xp: 0, restedXp: 0 })

describe('farm level', () => {
  it('follows the old curve L³ + 4L times the scale', () => {
    expect(totalXpToReach(1)).toBe(0)
    expect(totalXpToReach(2)).toBe(LEVEL_XP_SCALE * 16)
    expect(totalXpToReach(10)).toBe(LEVEL_XP_SCALE * 1040)
    expect(levelSpan(1)).toBe(totalXpToReach(2))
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

describe('rested XP', () => {
  const HOUR = 3_600_000

  it('fills 4 % of the level span per hour away, up to one span, and ignores short gaps', () => {
    const progress = { level: 5, xp: 0, restedXp: 0 }
    seePlayer(progress, 0)
    seePlayer(progress, AWAY_AFTER_MS - 1)
    expect(progress.restedXp).toBe(0)
    seePlayer(progress, AWAY_AFTER_MS - 1 + 10 * HOUR)
    expect(progress.restedXp).toBe(Math.floor(0.4 * levelSpan(5)))
    seePlayer(progress, 100 * HOUR)
    expect(progress.restedXp).toBe(levelSpan(5))
  })

  it('doubles harvest XP while the pool lasts', () => {
    const progress = { level: 1, xp: 0, restedXp: 15 }
    addHarvestXp(progress, 10)
    expect(progress).toMatchObject({ xp: 20, restedXp: 5 })
    addHarvestXp(progress, 10)
    expect(progress).toMatchObject({ xp: 35, restedXp: 0 })
  })
})
