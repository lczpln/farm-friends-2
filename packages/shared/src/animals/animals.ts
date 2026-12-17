import { MAX_CATCHUP_NIGHTS, PORTIONS_PER_MEAL, PRODUCT_STREAK_STEPS } from '../constants/animals'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { removeItem } from '../inventory/inventory'
import { COOP_ITEM_ID } from '../items/coop'
import type { EpochMs, PlayerDoc, Quality } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'

/** What every fed animal has, hen, cow or goat: a feeder or trough slot and the nights in a row she ate. */
export interface FedAnimal {
  slot: number
  streak: number
}

/** Which animal to feed (#241): a hen of the coop or a cow or goat of the barn, by id. */
export type AnimalTarget = { coop: number } | { barn: number }

/** The product tier (egg or milk) a streak of fed nights gives (index of the last step reached); null for 0. */
export function productTierOf(streak: number): Quality | null {
  let tier: Quality | null = null
  PRODUCT_STREAK_STEPS.forEach((days, index) => {
    if (streak >= days) tier = index
  })
  return tier
}

function animalOf(doc: PlayerDoc, target: AnimalTarget): FedAnimal | undefined {
  if ('coop' in target) return doc.coop.hens.find((hen) => hen.id === target.coop)
  return doc.barn.animals.find((animal) => animal.id === target.barn)
}

/** Puts 1 racao from the bag in an animal's feeder or trough slot. */
export function feedAnimal(doc: PlayerDoc, target: AnimalTarget): FarmRefusal | null {
  const animal = animalOf(doc, target)
  if (!animal) return 'coop' in target ? FARM_REFUSAL.noHen : FARM_REFUSAL.noAnimal
  if (animal.slot >= PORTIONS_PER_MEAL) return FARM_REFUSAL.slotFull
  if (!removeItem(doc.inventory, COOP_ITEM_ID.racao, PORTIONS_PER_MEAL)) return FARM_REFUSAL.noFeed
  animal.slot += PORTIONS_PER_MEAL
  return null
}

/**
 * One night meal for one animal. Fed: the slot empties and the streak grows; unfed: the streak goes to 0. Returns the
 * tier of the product she makes tonight, or null when she makes none (unfed, or her last one still waits).
 */
export function eatNightMeal(animal: FedAnimal, productWaiting: boolean): Quality | null {
  if (animal.slot < PORTIONS_PER_MEAL) {
    animal.streak = 0
    return null
  }
  animal.slot -= PORTIONS_PER_MEAL
  animal.streak += 1
  return productWaiting ? null : productTierOf(animal.streak)
}

/** Every animal in the order the silo fills them when it runs short: the coop's hens, then the barn's by stall. */
function animalsInSiloOrder(doc: PlayerDoc): FedAnimal[] {
  const barn = [...doc.barn.animals].sort((a, b) => a.stall - b.stall)
  return [...doc.coop.hens, ...barn]
}

/** One night meal for every animal on the farm, then the silo fills the empty slots, one portion each. */
export function nightMeal(doc: PlayerDoc): void {
  for (const hen of doc.coop.hens) {
    const egg = eatNightMeal(hen, hen.nest !== null)
    if (egg !== null) hen.nest = egg
  }
  for (const animal of doc.barn.animals) {
    const milk = eatNightMeal(animal, animal.milk !== null)
    if (milk !== null) animal.milk = milk
  }
  const silo = doc.coop.silo
  if (!silo.built) return
  for (const animal of animalsInSiloOrder(doc)) {
    if (animal.slot >= PORTIONS_PER_MEAL || silo.portions < PORTIONS_PER_MEAL) continue
    silo.portions -= PORTIONS_PER_MEAL
    animal.slot += PORTIONS_PER_MEAL
  }
}

/**
 * Runs every night meal due at the Brasília midnights since the last one (derived from the clock, like the shipping
 * box). Nothing happens before the coop or the barn is built; the first look at one only marks today. Returns whether
 * anything changed.
 */
export function settleAnimals(doc: PlayerDoc, now: EpochMs): boolean {
  if (doc.coop.size === 0 && doc.barn.size === 0) return false
  const today = brazilDay(now)
  if (doc.mealDay === 0) {
    doc.mealDay = today
    return true
  }
  if (today <= doc.mealDay) return false
  const first = Math.max(doc.mealDay + 1, today - MAX_CATCHUP_NIGHTS + 1)
  for (let day = first; day <= today; day++) nightMeal(doc)
  doc.mealDay = today
  return true
}
