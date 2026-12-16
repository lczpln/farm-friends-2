import { MATERIAL_ID } from '../items/materials'
import { MINE_ORE, type MineOre } from './constants'

/** Item ids of the ores the mine gives (also their atelier icon ids; the art comes with #188). */
export const ORE_ITEM_ID = {
  copper: 'minerio-cobre',
  silver: 'minerio-prata',
  gold: 'minerio-ouro',
} as const

export const ORE_ITEM_IDS: readonly string[] = Object.values(ORE_ITEM_ID)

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
