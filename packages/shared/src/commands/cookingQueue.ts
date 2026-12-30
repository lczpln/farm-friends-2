import { COOKING_START_PLACES, COOKING_STEPS, type CookingSpot, type CookingStep } from '../constants/cookingQueue'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { CookingDish, EpochMs, PlayerDoc } from '../player/PlayerDoc'
import type { DishId } from '../constants/dishes'

/** When a dish cooks: all that tells where it stands in its queue. */
type DishTimes = Pick<CookingDish<DishId>, 'startedAt' | 'readyAt'>

/** The dishes of a place's queue by what they are doing. One cooks at a time, in the order they went in. */
export interface QueueNow<Dish> {
  ready: Dish[]
  cooking?: Dish
  waiting: Dish[]
}

export function queueAt<Dish extends DishTimes>(dishes: readonly Dish[], now: EpochMs): QueueNow<Dish> {
  const [cooking, ...waiting] = dishes.filter(({ readyAt }) => readyAt > now)
  return { ready: dishes.filter(({ readyAt }) => readyAt <= now), cooking, waiting }
}

/** When a dish put in now would meet the fire: once the ones before it are done. Nobody needs to be there for it. */
export function nextStartAt(dishes: readonly DishTimes[], now: EpochMs): EpochMs {
  return Math.max(now, dishes.at(-1)?.readyAt ?? now)
}

/** How many dishes a place holds now, the finished ones not taken yet included. */
export function cookingPlacesOf(doc: PlayerDoc, spot: CookingSpot): number {
  return COOKING_STEPS[spot][doc.cooking[spot].level - 1]?.places ?? COOKING_START_PLACES
}

export function hasFreePlace(doc: PlayerDoc, spot: CookingSpot): boolean {
  return doc.cooking[spot].dishes.length < cookingPlacesOf(doc, spot)
}

/** The queue's next step at a place, or undefined once it is at its longest. */
export function nextCookingStep(doc: PlayerDoc, spot: CookingSpot): CookingStep | undefined {
  return COOKING_STEPS[spot][doc.cooking[spot].level]
}

/** Pays the next step: the places are there at once. A refusal changes nothing. */
export function buyCookingStep(doc: PlayerDoc, spot: CookingSpot): FarmRefusal | null {
  const step = nextCookingStep(doc, spot)
  if (!step || doc.progress.level < step.level) return FARM_REFUSAL.locked
  if (doc.wallet.reis < step.price) return FARM_REFUSAL.notEnoughMoney
  doc.wallet.reis -= step.price
  doc.cooking[spot].level += 1
  return null
}
