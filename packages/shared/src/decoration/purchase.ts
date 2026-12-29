import { FARM_REFUSAL } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem } from '../inventory/inventory'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { REPAIR_REFUSAL } from '../repairs/repairs'
import { shopPriceFor } from '../social/reputation'
import { isStallOpenAt } from '../village/stall'
import { fairPieceOf, isDecorationInSeason } from './availability'
import { decorationById, type DecorationId } from './catalogue'

export const DECORATION_REFUSAL = {
  away: REPAIR_REFUSAL.away,
  fairOnly: 'so-na-feira',
  season: 'fora-de-epoca',
  /** A rare one: nobody sells it (`rares.ts`). */
  notForSale: 'nao-se-vende',
  level: REPAIR_REFUSAL.level,
  coins: REPAIR_REFUSAL.coins,
  quantity: FARM_REFUSAL.notEnoughItems,
  bagFull: FARM_REFUSAL.bagFull,
} as const
export type DecorationRefusal = (typeof DECORATION_REFUSAL)[keyof typeof DECORATION_REFUSAL]

/** Tio Cedinho sells whole batches at his post. No work slot is needed for a purchase. */
export function checkBuyDecoration(
  doc: PlayerDoc,
  id: DecorationId,
  now: EpochMs,
  atCarpentry: boolean,
  qty = 1,
): DecorationRefusal | null {
  if (!atCarpentry) return DECORATION_REFUSAL.away
  const piece = decorationById(id)
  if (piece.fairOnly) return DECORATION_REFUSAL.fairOnly
  if (piece.isRare) return DECORATION_REFUSAL.notForSale
  if (!isDecorationInSeason(piece, now)) return DECORATION_REFUSAL.season
  return checkPayment(doc, id, qty, now)
}

function checkPayment(doc: PlayerDoc, id: DecorationId, qty: number, now: EpochMs): DecorationRefusal | null {
  const piece = decorationById(id)
  if (doc.progress.level < piece.nivel) return DECORATION_REFUSAL.level
  if (!Number.isSafeInteger(qty) || qty < 1) return DECORATION_REFUSAL.quantity
  if (doc.wallet.reis < shopPriceFor(doc, piece.reis, now, qty)) return DECORATION_REFUSAL.coins
  if (!fitsInBag(doc, [{ itemId: id, qty }])) return DECORATION_REFUSAL.bagFull
  return null
}

export function buyDecoration(
  doc: PlayerDoc,
  id: DecorationId,
  now: EpochMs,
  atCarpentry: boolean,
  qty = 1,
): DecorationRefusal | null {
  const refusal = checkBuyDecoration(doc, id, now, atCarpentry, qty)
  if (refusal) return refusal
  return pay(doc, id, qty, now)
}

export function buyFairPiece(
  doc: PlayerDoc,
  id: DecorationId,
  now: EpochMs,
  atStall: boolean,
  qty = 1,
): DecorationRefusal | null {
  if (!atStall || !isStallOpenAt(now)) return DECORATION_REFUSAL.away
  if (fairPieceOf(now).id !== id) return DECORATION_REFUSAL.season
  return checkPayment(doc, id, qty, now) ?? pay(doc, id, qty, now)
}

function pay(doc: PlayerDoc, id: DecorationId, qty: number, now: EpochMs): null {
  doc.wallet.reis -= shopPriceFor(doc, decorationById(id).reis, now, qty)
  addItem(doc.inventory, id, qty)
  return null
}
