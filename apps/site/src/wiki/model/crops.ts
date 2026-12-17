/** The crop cards' data: every field is read from the crop ladder and the watering rules, never typed here. */
import {
  CROPS,
  HOUR_MS,
  WATERING_LASTS_FACTOR,
  WATERING_LASTS_MS,
  wateringLastsMs,
  type CropClimate,
  type WaterNeed,
} from '@ff2/shared'

export interface CropCard {
  id: string
  name: string
  seedId: string
  level: number
  growMs: number
  seedPrice: number
  sellPrice: number
  units: number
  xp: number
  water: WaterNeed
  /** How long one watering keeps the plot wet for this crop. */
  wateringMs: number
  climate: CropClimate
  /** Sale value of one harvest at quality Comum. */
  harvestValue: number
  /** Harvest value minus the seed. */
  profit: number
  profitPerHour: number
}

export type CropOrder = 'level' | 'hour' | 'harvest'

export function cropCards(): CropCard[] {
  return CROPS.map((crop) => {
    const harvestValue = crop.sellPrice * crop.units
    const profit = harvestValue - crop.seedPrice
    return {
      id: crop.id,
      name: crop.name,
      seedId: crop.seedId,
      level: crop.unlockLevel,
      growMs: crop.growMs,
      seedPrice: crop.seedPrice,
      sellPrice: crop.sellPrice,
      units: crop.units,
      xp: crop.xp,
      water: crop.water,
      wateringMs: wateringLastsMs(crop),
      climate: crop.climate,
      harvestValue,
      profit,
      profitPerHour: profit / (crop.growMs / HOUR_MS),
    }
  })
}

const BY: Record<CropOrder, (card: CropCard) => number> = {
  level: (card) => card.level,
  hour: (card) => -card.profitPerHour,
  harvest: (card) => -card.profit,
}

/** The cards in the chosen order; equal values keep the ladder's order. */
export function sortCrops(cards: readonly CropCard[], order: CropOrder): CropCard[] {
  const key = BY[order]
  return cards
    .map((card, index) => ({ card, index }))
    .sort((a, b) => key(a.card) - key(b.card) || a.index - b.index)
    .map(({ card }) => card)
}

/** The watering table: one row per water need, with how long a watering lasts on it. */
export function wateringRows(): { water: WaterNeed; factor: number; lastsMs: number }[] {
  return (Object.keys(WATERING_LASTS_FACTOR) as WaterNeed[]).map((water) => ({
    water,
    factor: WATERING_LASTS_FACTOR[water],
    lastsMs: WATERING_LASTS_MS * WATERING_LASTS_FACTOR[water],
  }))
}
