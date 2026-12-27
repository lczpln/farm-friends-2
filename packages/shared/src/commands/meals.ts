import { dishOf, MEAL_WAIT_HOURS, type DishId } from '../constants/dishes'
import { HOUR_MS } from '../constants/time'
import { energyAt, settleEnergy } from '../energy/energy'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { removeItem } from '../inventory/inventory'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'

export function mealBlock(doc: Pick<PlayerDoc, 'satisfiedUntil' | 'energy'>, now: EpochMs) {
  if (now < doc.satisfiedUntil) return FARM_REFUSAL.satisfied
  if (energyAt(doc.energy, now) >= doc.energy.max) return FARM_REFUSAL.fullEnergy
  return null
}

/** Eats one dish from the Bolsa. Oven and stove share the wait until the next meal. */
export function eatDish(doc: PlayerDoc, product: DishId, quality: number, now: EpochMs): FarmRefusal | null {
  const dish = dishOf(product)
  if (!dish || doc.progress.level < dish.level) return FARM_REFUSAL.locked
  const blocked = mealBlock(doc, now)
  if (blocked) return blocked
  if (!removeItem(doc.inventory, product, 1, quality)) return FARM_REFUSAL.notEnoughItems
  settleEnergy(doc.energy, now)
  doc.energy.current = Math.min(doc.energy.max, doc.energy.current + dish.energy)
  doc.lastMeal = product
  doc.satisfiedUntil = now + MEAL_WAIT_HOURS * HOUR_MS
  return null
}
