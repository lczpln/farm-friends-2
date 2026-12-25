/** Selling, orders, gifts, donations, the village and the bag, read from the village and economy rules. */
import {
  CHEST_STEPS,
  dailyCrateCandidates,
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
  VILLAGE_CLOSE_MINUTE,
  VILLAGE_GOALS,
  VILLAGE_NPCS,
  VILLAGE_OPEN_MINUTE,
  HOUR_MS,
  MINUTE_MS,
  type VillageNpcId,
} from '@ff2/shared'
import { FIRST_LEVEL, LAST_LEVEL } from '../constants'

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
  bag: INVENTORY,
} as const

/** The Baú's slots: the ones it starts with, then each step paid (#409). */
export function chestRows(): { level: number; slots: number; price: number }[] {
  return [{ level: FIRST_LEVEL, slots: INVENTORY.chestSlots, price: 0 }, ...CHEST_STEPS]
}

/** The first Nível at which an order for wood, stone or fish also gives a rare seed. */
export function rareSeedLevel(): number {
  let level = FIRST_LEVEL
  while (dailyCrateCandidates(level).length === 0 && level < LAST_LEVEL) level++
  return level
}

export const npcRows = (): { id: VillageNpcId; name: string }[] =>
  (Object.keys(VILLAGE_NPCS) as VillageNpcId[]).map((id) => ({ id, name: VILLAGE_NPCS[id].name }))
