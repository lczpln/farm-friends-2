import { describe, expect, it } from 'vitest'
import type { LevelProgress } from '../player/PlayerDoc'
import { addFarmXp, LEVEL_XP_SCALE, levelSpan, totalXpToReach } from './level'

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
})
