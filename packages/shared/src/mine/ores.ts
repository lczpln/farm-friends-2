import { MATERIAL_ID } from '../items/materials'
import { MINE_ORE, type MineOre } from './constants'

/** Item ids of the ores and gems the mine gives (also their atelier icon ids). */
export const ORE_ITEM_ID = {
  copper: 'minerio-cobre',
  silver: 'minerio-prata',
  gold: 'minerio-ouro',
  amethyst: 'gema-ametista',
  topaz: 'gema-topazio',
  diamond: 'gema-diamante',
} as const

export const ORE_ITEM_IDS: readonly string[] = Object.values(ORE_ITEM_ID)

/**
 * Copper and silver ore sell too (Lucas 2026-12-27). Copper pays a little more per energy than plain stone with every
 * pickaxe, and both stay far under the garden, so they never compete with it (orePrice.test.ts).
 */
export const COPPER_ORE_SELL_PRICE = 15
export const SILVER_ORE_SELL_PRICE = 50

/**
 * Gold ore sells since the beta (owner 2026-12-17, #181): it opens at Nível 22 with the prata pickaxe and nothing spends
 * gold before the gold tools at Nível 35, so `minerio-ouro` sells well. Rule: from Nível 22 to 35 a mine trip for gold pays fewer réis per energy than a
 * plain harvest of the newest seed (`newestSeedReisPerEnergy`), so the garden stays the main income
 * (orePrice.ts, orePrice.test.ts check it at Nível 22, 26, 30 and 35).
 */
export const GOLD_ORE_SELL_PRICE = 2_000

/**
 * The gems (Lucas 2026-12-26) are for selling; the diamond also makes the forge's last tools (Lucas 2026-12-27) and the
 * amethyst the gate's crystal lantern (`village/forgeCraft`, 2026-12-29). Same rule as gold: the best rock of each pays less per energy
 * than a harvest of the newest seed at the Nível its pickaxe opens (orePrice.test.ts).
 */
export const GEM_SELL_PRICE = { amethyst: 2_400, topaz: 3_600, diamond: 8_000 } as const

/** Danilo's price of each ore and gem. */
export const ORE_SELL_PRICE: Readonly<Record<string, number>> = {
  [ORE_ITEM_ID.copper]: COPPER_ORE_SELL_PRICE,
  [ORE_ITEM_ID.silver]: SILVER_ORE_SELL_PRICE,
  [ORE_ITEM_ID.gold]: GOLD_ORE_SELL_PRICE,
  [ORE_ITEM_ID.amethyst]: GEM_SELL_PRICE.amethyst,
  [ORE_ITEM_ID.topaz]: GEM_SELL_PRICE.topaz,
  [ORE_ITEM_ID.diamond]: GEM_SELL_PRICE.diamond,
}

/** pt-BR names shown to the player. */
export const ORE_ITEM_NAMES: Readonly<Record<string, string>> = {
  [ORE_ITEM_ID.copper]: 'Minério de cobre',
  [ORE_ITEM_ID.silver]: 'Minério de prata',
  [ORE_ITEM_ID.gold]: 'Minério de ouro',
  [ORE_ITEM_ID.amethyst]: 'Ametista',
  [ORE_ITEM_ID.topaz]: 'Topázio imperial',
  [ORE_ITEM_ID.diamond]: 'Diamante',
}

/** The item a broken rock of this ore puts in the bag: stone is the farm's own stone, the rest are ores. */
export function itemOfOre(ore: MineOre): string {
  return ore === MINE_ORE.stone ? MATERIAL_ID.pedra : ORE_ITEM_ID[ore]
}
