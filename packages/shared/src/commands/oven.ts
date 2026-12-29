import { recipeFor, type OvenProduct } from '../constants/oven'
import { REPAIRS } from '../constants/repairs'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { repairLevelOf } from '../repairs/repairs'
import { putOnFire, takeDish } from './cooking'

function usable(doc: PlayerDoc) {
  return repairLevelOf(doc, 'forno') > 0 && doc.progress.level >= REPAIRS.forno[0]!.nivel
}

export function bake(doc: PlayerDoc, product: OvenProduct, now: EpochMs): FarmRefusal | null {
  if (!usable(doc)) return FARM_REFUSAL.locked
  if (doc.oven) return FARM_REFUSAL.workBusy
  const recipe = recipeFor(product)
  if (!recipe || doc.progress.level < recipe.level) return FARM_REFUSAL.locked
  const dish = putOnFire(doc, recipe, now)
  if (!dish) return FARM_REFUSAL.notEnoughItems
  doc.oven = dish
  return null
}

export function collectBatch(doc: PlayerDoc, now: EpochMs): FarmRefusal | null {
  return usable(doc) ? takeDish(doc, 'oven', now) : FARM_REFUSAL.locked
}
