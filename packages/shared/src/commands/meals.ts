import { dishOf, SATIETY, type DishId } from '../constants/dishes'
import { energyAt, settleEnergy } from '../energy/energy'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { removeItem } from '../inventory/inventory'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'

type Belly = Pick<PlayerDoc, 'satisfiedUntil'>

const MS_PER_CENT = SATIETY.emptiesInMs / SATIETY.full

/** How much of the belly a dish fills, in per cents. */
export function satietyOf(dish: DishId): number {
  return SATIETY.aDish + SATIETY.perEnergy * dishOf(dish)!.energy
}

/** How full the farmer is now, in per cents: it falls evenly until `satisfiedUntil`. */
export function satietyAt({ satisfiedUntil }: Belly, now: EpochMs): number {
  return Math.max(0, satisfiedUntil - now) / MS_PER_CENT
}

/** How long until a dish fits in the belly; 0 when it does. */
export function msUntilDishFits({ satisfiedUntil }: Belly, dish: DishId, now: EpochMs): number {
  return Math.max(0, satisfiedUntil - now - (SATIETY.full - satietyOf(dish)) * MS_PER_CENT)
}

/** Why this dish cannot be eaten now; null when it can. */
export function mealBlock(doc: Pick<PlayerDoc, 'satisfiedUntil' | 'energy'>, dish: DishId, now: EpochMs) {
  if (msUntilDishFits(doc, dish, now) > 0) return FARM_REFUSAL.satisfied
  if (energyAt(doc.energy, now) >= doc.energy.max) return FARM_REFUSAL.fullEnergy
  return null
}

/** Eats one dish from the Bolsa. What the oven and the stove make fills the same belly. */
export function eatDish(doc: PlayerDoc, product: DishId, quality: number, now: EpochMs): FarmRefusal | null {
  const dish = dishOf(product)
  if (!dish || doc.progress.level < dish.level) return FARM_REFUSAL.locked
  const blocked = mealBlock(doc, product, now)
  if (blocked) return blocked
  if (!removeItem(doc.inventory, product, 1, quality)) return FARM_REFUSAL.notEnoughItems
  settleEnergy(doc.energy, now)
  doc.energy.current = Math.min(doc.energy.max, doc.energy.current + dish.energy)
  doc.lastMeal = product
  doc.satisfiedUntil = Math.max(now, doc.satisfiedUntil) + satietyOf(product) * MS_PER_CENT
  return null
}
