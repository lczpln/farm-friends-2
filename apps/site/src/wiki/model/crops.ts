/** The crop cards' data: every field is read from the crop ladder and the watering rules, never typed here. */
import {
  CROP_ROLE,
  CROPS,
  HOUR_MS,
  REWATER_BELOW_SHARE,
  STEADY_CROPS,
  WET_FLOOR_MS,
  WET_MAX_MS,
  type CropClimate,
  type CropRole,
  type CropSheet,
  type WaterNeed,
} from '@ff2/shared'
import { pricesByStars } from './stars'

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
  /** What one whole harvest sells for with none, one, two and three stars, as the two profits below. */
  harvestValues: number[]
  /** The harvest's value minus the seed. */
  profits: number[]
  /** The profit for each hour of growing, for who harvests and plants again at once. */
  profitsPerHour: number[]
  /** Its profit without stars against the Mais réis seed that opens around it, and its XP against the Mais XP one: 1 is as much. */
  profitShare: number
  xpShare: number
}

export type CropOrder = 'level' | 'harvest' | 'xp'

const ROLES = Object.values(CROP_ROLE)
const valuesOf = (crop: CropSheet): number[] => pricesByStars(crop.sellPrice).map((price) => price * crop.units)
const profitsOf = (crop: CropSheet): number[] => valuesOf(crop).map((value) => value - crop.seedPrice)
const profitOf = (crop: CropSheet): number => profitsOf(crop)[0]!
const xpOf = (crop: CropSheet): number => crop.xp

/**
 * The seeds a player picks from around this one: the newest of each role as it opens, and what the other roles bring until
 * the ladder's next seed, as the one for réis may open a Nível after the balanced one.
 */
function choicesWith(crop: CropSheet): CropSheet[] {
  const next = STEADY_CROPS.find((seed) => seed.unlockLevel > crop.unlockLevel)
  const isChoice = (other: CropSheet): boolean =>
    other.unlockLevel <= crop.unlockLevel ||
    (next !== undefined && other.role !== crop.role && other.unlockLevel < next.unlockLevel)
  return ROLES.flatMap((role) => CROPS.filter((other) => other.role === role && isChoice(other)).slice(-1)).concat(crop)
}

/**
 * How much of the best choice a crop gives in one harvest, for the bars. Never by the hour: a quick Mais XP seed would seem to pay more
 * than the Mais réis one, which is only true for who harvests without a stop (Lucas 2026-12-29).
 *
 * Only the kind named after a bar fills it: while a balanced seed gives more than the last of that kind (the tomato, until
 * the yam opens), the next one to give more is the measure, or the card would read as another kind.
 */
function shareOfBest(crop: CropSheet, role: CropRole, of: (crop: CropSheet) => number): number {
  const best = choicesWith(crop).reduce((top, other) => (of(other) > of(top) ? other : top))
  const named = best.role === role ? best : CROPS.find((other) => other.role === role && of(other) > of(best))
  return of(crop) / of(named ?? best)
}

export function cropCards(): CropCard[] {
  return CROPS.map((crop) => {
    const profits = profitsOf(crop)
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
      harvestValues: valuesOf(crop),
      profits,
      profitsPerHour: profits.map((profit) => (profit * HOUR_MS) / crop.growMs),
      profitShare: shareOfBest(crop, CROP_ROLE.reis, profitOf),
      xpShare: shareOfBest(crop, CROP_ROLE.xp, xpOf),
    }
  })
}

const BY: Record<CropOrder, (card: CropCard) => number> = {
  level: (card) => card.level,
  harvest: (card) => -card.profits[0]!,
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
