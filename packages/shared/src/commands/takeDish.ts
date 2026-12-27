import { dishOf } from '../constants/dishes'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem } from '../inventory/inventory'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { awardXp } from '../progress/awardXp'
import { cookingXp } from '../progress/cookingXp'

/** Takes the finished dish out of the oven or off the stove, with the XP for making it. A full Bolsa leaves it there. */
export function takeDish(doc: PlayerDoc, from: 'oven' | 'stove', now: EpochMs): FarmRefusal | null {
  const cooking = doc[from]
  if (!cooking) return FARM_REFUSAL.locked
  if (now < cooking.readyAt) return FARM_REFUSAL.tooSoon
  const { product, quality } = cooking
  if (!fitsInBag(doc, [{ itemId: product, qty: 1, quality }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, product, 1, quality)
  delete doc[from]
  awardXp(doc, cookingXp(doc.progress.level, dishOf(product)!.work), now)
  return null
}
