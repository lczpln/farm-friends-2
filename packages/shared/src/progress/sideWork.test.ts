import { describe, expect, it } from 'vitest'
import { CROPS } from '../items/crops'
import { CROP_ROLE } from '../items/types'
import { newestSeedAt, newestSeedXpPerEnergy, sideWorkXp, SIDE_XP_SHARE } from './sideWork'

describe('side work XP', () => {
  it('gives side work 35 % of the newest seed XP per energy (#404)', () => {
    // Nível 1: rabanete, 3 XP over plant 2 + water 1.
    expect(newestSeedXpPerEnergy(1)).toBe(1)
    expect(sideWorkXp(1, 2)).toBeCloseTo(0.7)
    expect(newestSeedXpPerEnergy(13)).toBeCloseTo(73 / 3)
    expect(sideWorkXp(13, 1)).toBeCloseTo(SIDE_XP_SHARE * (73 / 3))
  })
  it('is measured by the ladder alone, never by a seed with a role (#324)', () => {
    for (const { unlockLevel } of CROPS) expect(newestSeedAt(unlockLevel).role).toBe(CROP_ROLE.steady)
    // Broccoli and rice open at 16; the measure stays the pumpkin's until the potato.
    expect(newestSeedAt(17).id).toBe('abobora')
  })
})
