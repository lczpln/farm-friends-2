import { shopPriceFor } from '../social/reputation'
import { parcelDay } from '../mail/parcelDay'
import { INVENTORY } from '../constants/inventory'
import { addItem, countOf, roomFor } from '../inventory/inventory'
import type { PlayerDoc, EpochMs } from '../player/PlayerDoc'
import { AVAILABLE_BAITS, baitItemId, FISHING_SHOP, RODS, isRodItem, isBaitItem, rodItemId, rodRank } from './catalogue'
import { LINE_LASTS_MS } from './fishing'

export type FishingGearRefusal =
  'away' | 'level' | 'owned' | 'qty' | 'funds' | 'full' | 'invalid' | 'missing' | 'casting' | 'ordered'
export const MAX_BAIT_QTY = 10
const bamboo = rodItemId(RODS[0]!)

export function equippedRodId(doc: PlayerDoc): string {
  return rodItemId(RODS[doc.tools.tiers.vara] ?? RODS[0]!)
}

/** Reserve rods waiting in the post, the box or the stall until the transfer finishes. */
export function ownsRod(doc: PlayerDoc, itemId: string, exceptGiftId?: string): boolean {
  return (
    isRodItem(itemId) &&
    (itemId === bamboo ||
      itemId === equippedRodId(doc) ||
      openFishingOrder(doc, itemId) !== undefined ||
      countOf(doc.inventory, itemId) > 0 ||
      countOf(doc.chest, itemId) > 0 ||
      countOf(doc.shipping.items, itemId) > 0 ||
      doc.stall.slots.some((slot) => slot?.itemId === itemId && slot.qty > 0) ||
      doc.gifts.waiting.some((g) => g.itemId === itemId && g.id !== exceptGiftId))
  )
}

export function fishingGearLocked(doc: PlayerDoc, itemId: string): boolean {
  return (
    fishingGearEquipped(doc, itemId) ||
    (isRodItem(itemId) && !FISHING_SHOP.some((o) => o.itemId === itemId && o.price > 0))
  )
}

export function fishingGearEquipped(doc: PlayerDoc, itemId: string): boolean {
  return (isRodItem(itemId) && itemId === equippedRodId(doc)) || (isBaitItem(itemId) && itemId === doc.fishing.bait)
}

export function openFishingOrder(doc: PlayerDoc, itemId: string) {
  const pending = doc.fishing.orders.find((o) => o.itemId === itemId)
  if (pending) return pending
  for (const letter of doc.mailbox) {
    const order = letter.attachments?.find((o) => o.itemId === itemId && o.claimedAt === undefined)
    if (order) return order
  }
  return undefined
}

/** The caller checks the room's clock, NPC position and the player's reach together. */
export function buyFishingGear(
  doc: PlayerDoc,
  itemId: string,
  qty: number,
  inReach: boolean,
  now: EpochMs,
  orderAt?: EpochMs,
): FishingGearRefusal | null {
  if (!inReach) return 'away'
  const offer = FISHING_SHOP.find((row) => row.itemId === itemId)
  if (!offer || !offer.price) return 'invalid'
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > (offer.kind === 'rod' ? 1 : MAX_BAIT_QTY)) return 'qty'
  if (doc.progress.level < offer.nivel) return 'level'
  if (orderAt !== undefined && openFishingOrder(doc, itemId)) return 'ordered'
  if (ownsRod(doc, itemId)) return 'owned'
  const price = shopPriceFor(doc, offer.price, now, qty)
  if (doc.wallet.reis < price) return 'funds'
  if (orderAt !== undefined) {
    doc.fishing.orders.push({ itemId, qty, day: parcelDay(orderAt) })
  } else {
    if (roomFor(doc.inventory, INVENTORY.bagSlots, itemId) < qty) return 'full'
    addItem(doc.inventory, itemId, qty)
  }
  doc.wallet.reis -= price
  return null
}

export function equipFishingGear(doc: PlayerDoc, itemId: string, now: EpochMs): FishingGearRefusal | null {
  const line = doc.fishing.cast
  if (line && now <= line.biteAt + LINE_LASTS_MS) return 'casting'
  const rod = RODS.find((r) => rodItemId(r) === itemId)
  const gear = rod ?? AVAILABLE_BAITS.find((bait) => baitItemId(bait) === itemId)
  if (!gear) return 'invalid'
  if (gear.nivel !== undefined && doc.progress.level < gear.nivel) return 'level'
  if (!countOf(doc.inventory, itemId)) return 'missing'
  if (!rod) {
    if (doc.fishing.bait === itemId) delete doc.fishing.bait
    else doc.fishing.bait = itemId
    return null
  }
  doc.tools.tiers.vara = rodRank(rod.id)
  return null
}

const FIRST_CAN = 'ana:primeira-lata'
const WORM_ITEM = 'isca-minhoca'
/** An accepted conversation gives one full can. If it would overflow, the next talk can still give it. */
export function giveFirstCan(doc: PlayerDoc): boolean {
  if (doc.story.seen.includes(FIRST_CAN) || roomFor(doc.inventory, INVENTORY.bagSlots, WORM_ITEM) < MAX_BAIT_QTY)
    return false
  addItem(doc.inventory, WORM_ITEM, MAX_BAIT_QTY)
  doc.story.seen.push(FIRST_CAN)
  return true
}
