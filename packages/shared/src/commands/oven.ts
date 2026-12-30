import { recipeFor, type OvenProduct } from '../constants/oven'
import { REPAIRS } from '../constants/repairs'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { repairLevelOf } from '../repairs/repairs'
import { queueDish, takeDishes } from './cooking'
import { buyCookingStep } from './cookingQueue'

function usable(doc: PlayerDoc) {
  return repairLevelOf(doc, 'forno') > 0 && doc.progress.level >= REPAIRS.forno[0]!.nivel
}

export function bake(doc: PlayerDoc, product: OvenProduct, now: EpochMs): FarmRefusal | null {
  return usable(doc) ? queueDish(doc, 'oven', recipeFor(product), now) : FARM_REFUSAL.locked
}

export function collectBatch(doc: PlayerDoc, now: EpochMs, startedAt?: EpochMs): FarmRefusal | null {
  return usable(doc) ? takeDishes(doc, 'oven', now, startedAt) : FARM_REFUSAL.locked
}

export function growOvenQueue(doc: PlayerDoc): FarmRefusal | null {
  return usable(doc) ? buyCookingStep(doc, 'oven') : FARM_REFUSAL.locked
}
