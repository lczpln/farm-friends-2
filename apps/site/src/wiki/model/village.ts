/** Selling, orders, gifts, donations, the village and the bag, read from the village and economy rules. */
import {
  DONATION_AMOUNTS,
  GIFT,
  GOLDEN_BOOK,
  INVENTORY,
  ORDERS,
  REPUTATION_DRIFT,
  REPUTATION_MAX,
  REPUTATION_PERKS,
  REPUTATION_POINTS,
  REPUTATION_TITLE,
  SECOND_MS,
  SEED_CRATE,
  STALL_PRICE_RATIO,
  STARTER_SEEDS,
  STARTING_REIS,
  VILLAGE_CLOSE_MINUTE,
  VILLAGE_GOALS,
  VILLAGE_NPCS,
  VILLAGE_OPEN_MINUTE,
  WALK_SPEED_TILES_PER_SECOND,
  CROPS,
  HOUR_MS,
  MINUTE_MS,
  type VillageNpcId,
} from '@ff2/shared'

const MINUTES_PER_HOUR = HOUR_MS / MINUTE_MS

export const villageFacts = {
  openHour: VILLAGE_OPEN_MINUTE / MINUTES_PER_HOUR,
  closeHour: VILLAGE_CLOSE_MINUTE / MINUTES_PER_HOUR,
  stallRatio: STALL_PRICE_RATIO,
  orders: ORDERS,
  reputation: {
    max: REPUTATION_MAX,
    points: REPUTATION_POINTS,
    title: REPUTATION_TITLE,
    drift: { slowest: REPUTATION_DRIFT.at(0)!.points, fastest: REPUTATION_DRIFT.at(-1)!.points },
    shopDiscount: REPUTATION_PERKS.shopDiscount,
    orderBonus: REPUTATION_PERKS.orderBonus,
    theftSeconds: REPUTATION_PERKS.theftFastestMs / SECOND_MS,
    stallRatio: STALL_PRICE_RATIO + REPUTATION_PERKS.stallRatio,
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
