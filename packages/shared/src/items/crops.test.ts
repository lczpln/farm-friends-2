import { describe, expect, it } from 'vitest'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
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

  it('gives the late crops the owner’s table (#326: level, minutes, seed, sell per unit, units, XP)', () => {
    const late = CROPS.slice(CROPS.findIndex((crop) => crop.id === 'tomate')).map((crop) => [
      crop.id,
      crop.unlockLevel,
      crop.growMs / MINUTE_MS,
      crop.seedPrice,
      crop.sellPrice,
      crop.units,
      crop.xp,
    ])
    expect(late).toEqual([
      ['tomate', 21, 240, 830, 440, 5, 160],
      ['morango', 24, 255, 1000, 440, 6, 160],
      ['batata-doce', 27, 270, 1060, 690, 4, 160],
      ['milho-pipoca', 30, 300, 1080, 570, 5, 160],
      ['cebola', 33, 315, 1100, 490, 6, 160],
      ['algodao', 36, 330, 1170, 770, 4, 160],
    ])
  })

  it('keeps cassava, sugarcane and coffee out of the beta', () => {
    for (const id of ['mandioca', 'cana', 'cafe']) expect(cropById(id)).toBeUndefined()
  })

  it('grows popcorn corn at full speed from 18 °C, where common corn (20 °C) is still slowed', () => {
    expect(cropById('milho-pipoca')!.climate).toMatchObject({ minC: 18, hatesRain: false })
    expect(cropById('milho')!.climate.minC).toBe(20)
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
