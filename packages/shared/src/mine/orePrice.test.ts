import { describe, expect, it } from 'vitest'
import { FORGE_UPGRADES } from '../constants/tools'
import { isSellableItem, itemInfo } from '../items/catalogue'
import { dayIncomeAt } from '../progress/dayIncome'
import { newestSeedReisPerEnergy } from '../progress/sideWork'
import {
  hitsToBreak,
  MINE_BANDS,
  MINE_OPEN_LEVEL,
  MINE_ORE,
  MINE_ORE_MIN_PICKAXE_TIER,
  MINE_ROCK_SIZE,
  PICKAXE_TIER_LEVEL,
  yieldOfRock,
  type MineOre,
} from './constants'
import { bandIncome, GOLD_SELL_LEVELS, oreReisPerEnergy, soldAsBar, soldRaw } from './orePrice'
import { MATERIAL_ID } from '../items/materials'
import { BAR_ITEM_IDS } from '../items/bars'
import { BAR_OF_ORE, SMELT, smeltPrice } from '../village/smelt'
import { ORE_ITEM_ID } from './ores'

const FERRO = 0
const COBRE = 1
const PRATA = 2
const OURO = 3
const DIAMANTE = 4
const TIERS = [FERRO, COBRE, PRATA, OURO, DIAMANTE]
/** From the mine's opening to the last pickaxe. */
const LEVELS = [MINE_OPEN_LEVEL, 7, 10, 16, 22, 26, 30, 35, 41, 50]
const SOLD = [MINE_ORE.copper, MINE_ORE.silver, MINE_ORE.gold, MINE_ORE.amethyst, MINE_ORE.topaz, MINE_ORE.diamond]
const levelOf = (tier: number) => PICKAXE_TIER_LEVEL[tier] ?? MINE_OPEN_LEVEL
/** The most a band sold as bars may be of a casual day: the fee's gain passes the third by a little, on Nível 22 only. */
const BARS_DAY_SHARE = 0.36

describe('prices of the ores that sell (#181, Lucas 2026-12-26)', () => {
  it('pays less per energy than the newest seed, even for the best rock, with every pickaxe that opens it', () => {
    for (const ore of SOLD) {
      for (const tier of TIERS.filter((t) => t >= MINE_ORE_MIN_PICKAXE_TIER[ore])) {
        for (const level of LEVELS.filter((l) => l >= levelOf(tier))) {
          for (const worth of [soldRaw, soldAsBar]) {
            expect(oreReisPerEnergy(ore, tier, worth), `${ore}, pickaxe ${tier}, Nível ${level}`).toBeLessThan(
              newestSeedReisPerEnergy(level),
            )
          }
        }
      }
    }
  })

  it('pays more for any ore than for plain stone, with every pickaxe (Lucas 2026-12-27)', () => {
    const stone = itemInfo(MATERIAL_ID.pedra)!.sellPrice
    for (const ore of SOLD) {
      for (const tier of TIERS.filter((t) => t >= MINE_ORE_MIN_PICKAXE_TIER[ore])) {
        for (const size of Object.values(MINE_ROCK_SIZE)) {
          const perHit = (what: MineOre, price: number) => {
            const rock = { ore: what, size }
            const { min, max } = yieldOfRock(rock)
            return (price * (min + max)) / 2 / hitsToBreak(rock, tier)
          }
          expect(perHit(ore, soldRaw(ore)), `${ore}, pickaxe ${tier}`).toBeGreaterThan(perHit(MINE_ORE.stone, stone))
        }
      }
    }
  })

  it('never loses réis by smelting, and gains little: the ore, the fee and up to a tenth more', () => {
    for (const [oreId, barId] of Object.entries(BAR_OF_ORE)) {
      const cost = SMELT.oresPerBar * itemInfo(oreId)!.sellPrice + smeltPrice(oreId, 1)
      expect(itemInfo(barId)!.sellPrice, barId).toBeGreaterThan(cost)
      expect(itemInfo(barId)!.sellPrice, barId).toBeLessThanOrEqual(cost * 1.1)
    }
  })

  it('pays more for the rarer ore, so going deeper is worth it', () => {
    const prices = SOLD.map((ore) => itemInfo(ORE_ITEM_ID[ore])!.sellPrice)
    expect([...prices].sort((a, b) => a - b)).toEqual(prices)
    for (const tier of [PRATA, OURO]) {
      const income = Array.from({ length: MINE_BANDS }, (_, band) => bandIncome(band, tier).reis)
      if (tier === OURO) expect([...income].sort((a, b) => a - b)).toEqual(income)
    }
  })

  it('keeps a band cleared alone at most a third of a casual day, and mines slower than the garden pays', () => {
    for (const [tier, level] of [
      [FERRO, 7],
      [COBRE, 11],
      [PRATA, PICKAXE_TIER_LEVEL[PRATA]!],
      [PRATA, 30],
      [OURO, PICKAXE_TIER_LEVEL[OURO]!],
      [DIAMANTE, PICKAXE_TIER_LEVEL[DIAMANTE]!],
    ] as const) {
      for (let band = 0; band < MINE_BANDS; band++) {
        const { reis, energy } = bandIncome(band, tier)
        const bars = bandIncome(band, tier, soldAsBar).reis
        expect(bars / dayIncomeAt(level), `band ${band} in bars, Nível ${level}`).toBeLessThan(BARS_DAY_SHARE)
        expect(reis / dayIncomeAt(level), `band ${band}, Nível ${level}`).toBeLessThan(1 / 3)
        expect(reis / energy, `band ${band}, Nível ${level}`).toBeLessThan(newestSeedReisPerEnergy(level) / 2)
      }
    }
  })

  it('sells gold from the prata pickaxe, which opens it, to the gold tools', () => {
    expect(FORGE_UPGRADES.picareta[1]!.level).toBe(GOLD_SELL_LEVELS.from)
    expect(Math.min(...Object.values(FORGE_UPGRADES).map((tiers) => tiers[2]!.level))).toBe(GOLD_SELL_LEVELS.to)
  })

  it('sells every ore, gem and bar', () => {
    for (const id of [...Object.values(ORE_ITEM_ID), ...BAR_ITEM_IDS]) expect(isSellableItem(id), id).toBe(true)
  })
})
