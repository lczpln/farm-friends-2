import { OVEN, recipeFor, type OvenProduct } from '../constants/oven'
import { REPAIRS } from '../constants/repairs'
import { MINUTE_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { countOf, removeItem } from '../inventory/inventory'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { repairLevelOf } from '../repairs/repairs'
import { takeDish } from './takeDish'

function usable(doc: PlayerDoc) {
  return repairLevelOf(doc, 'forno') > 0 && doc.progress.level >= REPAIRS.forno[0]!.nivel
}

export function bake(doc: PlayerDoc, product: OvenProduct, quality: number, now: EpochMs): FarmRefusal | null {
  if (!usable(doc)) return FARM_REFUSAL.locked
  if (doc.oven) return FARM_REFUSAL.workBusy
  const recipe = recipeFor(product)
  if (!recipe || doc.progress.level < recipe.level) return FARM_REFUSAL.locked
  if (!countOf(doc.inventory, OVEN.fuel) || countOf(doc.inventory, recipe.input, quality) < recipe.units)
    return FARM_REFUSAL.notEnoughItems
  removeItem(doc.inventory, OVEN.fuel, 1)
  removeItem(doc.inventory, recipe.input, recipe.units, quality)
  doc.oven = { product, quality, startedAt: now, readyAt: now + recipe.minutes * MINUTE_MS }
  return null
}

export function collectBatch(doc: PlayerDoc, now: EpochMs): FarmRefusal | null {
  return usable(doc) ? takeDish(doc, 'oven', now) : FARM_REFUSAL.locked
}
