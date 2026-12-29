import { isDecorationId } from '../decoration/catalogue'
import { fishingGearLocked, ownsRod } from '../fishing/gear'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { giftMail, type ReadMail } from '../mail/readMail'
import { GIFT } from '../constants/gifts'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { fitsInBag } from '../inventory/bag'
import { HORSE_WHISTLE } from '../constants/horses'
import { itemInfo } from '../items/catalogue'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { countToday, countToward } from './dailyCount'

/** Why a gift cannot be sent (the `error` of the gift route). */
export const GIFT_REFUSAL = {
  /** The name is not a friend's (no such player, the player themself, or no accepted friendship). */
  notFriend: 'nao-e-amigo',
  /** The quantity is not a whole number of at least one. */
  badQty: 'quantidade',
  /** The Bolsa does not hold that many of that stack, or it is no item. */
  notInBag: 'nao-tem',
  /** The gift holds more units than the player may still send today. */
  dailyLimit: 'limite-do-dia',
  /** Decorations are never gifts (Lucas 2026-12-26). */
  decoration: 'enfeite',
  /** The friend already has this rod, and nobody holds two of one (#328). */
  friendHasRod: 'amigo-ja-tem-a-vara',
} as const
export type GiftRefusal = (typeof GIFT_REFUSAL)[keyof typeof GIFT_REFUSAL]

/** What one gift carries: units of one stack (its stars kept). */
export interface Gift {
  itemId: string
  quality: number
  qty: number
}

/** Item units this player may still give today. */
export function giftsLeft(doc: PlayerDoc, now: EpochMs): number {
  return Math.max(0, GIFT.perSenderDay - countToday(doc.gifts.sentToday, now))
}

/** Why the sender cannot send this gift now, or null when they can (the friendship is the server's to check). */
export function checkGift(sender: PlayerDoc, gift: Gift, now: EpochMs): GiftRefusal | null {
  if (!Number.isInteger(gift.qty) || gift.qty < 1) return GIFT_REFUSAL.badQty
  if (isDecorationId(gift.itemId)) return GIFT_REFUSAL.decoration
  if (
    fishingGearLocked(sender, gift.itemId) ||
    itemInfo(gift.itemId)?.kind === 'sapling' ||
    gift.itemId === HORSE_WHISTLE.itemId ||
    !itemInfo(gift.itemId) ||
    countOf(sender.inventory, gift.itemId, gift.quality) < gift.qty
  )
    return GIFT_REFUSAL.notInBag
  if (gift.qty > giftsLeft(sender, now)) return GIFT_REFUSAL.dailyLimit
  return null
}

/** Takes the gift out of the sender's Bolsa and counts it for the day; returns the refusal when it cannot. */
export function sendGift(sender: PlayerDoc, gift: Gift, now: EpochMs): GiftRefusal | null {
  const refusal = checkGift(sender, gift, now)
  if (refusal) return refusal
  removeItem(sender.inventory, gift.itemId, gift.qty, gift.quality)
  countToward(sender.gifts.sentToday, now, gift.qty)
  return null
}

export function openGift(doc: PlayerDoc, id: string, now: EpochMs): ReadMail | FarmRefusal {
  const index = doc.gifts.waiting.findIndex((gift) => gift.id === id)
  const gift = doc.gifts.waiting[index]
  if (!gift || ownsRod(doc, gift.itemId, gift.id)) return FARM_REFUSAL.noGift
  if (!fitsInBag(doc, [gift])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, gift.itemId, gift.qty, gift.quality)
  doc.gifts.waiting.splice(index, 1)
  return { ...giftMail(gift), readAt: now }
}
