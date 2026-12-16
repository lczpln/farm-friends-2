import { describe, expect, it } from 'vitest'
import { HOUR_MS } from '../constants/time'
import { cropById, cropOfSeed, itemInfo, seedsUnlockedAt } from './catalogue'
import { CROPS } from './crops'
import { ITEM_KIND } from './types'

const profitPerHour = (i: number) => {
  const crop = CROPS[i]!
  return (crop.sellPrice * crop.units - crop.seedPrice) / (crop.growMs / HOUR_MS)
}
const profitPerHarvest = (i: number) => CROPS[i]!.sellPrice * CROPS[i]!.units - CROPS[i]!.seedPrice
const xpPerHour = (i: number) => CROPS[i]!.xp / (CROPS[i]!.growMs / HOUR_MS)

describe('crop ladder (crops-balance.md rules)', () => {
  it('has the 17 decided crops, slower ones later', () => {
    expect(CROPS).toHaveLength(17)
    for (let i = 1; i < CROPS.length; i++) {
      expect(CROPS[i]!.growMs).toBeGreaterThan(CROPS[i - 1]!.growMs)
      expect(CROPS[i]!.unlockLevel).toBeGreaterThanOrEqual(CROPS[i - 1]!.unlockLevel)
    }
  })

  it('pays more per hour up to the tomato, then more per harvest, and gives less XP per hour all the way', () => {
    // Rabanete and alface sit at the ladder's foot (rounded prices), the rule holds from feijão on.
    const lastPerHourRise = CROPS.findIndex((crop) => crop.id === 'tomate')
    for (let i = 3; i < CROPS.length; i++) {
      expect(xpPerHour(i)).toBeLessThan(xpPerHour(i - 1))
      if (i <= lastPerHourRise) expect(profitPerHour(i)).toBeGreaterThanOrEqual(profitPerHour(i - 1))
      // After the tomato (#145): a slower crop pays more per harvest and for time away, not per hour.
      else expect(profitPerHarvest(i)).toBeGreaterThan(profitPerHarvest(i - 1))
    }
  })

  it('gives the late crops the owner’s numbers (#145: seed, sell per unit, XP)', () => {
    const late = CROPS.slice(CROPS.findIndex((crop) => crop.id === 'tomate')).map((crop) => [
      crop.id,
      crop.unlockLevel,
      crop.seedPrice,
      crop.sellPrice,
      crop.xp,
    ])
    expect(late).toEqual([
      ['tomate', 21, 830, 440, 160],
      ['morango', 24, 950, 420, 170],
      ['batata-doce', 27, 1100, 730, 175],
      ['mandioca', 30, 1300, 670, 185],
      ['cana', 33, 1400, 960, 195],
      ['cafe', 36, 1700, 550, 205],
    ])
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
