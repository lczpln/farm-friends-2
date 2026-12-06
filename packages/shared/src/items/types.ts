/**
 * Items a player can hold. Item ids are also the atelier icon ids (export icones/icones.json), so the inventory
 * draws an item by its id. A crop's world piece shares the crop's id (art/pieces/<id>.json).
 */
export const ITEM_KIND = {
  seed: 'seed',
  crop: 'crop',
} as const
export type ItemKind = (typeof ITEM_KIND)[keyof typeof ITEM_KIND]

/** How thirsty a crop is (crops-balance.md): a watering lasts longer for low-water crops. */
export const WATER_NEED = { low: 'low', medium: 'medium', high: 'high' } as const
export type WaterNeed = (typeof WATER_NEED)[keyof typeof WATER_NEED]

/** A crop of the ladder: what it costs, how long it grows, what it gives. Prices are base (quality 0). */
export interface CropSheet {
  /** Harvest item id, world piece id and icon id, e.g. "milho". */
  id: string
  /** Seed item id, e.g. "semente-milho". */
  seedId: string
  /** pt-BR name shown to the player. */
  name: string
  /** Wet time the crop needs from seed to ripe. */
  growMs: number
  /** Farm level (Nível) that unlocks the seed. */
  unlockLevel: number
  seedPrice: number
  sellPrice: number
  /** Units picked per harvest. */
  units: number
  /** Farm XP per harvest. */
  xp: number
  water: WaterNeed
  /** Growth stage names, seed first and ripe last (atelier frames `<id>_<stage>`). */
  stages: readonly string[]
}

export interface ItemInfo {
  id: string
  kind: ItemKind
  name: string
  /** The crop this item belongs to (the seed's crop, or the crop itself). */
  cropId: string
  /** What the shop pays per unit at quality 0. Seeds are not bought back. */
  sellPrice: number
}
