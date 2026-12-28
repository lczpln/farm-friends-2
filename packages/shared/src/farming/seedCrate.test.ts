import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { countOf } from '../inventory/inventory'
import { CROPS } from '../items/crops'
import { CROP_ROLE } from '../items/types'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { FARM_REFUSAL } from './plots'
import {
  basicCrateSeeds,
  buyFromCrate,
  dailyCrateStock,
  drawDailyCrateSeeds,
  SEED_CRATE,
  settleSeedCrate,
} from './seedCrate'

/** 2026-12-06 22:00 in Brasília (01:00 UTC on the 7th). */
const EVENING = Date.UTC(2026, 11, 7, 1)
const HOUR = 3_600_000
/** 00:30 Brasília, the next day. */
const AFTER_MIDNIGHT = EVENING + 2.5 * HOUR

const seed = (crop: string) => `semente-${crop}`
/** Whether a seed is of the ladder, which the crate draws apart from the crops with a role. */
const steady = (id: string) => CROPS.find((c) => c.seedId === id)!.role === CROP_ROLE.steady
/** Dice that always pick the first of what is left. */
const first = () => 0

function doc(level: number, reis = 100_000) {
  const d = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('homem'),
    farm: { name: 'S', biome: 'rio', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 0, y: 0 },
    now: EVENING,
  })
  d.progress.level = level
  d.wallet.reis = reis
  return d
}

describe('seed crate: the selection by Nível', () => {
  it('always has the basic seeds the Nível unlocked, up to Nível 5', () => {
    expect(basicCrateSeeds(1).map((c) => c.id)).toEqual(['rabanete', 'alface'])
    const ladder = basicCrateSeeds(5).filter((c) => c.role === CROP_ROLE.steady)
    expect(ladder.map((c) => c.id)).toEqual(['rabanete', 'alface', 'feijao', 'couve', 'melancia'])
    expect(basicCrateSeeds(5)).toHaveLength(14)
    expect(basicCrateSeeds(40)).toEqual(basicCrateSeeds(5))
  })

  it("follows the ladder's table: none up to Nível 6, carrot at 7-8, carrot and peanut at 9-10, three from 11", () => {
    const ladder = (level: number) => drawDailyCrateSeeds(level, first).filter(steady)
    expect(ladder(6)).toEqual([])
    expect(ladder(7)).toEqual([seed('cenoura')])
    expect(ladder(8)).toEqual([seed('cenoura')])
    expect(ladder(9)).toEqual([seed('cenoura'), seed('amendoim')])
    expect(ladder(10)).toEqual([seed('cenoura'), seed('amendoim')])
    expect(ladder(11)).toEqual([seed('cenoura'), seed('amendoim'), seed('girassol')])
  })

  it('throws no dice without a choice', () => {
    const never = () => {
      throw new Error('no dice without a choice')
    }
    expect(drawDailyCrateSeeds(5, never)).toEqual([])
    expect(drawDailyCrateSeeds(6, never)).toEqual([seed('coentro'), seed('vagem')])
  })

  it('draws three of the ladder and three with a role above Nível 5 with the dice, in the order of the crops', () => {
    const last = drawDailyCrateSeeds(36, () => 0.99)
    expect(last.filter(steady)).toEqual([seed('milho-pipoca'), seed('cebola'), seed('algodao')])
    expect(last.filter((id) => !steady(id))).toEqual([seed('berinjela'), seed('soja'), seed('araruta')])
    for (let i = 0; i < 200; i++) {
      const pick = drawDailyCrateSeeds(25, Math.random)
      expect(new Set(pick).size).toBe(SEED_CRATE.dailyKinds + SEED_CRATE.dailyRoleKinds)
      expect(pick.filter(steady)).toHaveLength(SEED_CRATE.dailyKinds)
      const crops = pick.map((id) => CROPS.find((c) => c.seedId === id)!)
      expect(crops).toEqual(CROPS.filter((crop) => crops.includes(crop)))
      for (const crop of crops) {
        expect(crop.unlockLevel).toBeGreaterThan(SEED_CRATE.basicUpToLevel)
        expect(crop.unlockLevel).toBeLessThanOrEqual(25)
      }
    }
  })

  it('draws once per Brasília day, with the Nível of the draw, and changes only at midnight', () => {
    const d = doc(7)
    const ladder = () => Object.entries(d.seedCrate.stock).filter(([id]) => steady(id))
    expect(settleSeedCrate(d, EVENING, first)).toBe(true)
    expect(ladder()).toEqual([[seed('cenoura'), SEED_CRATE.dailyStock]])
    // Levelling up during the day changes nothing until midnight.
    d.progress.level = 9
    expect(settleSeedCrate(d, EVENING + HOUR, first)).toBe(false)
    expect(ladder()).toHaveLength(1)
    expect(settleSeedCrate(d, AFTER_MIDNIGHT, first)).toBe(true)
    expect(ladder()).toEqual([
      [seed('cenoura'), 20],
      [seed('amendoim'), 20],
    ])
  })

  it('shows no seeds of the day while the midnight draw is due', () => {
    const d = doc(9)
    settleSeedCrate(d, EVENING, first)
    expect(Object.keys(dailyCrateStock(d, EVENING)).filter(steady)).toHaveLength(2)
    expect(dailyCrateStock(d, AFTER_MIDNIGHT)).toEqual({})
  })
})

