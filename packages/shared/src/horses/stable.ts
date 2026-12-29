import { HORSE_WHISTLE, type HorseId } from '../constants/horses'
import { HORSESHOE_SWAP, RARE_ID } from '../constants/rares'
import { mayHaveAnother } from '../decoration/rares'
import { fitsInBag } from '../inventory/bag'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import type { EpochMs, HorsePlace, PlayerDoc } from '../player/PlayerDoc'
import { shopPriceFor } from '../social/reputation'
import { isStallOpenAt } from '../village/stall'
import { callHorse, HORSE_REFUSAL, horseSheet, isHorseId, riddenHorse, stableHorse, type HorseRefusal } from './horses'

/** What a player asks Guilherme for (#888), before him, by day. */
export type StableRequest =
  /** Buys it, once and for good. */
  | { action: 'buy'; horse: HorseId }
  /** Brings one of theirs out: from the stable or, for free, from wherever they left it. */
  | { action: 'take'; horse: HorseId }
  /** Leaves the one that is out with him. */
  | { action: 'leave' }
  | { action: 'buyWhistle' }
  /** Gives him `HORSESHOE_SWAP` for one. */
  | { action: 'swapHorseshoe' }
export type StableAction = StableRequest['action']

/** What a client sent, when it is something he can be asked. */
export function stableRequestOf(message: unknown): StableRequest | undefined {
  if (typeof message !== 'object' || message === null || !('action' in message)) return undefined
  const { action } = message
  if (action === 'leave' || action === 'buyWhistle' || action === 'swapHorseshoe') return { action }
  if (action !== 'buy' && action !== 'take') return undefined
  return 'horse' in message && isHorseId(message.horse) ? { action, horse: message.horse } : undefined
}

/** Why this horse can't be bought now, for the shop's plank and the server alike. */
export function horseBuyBlock(doc: PlayerDoc, id: HorseId, now: EpochMs): HorseRefusal | null {
  if (doc.horses.owned.includes(id)) return HORSE_REFUSAL.horseOwned
  return priceBlock(doc, horseSheet(id), now)
}

/** Nobody takes a whistle from its owner, so it is in the Bolsa or in the Baú. */
export function ownsWhistle({ inventory, chest }: Pick<PlayerDoc, 'inventory' | 'chest'>): boolean {
  const { itemId } = HORSE_WHISTLE
  return countOf(inventory, itemId) + countOf(chest, itemId) > 0
}

export function whistleBuyBlock(doc: PlayerDoc, now: EpochMs): HorseRefusal | null {
  if (ownsWhistle(doc)) return HORSE_REFUSAL.whistleOwned
  const block = priceBlock(doc, HORSE_WHISTLE, now)
  if (block) return block
  return fitsInBag(doc, [{ itemId: HORSE_WHISTLE.itemId, qty: 1 }]) ? null : HORSE_REFUSAL.bagFull
}

export function horseshoeBlock(doc: PlayerDoc): HorseRefusal | null {
  const { itemId, quality, qty } = HORSESHOE_SWAP
  if (doc.horses.owned.length === 0) return HORSE_REFUSAL.needsHorse
  if (!mayHaveAnother(doc, RARE_ID.horseshoe)) return HORSE_REFUSAL.horseshoeMost
  if (countOf(doc.inventory, itemId, quality) < qty) return HORSE_REFUSAL.notEnoughCarrots
  const fits = fitsInBag(doc, [{ itemId: RARE_ID.horseshoe, qty: 1 }], [HORSESHOE_SWAP])
  return fits ? null : HORSE_REFUSAL.bagFull
}

function priceBlock(doc: PlayerDoc, { nivel, reis }: { nivel: number; reis: number }, now: EpochMs) {
  if (doc.progress.level < nivel) return HORSE_REFUSAL.locked
  return doc.wallet.reis < shopPriceFor(doc, reis, now) ? HORSE_REFUSAL.notEnoughMoney : null
}

/**
 * Guilherme does what he is asked. `yard`: the place before him, where his horses come out. The one that was out, near or
 * far, goes back to the stable by itself.
 */
export function askAtStable(
  doc: PlayerDoc,
  request: StableRequest,
  now: EpochMs,
  atPost: boolean,
  yard: HorsePlace,
): HorseRefusal | null {
  if (!atPost || !isStallOpenAt(now)) return HORSE_REFUSAL.stallClosed
  switch (request.action) {
    case 'buy': {
      const block = horseBuyBlock(doc, request.horse, now)
      if (block) return block
      doc.wallet.reis -= shopPriceFor(doc, horseSheet(request.horse).reis, now)
      doc.horses.owned.push(request.horse)
      callHorse(doc, request.horse, yard, now)
      return null
    }
    case 'take':
      if (!doc.horses.owned.includes(request.horse)) return HORSE_REFUSAL.horseNotOwned
      if (riddenHorse(doc) === request.horse) return HORSE_REFUSAL.alreadyRiding
      callHorse(doc, request.horse, yard, now)
      return null
    case 'leave':
      if (!doc.horses.out) return HORSE_REFUSAL.noHorse
      stableHorse(doc)
      return null
    case 'buyWhistle': {
      const block = whistleBuyBlock(doc, now)
      if (block) return block
      doc.wallet.reis -= shopPriceFor(doc, HORSE_WHISTLE.reis, now)
      addItem(doc.inventory, HORSE_WHISTLE.itemId, 1)
      return null
    }
    case 'swapHorseshoe': {
      const block = horseshoeBlock(doc)
      if (block) return block
      const { itemId, quality, qty } = HORSESHOE_SWAP
      removeItem(doc.inventory, itemId, qty, quality)
      addItem(doc.inventory, RARE_ID.horseshoe, 1)
      return null
    }
  }
}
