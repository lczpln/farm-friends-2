import { energyAt, settleEnergy } from '../energy/energy'
import { OVEN, recipeFor, type OvenProduct } from '../constants/oven'
import { REPAIRS } from '../constants/repairs'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { repairLevelOf } from '../repairs/repairs'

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

export function mealBlock(doc: Pick<PlayerDoc, 'satisfiedUntil' | 'energy'>, now: EpochMs) {
  if (now < doc.satisfiedUntil) return FARM_REFUSAL.satisfied
  if (energyAt(doc.energy, now) >= doc.energy.max) return FARM_REFUSAL.fullEnergy
  return null
}

export function eatBaked(doc: PlayerDoc, product: OvenProduct, quality: number, now: EpochMs): FarmRefusal | null {
  const recipe = recipeFor(product)
  if (!recipe || doc.progress.level < recipe.level) return FARM_REFUSAL.locked
  const blocked = mealBlock(doc, now)
  if (blocked) return blocked
  if (!removeItem(doc.inventory, product, 1, quality)) return FARM_REFUSAL.notEnoughItems
  settleEnergy(doc.energy, now)
  doc.energy.current = Math.min(doc.energy.max, doc.energy.current + recipe.energy)
  doc.lastMeal = product
  doc.satisfiedUntil = now + OVEN.satietyHours * HOUR_MS
  return null
}

export function collectBatch(doc: PlayerDoc, now: EpochMs): FarmRefusal | null {
  if (!doc.oven || !usable(doc)) return FARM_REFUSAL.locked
  if (now < doc.oven.readyAt) return FARM_REFUSAL.tooSoon
  const { product, quality } = doc.oven
  if (!fitsInBag(doc, [{ itemId: product, qty: 1, quality }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, product, 1, quality)
  delete doc.oven
  return null
}
