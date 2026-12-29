import { KITCHEN_TIER, stoveRecipeFor, type StoveProduct } from '../constants/stove'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { houseTierOf } from '../repairs/houseWork'
import { putOnFire, takeDish } from './cooking'

const hasKitchen = (doc: PlayerDoc) => houseTierOf(doc) >= KITCHEN_TIER

export function cook(doc: PlayerDoc, product: StoveProduct, now: EpochMs): FarmRefusal | null {
  if (!hasKitchen(doc)) return FARM_REFUSAL.locked
  if (doc.stove) return FARM_REFUSAL.workBusy
  const recipe = stoveRecipeFor(product)
  if (!recipe || doc.progress.level < recipe.level) return FARM_REFUSAL.locked
  const dish = putOnFire(doc, recipe, now)
  if (!dish) return FARM_REFUSAL.notEnoughItems
  doc.stove = dish
  return null
}

export function takeFromStove(doc: PlayerDoc, now: EpochMs): FarmRefusal | null {
  return hasKitchen(doc) ? takeDish(doc, 'stove', now) : FARM_REFUSAL.locked
}
