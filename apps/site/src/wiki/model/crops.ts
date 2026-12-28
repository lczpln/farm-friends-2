/** The crop cards' data: every field is read from the crop ladder and the watering rules, never typed here. */
import {
  CROPS,
  HOUR_MS,
  REWATER_BELOW_SHARE,
  WET_FLOOR_MS,
  WET_MAX_MS,
  type CropClimate,
  type CropRole,
  type WaterNeed,
} from '@ff2/shared'

export interface CropCard {
  id: string
  name: string
  role: CropRole
  seedId: string
  level: number
  growMs: number
  seedPrice: number
  sellPrice: number
  units: number
  xp: number
  water: WaterNeed
  climate: CropClimate
  /** Sale value of one harvest at quality Comum. */
  harvestValue: number
  /** Harvest value minus the seed. */
  profit: number
  profitPerHour: number
  xpPerHour: number
}

export type CropOrder = 'level' | 'hour' | 'harvest' | 'xp'

export function cropCards(): CropCard[] {
  return CROPS.map((crop) => {
    const harvestValue = crop.sellPrice * crop.units
    const profit = harvestValue - crop.seedPrice
    const hours = crop.growMs / HOUR_MS
    return {
      id: crop.id,
      name: crop.name,
      role: crop.role,
      seedId: crop.seedId,
      level: crop.unlockLevel,
      growMs: crop.growMs,
      seedPrice: crop.seedPrice,
      sellPrice: crop.sellPrice,
      units: crop.units,
      xp: crop.xp,
      water: crop.water,
      climate: crop.climate,
      harvestValue,
      profit,
      profitPerHour: profit / hours,
      xpPerHour: crop.xp / hours,
    }
  })
}

const BY: Record<CropOrder, (card: CropCard) => number> = {
  level: (card) => card.level,
  hour: (card) => -card.profitPerHour,
  harvest: (card) => -card.profit,
  xp: (card) => -card.xp,
}

/** The cards in the chosen order; equal values keep the ladder's order. */
export function sortCrops(cards: readonly CropCard[], order: CropOrder): CropCard[] {
  const key = BY[order]
  return cards
    .map((card, index) => ({ card, index }))
    .sort((a, b) => key(a.card) - key(b.card) || a.index - b.index)
    .map(({ card }) => card)
}

/** How long a watering keeps a plot wet (#302): never less than the floor, the weather stretches it up to the max. */
export const wateringFacts = {
  floorMs: WET_FLOOR_MS,
  maxMs: WET_MAX_MS,
  rewaterBelowShare: REWATER_BELOW_SHARE,
} as const
