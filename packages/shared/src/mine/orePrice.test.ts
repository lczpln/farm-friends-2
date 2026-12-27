import { describe, expect, it } from 'vitest'
import { FORGE_UPGRADES } from '../constants/tools'
import { isSellableItem, itemInfo } from '../items/catalogue'
import { dayIncomeAt } from '../progress/dayIncome'
import { newestSeedReisPerEnergy } from '../progress/sideWork'
import { MINE_BANDS, MINE_ORE, MINE_ORE_MIN_PICKAXE_TIER, PICKAXE_TIER_LEVEL } from './constants'
import { bandIncome, GOLD_SELL_LEVELS, oreReisPerEnergy } from './orePrice'
import { GEM_SELL_PRICE, GOLD_ORE_SELL_PRICE, ORE_ITEM_ID } from './ores'

const PRATA = 2
const OURO = 3
const DIAMANTE = 4
/** From the prata pickaxe (Nível 22), which opens the first ore that sells, to the last seed's. */
const LEVELS = [22, 26, 30, 35, 41, 50]
const SOLD = [MINE_ORE.gold, MINE_ORE.amethyst, MINE_ORE.topaz, MINE_ORE.diamond]

describe('prices of the ores that sell (#181, Lucas 2026-12-26)', () => {
  it('pays less per energy than the newest seed, even for the best rock, with every pickaxe that opens it', () => {
    for (const ore of SOLD) {
      for (const tier of [PRATA, OURO, DIAMANTE].filter((t) => t >= MINE_ORE_MIN_PICKAXE_TIER[ore])) {
        for (const level of LEVELS.filter((l) => l >= PICKAXE_TIER_LEVEL[tier]!)) {
          expect(oreReisPerEnergy(ore, tier), `${ore}, pickaxe ${tier}, Nível ${level}`).toBeLessThan(
            newestSeedReisPerEnergy(level),
          )
        }
      }
    }
  })

  it('pays more for the rarer gem, so going deeper is worth it', () => {
    const prices = SOLD.map((ore) => itemInfo(ORE_ITEM_ID[ore])!.sellPrice)
    expect(prices).toEqual([GOLD_ORE_SELL_PRICE, GEM_SELL_PRICE.amethyst, GEM_SELL_PRICE.topaz, GEM_SELL_PRICE.diamond])
    expect([...prices].sort((a, b) => a - b)).toEqual(prices)
    for (const tier of [PRATA, OURO]) {
      const income = Array.from({ length: MINE_BANDS }, (_, band) => bandIncome(band, tier).reis)
      if (tier === OURO) expect([...income].sort((a, b) => a - b)).toEqual(income)
    }
  })

  it('keeps a band cleared alone at most a third of a casual day, and mines slower than the garden pays', () => {
    for (const [tier, level] of [
      [PRATA, PICKAXE_TIER_LEVEL[PRATA]!],
      [PRATA, 30],
      [OURO, PICKAXE_TIER_LEVEL[OURO]!],
      [DIAMANTE, PICKAXE_TIER_LEVEL[DIAMANTE]!],
    ] as const) {
      for (let band = 0; band < MINE_BANDS; band++) {
        const { reis, energy } = bandIncome(band, tier)
        expect(reis / dayIncomeAt(level), `band ${band}, Nível ${level}`).toBeLessThan(1 / 3)
        expect(reis / energy, `band ${band}, Nível ${level}`).toBeLessThan(newestSeedReisPerEnergy(level) / 2)
      }
    }
  })

  it('sells gold from the prata pickaxe, which opens it, to the gold tools', () => {
    expect(FORGE_UPGRADES.picareta[1]!.level).toBe(GOLD_SELL_LEVELS.from)
    expect(Math.min(...Object.values(FORGE_UPGRADES).map((tiers) => tiers[2]!.level))).toBe(GOLD_SELL_LEVELS.to)
  })

  it('sells gold ore and gems, and keeps copper and silver ore unsold', () => {
    for (const ore of SOLD) expect(isSellableItem(ORE_ITEM_ID[ore]), ore).toBe(true)
    expect(isSellableItem(ORE_ITEM_ID.copper)).toBe(false)
    expect(isSellableItem(ORE_ITEM_ID.silver)).toBe(false)
  })
})
