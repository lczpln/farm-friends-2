import { FARM_REFUSAL } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem } from '../inventory/inventory'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { REPAIR_REFUSAL } from '../repairs/repairs'
import { isDecorationInSeason } from './availability'
import { decorationById, type DecorationId } from './catalogue'

export const DECORATION_REFUSAL = {
  away: REPAIR_REFUSAL.away,
  fairOnly: 'so-na-feira',
  season: 'fora-de-epoca',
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
  if (!isDecorationInSeason(piece, now)) return DECORATION_REFUSAL.season
  if (doc.progress.level < piece.nivel) return DECORATION_REFUSAL.level
  if (!Number.isSafeInteger(qty) || qty < 1) return DECORATION_REFUSAL.quantity
  if (doc.wallet.reis < piece.reis * qty) return DECORATION_REFUSAL.coins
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
  doc.wallet.reis -= decorationById(id).reis * qty
  addItem(doc.inventory, id, qty)
  return null
}
