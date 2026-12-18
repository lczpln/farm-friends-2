import { MATERIAL_ID } from '../items/materials'
import { MINE_ORE, type MineOre } from './constants'

/** Item ids of the ores the mine gives (also their atelier icon ids; the art comes with #188). */
export const ORE_ITEM_ID = {
  copper: 'minerio-cobre',
  silver: 'minerio-prata',
  gold: 'minerio-ouro',
} as const

export const ORE_ITEM_IDS: readonly string[] = Object.values(ORE_ITEM_ID)

/**
 * Gold ore sells in the beta (owner 2026-12-17, #181): it opens at Nível 22 with the prata pickaxe and nothing spends
 * gold before the gold tools at Nível 35, so `minerio-ouro` sells well at the village. Copper and silver ore stay
 * unsold (they go to bars, #173). Rule: from Nível 22 to 35 a mine trip for gold pays fewer réis per energy than a
 * plain harvest of the newest seed (`newestSeedReisPerEnergy`), so the garden stays the main income
 * (goldPrice.ts, goldPrice.test.ts check it at Nível 22, 26, 30 and 35).
 */
export const GOLD_ORE_SELL_PRICE = 2_000

/** Danilo's price of each ore: only gold sells in the beta. */
export const ORE_SELL_PRICE: Readonly<Record<string, number>> = {
  [ORE_ITEM_ID.copper]: 0,
  [ORE_ITEM_ID.silver]: 0,
  [ORE_ITEM_ID.gold]: GOLD_ORE_SELL_PRICE,
}

/** pt-BR names shown to the player. */
export const ORE_ITEM_NAMES: Readonly<Record<string, string>> = {
  [ORE_ITEM_ID.copper]: 'Minério de cobre',
  [ORE_ITEM_ID.silver]: 'Minério de prata',
  [ORE_ITEM_ID.gold]: 'Minério de ouro',
}

/** The item a broken rock of this ore puts in the bag: stone is the farm's own stone, the rest are ores. */
export function itemOfOre(ore: MineOre): string {
  return ore === MINE_ORE.stone ? MATERIAL_ID.pedra : ORE_ITEM_ID[ore]
}
