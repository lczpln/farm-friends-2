import { GIFT } from '../constants/gifts'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { fitsInBag } from '../inventory/bag'
import { itemInfo } from '../items/catalogue'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { countOne, countToday } from './theft'

/**
 * Gifts between friends (#195). The sender picks a stack of their Bolsa (tools are not in the Bolsa, so they are never
 * given) and sends from one unit to all of it; it lands in the friend's Bolsa at once. A friend's full Bolsa refuses
 * it before anything moves (#410): the sender keeps it. The server checks everything and runs both sides.
 */

/** Why a gift cannot be sent (the `error` of the gift route). */
export const GIFT_REFUSAL = {
  /** The name is not a friend's (no such player, the player themself, or no accepted friendship). */
  notFriend: 'nao-e-amigo',
  /** The quantity is not a whole number of at least one. */
  badQty: 'quantidade',
  /** The Bolsa does not hold that many of that stack, or it is no item. */
  notInBag: 'nao-tem',
  /** The player sent as many gifts as a day allows. */
  dailyLimit: 'limite-do-dia',
  /** The friend's Bolsa has no room for it (#410): nothing moved. */
  friendBagFull: 'bolsa-do-amigo-cheia',
} as const
export type GiftRefusal = (typeof GIFT_REFUSAL)[keyof typeof GIFT_REFUSAL]

/** What one gift carries: units of one stack (its stars kept). */
export interface Gift {
  itemId: string
  quality: number
  qty: number
}

/** Gifts this player may still send today. */
export function giftsLeft(doc: PlayerDoc, now: EpochMs): number {
  return Math.max(0, GIFT.perSenderDay - countToday(doc.gifts.sentToday, now))
}

/** Why the sender cannot send this gift now, or null when they can (the friendship is the server's to check). */
export function checkGift(sender: PlayerDoc, gift: Gift, now: EpochMs): GiftRefusal | null {
  if (!Number.isInteger(gift.qty) || gift.qty < 1) return GIFT_REFUSAL.badQty
  if (!itemInfo(gift.itemId) || countOf(sender.inventory, gift.itemId, gift.quality) < gift.qty)
    return GIFT_REFUSAL.notInBag
  if (giftsLeft(sender, now) <= 0) return GIFT_REFUSAL.dailyLimit
  return null
}

/** Takes the gift out of the sender's Bolsa and counts it for the day; returns the refusal when it cannot. */
export function sendGift(sender: PlayerDoc, gift: Gift, now: EpochMs): GiftRefusal | null {
  const refusal = checkGift(sender, gift, now)
  if (refusal) return refusal
  removeItem(sender.inventory, gift.itemId, gift.qty, gift.quality)
  countOne(sender.gifts.sentToday, now)
  return null
}

/** Why the friend's Bolsa cannot take the gift, or null when every unit fits. */
export function checkGiftRoom(receiver: PlayerDoc, gift: Gift): GiftRefusal | null {
  return fitsInBag(receiver, [gift]) ? null : GIFT_REFUSAL.friendBagFull
}

/** Puts the gift in the friend's Bolsa (`checkGiftRoom` first). */
export function receiveGift(receiver: PlayerDoc, gift: Gift): void {
  addItem(receiver.inventory, gift.itemId, gift.qty, gift.quality)
}
