import { ORDERS_FEEL } from '../constants/orders'
import { FEEL, MONEY_FLIGHT } from '../constants/ui'
import type { CountTiming } from '../ui/kit/feel'
import { FlyingIcons } from '../ui/kit/FlyingIcons'

/** When each beat of a delivery plays, in ms from the server's answer. */
export interface DeliveryBeats {
  /** How many item icons fly to the ticket, and how many coins leave it. */
  items: number
  coins: number
  stamp: number
  tear: number
  coinsLeave: number
  /** The coin and the amount on the stub are gone with the last one. */
  coinsGone: number
  /** The XP lifts off the stub. */
  xpLeaves: number
  seedPops: number
  seedLeaves: number
  dropStub: number
  reply: number
  /** The réis roll while the coins land. */
  coinRoll: CountTiming
}

/** The items land, the stamp falls, the stub tears and pays out, the seed leaves, the stub drops, the NPC thanks. */
export function deliveryBeats(order: { qty: number; reis: number; withSeed: boolean }): DeliveryBeats {
  const { maxItemsFlying, stamp, tear, coins: pay, xp, seed, drop, reply } = ORDERS_FEEL
  const items = Math.min(order.qty, maxItemsFlying)
  const coins = Math.min(Math.max(1, order.reis), FEEL.maxCoinsFlying)
  const itemLandings = FlyingIcons.landings(items, MONEY_FLIGHT)
  const coinLandings = FlyingIcons.landings(coins, MONEY_FLIGHT)
  const stampAt = itemLandings.firstMs + itemLandings.spreadMs + stamp.afterItemsMs
  const tearAt = stampAt + stamp.ms + tear.afterStampMs
  const coinsLeave = tearAt + pay.afterTearMs
  return {
    items,
    coins,
    stamp: stampAt,
    tear: tearAt,
    coinsLeave,
    coinsGone: coinsLeave + coinLandings.spreadMs,
    xpLeaves: coinsLeave + coinLandings.spreadMs + xp.afterCoinsMs,
    seedPops: coinsLeave + seed.popMs,
    seedLeaves: coinsLeave + seed.leaveMs,
    dropStub: coinsLeave + (order.withSeed ? drop.withSeedMs : drop.ms),
    reply: coinsLeave + (order.withSeed ? reply.withSeedMs : reply.ms),
    coinRoll: {
      delayMs: coinsLeave + coinLandings.firstMs,
      durationMs: Math.max(FEEL.countUpMs, coinLandings.spreadMs),
    },
  }
}