describe('seed crate: buying and stock', () => {
  it('sells the basic seeds at the village price, by day and by night, without limit', () => {
    const d = doc(5, 1_000)
    expect(buyFromCrate(d, seed('rabanete'), 100, EVENING, first)).toBeNull()
    expect(buyFromCrate(d, seed('rabanete'), 100, AFTER_MIDNIGHT + 12 * HOUR, first)).toBeNull()
    expect(countOf(d.inventory, seed('rabanete'))).toBeGreaterThanOrEqual(200)
    expect(d.wallet.reis).toBe(1_000 - 200 * 2)
  })

  it('keeps 20 of each seed of the day per day, refusing past what is left', () => {
    const d = doc(7)
    const price = CROPS.find((c) => c.id === 'cenoura')!.seedPrice
    expect(buyFromCrate(d, seed('cenoura'), 10, EVENING, first)).toBeNull()
    expect(buyFromCrate(d, seed('cenoura'), 8, EVENING, first)).toBeNull()
    expect(d.seedCrate.stock[seed('cenoura')]).toBe(2)
    expect(buyFromCrate(d, seed('cenoura'), 10, EVENING, first)).toBe(FARM_REFUSAL.soldOut)
    expect(buyFromCrate(d, seed('cenoura'), 2, EVENING, first)).toBeNull()
    expect(d.seedCrate.stock[seed('cenoura')]).toBe(0)
    expect(buyFromCrate(d, seed('cenoura'), 1, EVENING, first)).toBe(FARM_REFUSAL.soldOut)
    expect(d.wallet.reis).toBe(100_000 - 20 * price)
    // A new day, a full crate.
    expect(buyFromCrate(d, seed('cenoura'), 1, AFTER_MIDNIGHT, first)).toBeNull()
    expect(d.seedCrate.stock[seed('cenoura')]).toBe(19)
  })

  it('refuses seeds that are not in the crate today, and takes nothing when the purse is short', () => {
    const d = doc(9, 10)
    expect(buyFromCrate(d, seed('girassol'), 1, EVENING, first)).toBe(FARM_REFUSAL.notInCrate)
    expect(buyFromCrate(d, seed('cenoura'), 1, EVENING, first)).toBe(FARM_REFUSAL.notEnoughMoney)
    expect(d.seedCrate.stock[seed('cenoura')]).toBe(20)
    expect(buyFromCrate(d, seed('feijao'), 1, EVENING, first)).toBeNull()
    expect(buyFromCrate(doc(1), seed('feijao'), 1, EVENING, first)).toBe(FARM_REFUSAL.locked)
  })
})
