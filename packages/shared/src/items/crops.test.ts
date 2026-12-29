import { describe, expect, it } from 'vitest'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { newestSeedAt } from '../progress/sideWork'
import { cropById, cropOfSeed, itemInfo, seedsUnlockedAt } from './catalogue'
import { rollQuality } from '../quality/harvestQuality'
import { MAX_QUALITY, priceAtQuality } from '../quality/quality'
import { CROPS, STEADY_CROPS } from './crops'
import { CROP_ROLE, ITEM_KIND, type CropSheet } from './types'

const profitWith = (stars: number, crop: CropSheet) =>
  priceAtQuality(crop.sellPrice, stars) * crop.units - crop.seedPrice
const profitOf = (crop: CropSheet) => profitWith(0, crop)
const hoursOf = (crop: CropSheet) => crop.growMs / HOUR_MS
const profitPerHour = (i: number) => profitOf(STEADY_CROPS[i]!) / hoursOf(STEADY_CROPS[i]!)
const profitPerHarvest = (i: number) => profitOf(STEADY_CROPS[i]!)
const xpPerHour = (i: number) => STEADY_CROPS[i]!.xp / hoursOf(STEADY_CROPS[i]!)

describe('crop ladder (crops-balance.md rules)', () => {
  it('has the 17 decided crops, slower ones later', () => {
    expect(STEADY_CROPS).toHaveLength(17)
    for (let i = 1; i < STEADY_CROPS.length; i++) {
      expect(STEADY_CROPS[i]!.growMs).toBeGreaterThan(STEADY_CROPS[i - 1]!.growMs)
      expect(STEADY_CROPS[i]!.unlockLevel).toBeGreaterThanOrEqual(STEADY_CROPS[i - 1]!.unlockLevel)
    }
  })

  it('pays more per hour up to the tomato, then more per harvest, and gives less XP per hour all the way', () => {
    // Rabanete and alface sit at the ladder's foot (rounded prices), the rule holds from feijão on.
    const lastPerHourRise = STEADY_CROPS.findIndex((crop) => crop.id === 'tomate')
    for (let i = 3; i < STEADY_CROPS.length; i++) {
      expect(xpPerHour(i)).toBeLessThan(xpPerHour(i - 1))
      if (i <= lastPerHourRise) expect(profitPerHour(i)).toBeGreaterThanOrEqual(profitPerHour(i - 1))
      // After the tomato (#145): a slower crop pays more per harvest and for time away, not per hour.
      else expect(profitPerHarvest(i)).toBeGreaterThan(profitPerHarvest(i - 1))
    }
  })

  it('gives the late crops the owner’s table (#326: level, minutes, seed, sell per unit, units, XP)', () => {
    const late = STEADY_CROPS.slice(STEADY_CROPS.findIndex((crop) => crop.id === 'tomate')).map((crop) => [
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

  it('keeps sugarcane and coffee out until their Nível comes', () => {
    for (const id of ['cana', 'cafe']) expect(cropById(id)).toBeUndefined()
  })

  it('grows popcorn corn at full speed from 18 °C, where common corn (20 °C) is still slowed', () => {
    expect(cropById('milho-pipoca')!.climate).toMatchObject({ minC: 18, hatesRain: false })
    expect(cropById('milho')!.climate.minC).toBe(20)
  })

  it('never sells a harvest for less than its seed', () => {
    for (const crop of CROPS) expect(crop.sellPrice * crop.units).toBeGreaterThan(crop.seedPrice)
  })

  it('pays more for every star, down to the cheapest crop', () => {
    for (const crop of CROPS)
      for (let stars = 1; stars <= MAX_QUALITY; stars++)
        expect(profitWith(stars, crop), `${crop.id}, ${stars} stars`).toBeGreaterThan(profitWith(stars - 1, crop))
  })

  it('finds crops by id and by seed, and names both items', () => {
    expect(cropById('milho')?.seedId).toBe('semente-milho')
    expect(cropOfSeed('semente-milho')?.id).toBe('milho')
    expect(itemInfo('semente-milho')).toMatchObject({ kind: ITEM_KIND.seed, cropId: 'milho' })
    expect(itemInfo('milho')).toMatchObject({ kind: ITEM_KIND.crop, sellPrice: 300 })
  })

  it('unlocks seeds by level', () => {
    expect(seedsUnlockedAt(1).map((c) => c.id)).toEqual(['rabanete', 'alface'])
    expect(seedsUnlockedAt(36).filter((c) => c.role === CROP_ROLE.steady)).toHaveLength(17)
  })
})

describe('the crops with a role (#324)', () => {
  /** What a crop gives over the newest ladder crop of its Nível. */
  const against = (crop: CropSheet) => {
    const steady = newestSeedAt(crop.unlockLevel)
    const reis = profitOf(crop) / profitOf(steady)
    const time = crop.growMs / steady.growMs
    const xp = crop.xp / steady.xp
    return { time, reis, reisPerHour: reis / time, xp, xpPerHour: xp / time }
  }
  const ofRole = (role: CropSheet['role']) => CROPS.filter((crop) => crop.role === role)

  it('gives a fast crop more réis an hour and clearly less a harvest', () => {
    for (const crop of ofRole(CROP_ROLE.fast)) {
      const { time, reis, reisPerHour, xpPerHour: xpRate } = against(crop)
      expect(time, crop.id).toBeLessThanOrEqual(0.75)
      expect(reis, crop.id).toBeLessThanOrEqual(0.85)
      expect(reisPerHour, crop.id).toBeGreaterThanOrEqual(1.05)
      expect(reisPerHour, crop.id).toBeLessThanOrEqual(1.2)
      expect(xpRate, crop.id).toBeLessThanOrEqual(1.1)
    }
  })

  it('gives a réis crop more réis for a little less XP, in the time of the ladder’s seed', () => {
    const ladderEnd = STEADY_CROPS.at(-1)!.unlockLevel
    for (const crop of ofRole(CROP_ROLE.reis)) {
      const { time, reis, xp } = against(crop)
      // Past the ladder no new seed of it sets the time, and each has to climb over the stars of the one before it.
      const pastLadder = crop.unlockLevel > ladderEnd
      expect(time, crop.id).toBeGreaterThanOrEqual(0.9)
      expect(time, crop.id).toBeLessThanOrEqual(pastLadder ? 1.25 : 1.05)
      expect(reis, crop.id).toBeGreaterThanOrEqual(1.08)
      expect(reis, crop.id).toBeLessThanOrEqual(pastLadder ? 1.5 : 1.25)
      expect(xp, crop.id).toBeGreaterThanOrEqual(0.9)
    }
  })

  it('gives an XP crop a little more XP for fewer réis, in the time of the ladder’s seed', () => {
    const ladderTopXp = STEADY_CROPS.at(-1)!.xp
    for (const crop of ofRole(CROP_ROLE.xp)) {
      const { time, reis, xp } = against(crop)
      expect(time, crop.id).toBeGreaterThanOrEqual(0.85)
      expect(time, crop.id).toBeLessThanOrEqual(1.05)
      expect(xp, crop.id).toBeGreaterThan(1.05)
      // From the tomato on the ladder gives no more XP, and each has to give a little more than the one before it.
      expect(xp, crop.id).toBeLessThanOrEqual(newestSeedAt(crop.unlockLevel).xp === ladderTopXp ? 1.22 : 1.15)
      expect(reis, crop.id).toBeLessThanOrEqual(0.93)
    }
  })

  describe('a simple choice: balance, réis or XP (Lucas 2026-12-29)', () => {
    const STARS = Array.from({ length: MAX_QUALITY + 1 }, (_, stars) => stars)
    const reisRate = (stars: number, crop: CropSheet) => profitWith(stars, crop) / hoursOf(crop)
    const xpRate = (crop: CropSheet) => crop.xp / hoursOf(crop)

    it('names a kind for what no other seed open at its Nível gives as much of, a harvest', () => {
      const othersOpenAt = (crop: CropSheet) => seedsUnlockedAt(crop.unlockLevel).filter((other) => other !== crop)
      for (const crop of ofRole(CROP_ROLE.xp))
        for (const other of othersOpenAt(crop)) expect(crop.xp, `${crop.id} over ${other.id}`).toBeGreaterThan(other.xp)
      for (const crop of ofRole(CROP_ROLE.reis))
        for (const other of othersOpenAt(crop))
          for (const stars of STARS)
            expect(profitWith(stars, crop), `${crop.id} over ${other.id}, ${stars} stars`).toBeGreaterThan(
              profitWith(stars, other),
            )
    })

    it('keeps the balanced seed between the two that open with it or after it, a harvest and in the same time', () => {
      for (const balanced of STEADY_CROPS) {
        const openWith = (role: CropSheet['role']) =>
          ofRole(role).filter((crop) => newestSeedAt(crop.unlockLevel) === balanced)
        for (const forReis of openWith(CROP_ROLE.reis)) {
          expect(forReis.xp, forReis.id).toBeLessThan(balanced.xp)
          expect(xpRate(forReis), forReis.id).toBeLessThan(xpRate(balanced))
        }
        for (const forXp of openWith(CROP_ROLE.xp))
          for (const stars of STARS) {
            expect(profitWith(stars, forXp), `${forXp.id}, ${stars} stars`).toBeLessThan(profitWith(stars, balanced))
            expect(reisRate(stars, forXp), `${forXp.id}, ${stars} stars`).toBeLessThan(reisRate(stars, balanced))
          }
      }
    })

    it('keeps each name true in the same time too, until the ladder brings its next seed', () => {
      const { fast, reis, xp } = CROP_ROLE
      const newest = (role: CropSheet['role'], level: number) =>
        seedsUnlockedAt(level)
          .filter((crop) => crop.role === role)
          .slice(-1)
      for (let level = 1; level <= CROPS.at(-1)!.unlockLevel; level++) {
        const balanced = newestSeedAt(level)
        const isOfNow = (crop: CropSheet) => crop.unlockLevel >= balanced.unlockLevel
        for (const crop of newest(reis, level).filter(isOfNow))
          for (const other of [balanced, ...newest(fast, level), ...newest(xp, level)])
            for (const stars of STARS)
              expect(
                reisRate(stars, crop),
                `Nível ${level}, ${crop.id} over ${other.id}, ${stars} stars`,
              ).toBeGreaterThanOrEqual(reisRate(stars, other))
        for (const crop of newest(xp, level).filter(isOfNow))
          for (const other of [balanced, ...newest(fast, level), ...newest(reis, level)])
            expect(xpRate(crop), `Nível ${level}, ${crop.id} over ${other.id}`).toBeGreaterThan(xpRate(other))
      }
    })
  })

  it('opens each réis crop ahead of the older ones, whose Níveis bring them more stars', () => {
    const ROLLS = 1000
    /** The réis a well watered harvest leaves at a Nível, over every roll of the stars. */
    const averageProfit = (crop: CropSheet, level: number) => {
      const levelsAbove = level - crop.unlockLevel
      const prices = Array.from({ length: ROLLS }, (_, i) =>
        priceAtQuality(
          crop.sellPrice,
          rollQuality({ care: 1, levelsAbove }, () => (i + 0.5) / ROLLS),
        ),
      )
      return (prices.reduce((sum, price) => sum + price, 0) / ROLLS) * crop.units - crop.seedPrice
    }
    for (const crop of ofRole(CROP_ROLE.reis)) {
      const older = ofRole(CROP_ROLE.reis).filter((other) => other.unlockLevel < crop.unlockLevel)
      for (const other of older)
        expect(averageProfit(crop, crop.unlockLevel), `${crop.id} over ${other.id}`).toBeGreaterThan(
          averageProfit(other, crop.unlockLevel),
        )
    }
  })

  it('keeps each worth planting for three Níveis: until then none gives as much réis and XP in as little time', () => {
    // Below, a Nível passes in hours and most bring a better seed.
    const FROM_LEVEL = 16
    for (const crop of CROPS.filter((c) => c.role !== CROP_ROLE.steady && c.unlockLevel >= FROM_LEVEL)) {
      const better = CROPS.filter(
        (other) =>
          other !== crop &&
          other.unlockLevel < crop.unlockLevel + 3 &&
          profitOf(other) >= profitOf(crop) &&
          other.xp >= crop.xp &&
          other.growMs <= crop.growMs,
      )
      expect(
        better.map(({ id }) => id),
        crop.id,
      ).toEqual([])
    }
  })

  it('opens at most three of them at a Nível', () => {
    const opened = new Map<number, number>()
    for (const { role, unlockLevel } of CROPS)
      if (role !== CROP_ROLE.steady) opened.set(unlockLevel, (opened.get(unlockLevel) ?? 0) + 1)
    expect(Math.max(...opened.values())).toBeLessThanOrEqual(3)
  })
})

describe('crop stages', () => {
  it('every crop has a seed stage, growing stages and a ripe stage', () => {
    for (const crop of CROPS) expect(crop.stages.length).toBeGreaterThanOrEqual(3)
  })
})
