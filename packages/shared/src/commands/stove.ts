import { KITCHEN_TIER, stoveRecipeFor, type StoveProduct } from '../constants/stove'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { houseTierOf } from '../repairs/houseWork'
import { queueDish, takeDishes } from './cooking'
import { buyCookingStep } from './cookingQueue'

const hasKitchen = (doc: PlayerDoc) => houseTierOf(doc) >= KITCHEN_TIER

export function cook(doc: PlayerDoc, product: StoveProduct, now: EpochMs): FarmRefusal | null {
  return hasKitchen(doc) ? queueDish(doc, 'stove', stoveRecipeFor(product), now) : FARM_REFUSAL.locked
}

export function takeFromStove(doc: PlayerDoc, now: EpochMs, startedAt?: EpochMs): FarmRefusal | null {
  return hasKitchen(doc) ? takeDishes(doc, 'stove', now, startedAt) : FARM_REFUSAL.locked
}

export function growStoveQueue(doc: PlayerDoc): FarmRefusal | null {
  return hasKitchen(doc) ? buyCookingStep(doc, 'stove') : FARM_REFUSAL.locked
}
