import { describe, expect, it } from 'vitest'
import { HOUR_MS } from '../constants/time'
import { cropById, cropOfSeed, itemInfo, seedsUnlockedAt } from './catalogue'
import { CROPS } from './crops'
import { ITEM_KIND } from './types'

const profitPerHour = (i: number) => {
  const crop = CROPS[i]!
  return (crop.sellPrice * crop.units - crop.seedPrice) / (crop.growMs / HOUR_MS)
}
const xpPerHour = (i: number) => CROPS[i]!.xp / (CROPS[i]!.growMs / HOUR_MS)

describe('crop ladder (crops-balance.md rules)', () => {
  it('has the 17 decided crops, slower ones later', () => {
    expect(CROPS).toHaveLength(17)
    for (let i = 1; i < CROPS.length; i++) {
      expect(CROPS[i]!.growMs).toBeGreaterThan(CROPS[i - 1]!.growMs)
      expect(CROPS[i]!.unlockLevel).toBeGreaterThanOrEqual(CROPS[i - 1]!.unlockLevel)
    }
  })

  it('pays more per hour and gives less XP per hour as crops get slower', () => {
    // Rabanete and alface sit at the ladder's foot (rounded prices), the rule holds from feijão on.
    for (let i = 3; i < CROPS.length; i++) {
      expect(profitPerHour(i)).toBeGreaterThanOrEqual(profitPerHour(i - 1))
      expect(xpPerHour(i)).toBeLessThan(xpPerHour(i - 1))
    }
  })

  it('never sells a harvest for less than its seed', () => {
    for (const crop of CROPS) expect(crop.sellPrice * crop.units).toBeGreaterThan(crop.seedPrice)
  })

  it('finds crops by id and by seed, and names both items', () => {
    expect(cropById('milho')?.seedId).toBe('semente-milho')
    expect(cropOfSeed('semente-milho')?.id).toBe('milho')
    expect(itemInfo('semente-milho')).toMatchObject({ kind: ITEM_KIND.seed, cropId: 'milho' })
    expect(itemInfo('milho')).toMatchObject({ kind: ITEM_KIND.crop, sellPrice: 300 })
  })

  it('unlocks seeds by level', () => {
    expect(seedsUnlockedAt(1).map((c) => c.id)).toEqual(['rabanete', 'alface'])
    expect(seedsUnlockedAt(36)).toHaveLength(17)
  })
})

describe('crop stages', () => {
  it('every crop has a seed stage, growing stages and a ripe stage', () => {
    for (const crop of CROPS) expect(crop.stages.length).toBeGreaterThanOrEqual(3)
  })
})
