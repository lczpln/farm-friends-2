/** Selling, orders, theft, gifts, donations, the village and the bag, read from the village and economy rules. */
import {
  DONATION_AMOUNTS,
  GARDEN_START,
  GIFT,
  GOLDEN_BOOK,
  INVENTORY,
  ORDERS,
  SEED_CRATE,
  STALL_PRICE_RATIO,
  STARTER_SEEDS,
  STARTING_REIS,
  THEFT,
  VILLAGE_CLOSE_MINUTE,
  VILLAGE_GOALS,
  VILLAGE_NPCS,
  VILLAGE_OPEN_MINUTE,
  WALK_SPEED_TILES_PER_SECOND,
  CROPS,
  HOUR_MS,
  MINUTE_MS,
  SECOND_MS,
  type VillageNpcId,
} from '@ff2/shared'

const MINUTES_PER_HOUR = HOUR_MS / MINUTE_MS

export const villageFacts = {
  openHour: VILLAGE_OPEN_MINUTE / MINUTES_PER_HOUR,
  closeHour: VILLAGE_CLOSE_MINUTE / MINUTES_PER_HOUR,
  stallRatio: STALL_PRICE_RATIO,
  orders: ORDERS,
  theft: {
    ...THEFT,
    takeSeconds: THEFT.takeMs / SECOND_MS,
    /** A worked example of a farm's ceiling: the starting garden. */
    startPlots: GARDEN_START.cols * GARDEN_START.rows,
    startLimit: Math.floor(GARDEN_START.cols * GARDEN_START.rows * THEFT.victimShare),
  },
  giftsPerDay: GIFT.perSenderDay,
  donationAmounts: DONATION_AMOUNTS,
  goals: VILLAGE_GOALS,
  goldenBook: GOLDEN_BOOK,
  crate: SEED_CRATE,
  startReis: STARTING_REIS,
  walkSpeed: WALK_SPEED_TILES_PER_SECOND,
  bag: INVENTORY,
} as const

/** The starting seeds as [crop name, quantity]. */
export const starterSeeds = (): { name: string; qty: number }[] =>
  Object.entries(STARTER_SEEDS).map(([seedId, qty]) => ({
    name: CROPS.find((crop) => crop.seedId === seedId)?.name ?? seedId,
    qty,
  }))

export const npcRows = (): { id: VillageNpcId; name: string }[] =>
  (Object.keys(VILLAGE_NPCS) as VillageNpcId[]).map((id) => ({ id, name: VILLAGE_NPCS[id].name }))
