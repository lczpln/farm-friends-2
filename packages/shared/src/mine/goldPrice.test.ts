import { describe, expect, it } from 'vitest'
import { isSellableItem, itemInfo } from '../items/catalogue'
import { FORGE_UPGRADES } from '../constants/tools'
import { newestSeedReisPerEnergy } from '../progress/sideWork'
import { GOLD_SELL_LEVELS, goldReisPerEnergy } from './goldPrice'
import { GOLD_ORE_SELL_PRICE, ORE_ITEM_ID } from './ores'

describe('gold ore price (#181)', () => {
  it('pays less per energy than the newest seed at Nível 22, 26, 30 and 35', () => {
    const prata = 2
    for (const level of [22, 26, 30, 35]) {
      expect(goldReisPerEnergy(prata), `Nível ${level}`).toBeLessThan(newestSeedReisPerEnergy(level))
    }
    const ouro = 3
    const ouroLevel = FORGE_UPGRADES.picareta[2]!.level
    expect(goldReisPerEnergy(ouro)).toBeLessThan(newestSeedReisPerEnergy(ouroLevel))
  })

  it('sells from the prata pickaxe, which opens gold, to the gold tools', () => {
    expect(FORGE_UPGRADES.picareta[1]!.level).toBe(GOLD_SELL_LEVELS.from)
    expect(Math.min(...Object.values(FORGE_UPGRADES).map((tiers) => tiers[2]!.level))).toBe(GOLD_SELL_LEVELS.to)
  })

  it('sells gold ore at its price and keeps copper and silver ore unsold', () => {
    expect(isSellableItem(ORE_ITEM_ID.gold)).toBe(true)
    expect(itemInfo(ORE_ITEM_ID.gold)?.sellPrice).toBe(GOLD_ORE_SELL_PRICE)
    expect(isSellableItem(ORE_ITEM_ID.copper)).toBe(false)
    expect(isSellableItem(ORE_ITEM_ID.silver)).toBe(false)
  })
})
