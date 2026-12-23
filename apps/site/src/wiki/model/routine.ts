/** The hours at which the day turns something, and what the first day starts with. */
import {
  BICA_HOUR,
  CROPS,
  STARTER_SEEDS,
  VILLAGE_CLOSE_MINUTE,
  VILLAGE_OPEN_MINUTE,
  HOUR_MS,
  MINUTE_MS,
} from '@ff2/shared'

const MINUTES_PER_HOUR = HOUR_MS / MINUTE_MS

export const DAY_HOURS = {
  midnight: 0,
  morning: VILLAGE_OPEN_MINUTE / MINUTES_PER_HOUR,
  evening: VILLAGE_CLOSE_MINUTE / MINUTES_PER_HOUR,
} as const
export type RoutineTime = keyof typeof DAY_HOURS

export const spoutHour = BICA_HOUR

/** The starting seeds as [crop, quantity]. */
export const starterSeeds = (): { name: string; qty: number }[] =>
  Object.entries(STARTER_SEEDS).map(([seedId, qty]) => ({
    name: CROPS.find((crop) => crop.seedId === seedId)?.name ?? seedId,
    qty,
  }))

/** The quickest crop a new player can plant. */
export const firstCrop = CROPS.filter((crop) => crop.unlockLevel <= 1).reduce((a, b) => (b.growMs < a.growMs ? b : a))
