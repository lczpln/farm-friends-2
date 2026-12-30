import {
  cookingPlacesOf,
  nextCookingStep,
  queueAt,
  type CookingDish,
  type CookingSpot,
  type CookingStep,
  type DishId,
  type EpochMs,
  type PlayerDoc,
} from '@ff2/shared'

type Dish = CookingDish<DishId>

/** A line of the queue's page: a dish, a place with none, or the places one can still buy. */
export type QueueRow =
  | { kind: 'dish'; dish: Dish; state: 'ready' | 'cooking' | 'waiting' }
  | { kind: 'free' }
  | { kind: 'more'; step: CookingStep; more: number; locked: boolean }

export function queueRows(doc: PlayerDoc, spot: CookingSpot, now: EpochMs): QueueRow[] {
  const dishes: readonly Dish[] = doc.cooking[spot].dishes
  const { ready, cooking } = queueAt(dishes, now)
  const places = cookingPlacesOf(doc, spot)
  const step = nextCookingStep(doc, spot)
  const stateOf = (dish: Dish) => (ready.includes(dish) ? 'ready' : dish === cooking ? 'cooking' : 'waiting')
  return [
    ...dishes.map((dish) => ({ kind: 'dish', dish, state: stateOf(dish) }) as const),
    ...Array.from({ length: Math.max(0, places - dishes.length) }, () => ({ kind: 'free' }) as const),
    ...(step
      ? [{ kind: 'more', step, more: step.places - places, locked: doc.progress.level < step.level } as const]
      : []),
  ]
}
