import { describe, expect, it } from 'vitest'
import { addCraftXp, craftLevel, CRAFT_MAX_LEVEL, newestSeedXpPerEnergy, sideWorkXp } from './crafts'

describe('crafts', () => {
  it('follows 20 x (L - 1)^2 total XP up to level 10', () => {
    expect(craftLevel(0)).toBe(1)
    expect(craftLevel(19)).toBe(1)
    expect(craftLevel(20)).toBe(2)
    expect(craftLevel(80)).toBe(3)
    expect(craftLevel(1620)).toBe(CRAFT_MAX_LEVEL)
    expect(craftLevel(1e9)).toBe(CRAFT_MAX_LEVEL)
  })

  it('adds XP and reports levels gained', () => {
    const craft = { level: 1, xp: 0 }
    expect(addCraftXp(craft, 19.9)).toBe(0)
    expect(addCraftXp(craft, 0.1)).toBe(1)
    expect(craft).toEqual({ level: 2, xp: 20 })
  })

  it('gives side work 10 % of the newest seed XP per energy (levels.md)', () => {
    // Nível 1: rabanete, 3 XP over plant 2 + water 1.
    expect(newestSeedXpPerEnergy(1)).toBe(1)
    expect(sideWorkXp(1, 2)).toBeCloseTo(0.2)
    expect(newestSeedXpPerEnergy(13)).toBeCloseTo(73 / 3)
  })
})
