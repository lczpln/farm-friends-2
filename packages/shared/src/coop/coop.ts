import {
  COOP_SIZES,
  EGG_STREAK_STEPS,
  EGGS_PER_NEST,
  MAX_CATCHUP_NIGHTS,
  PORTIONS_PER_HEN_PER_DAY,
  RACAO_PER_CAPIM,
  RACAO_PER_MILHO,
  SILO_CAPACITY,
  type CoopSize,
} from '../constants/coop'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { COOP_ITEM_ID } from '../items/coop'
import { MATERIAL_ID } from '../items/materials'
import type { CoopState, EpochMs, Hen, PlayerDoc, Quality } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'

/** A coop that is not built yet. */
export function emptyCoop(): CoopState {
  return { size: 0, mealDay: 0, hens: [], silo: { built: false, portions: 0 } }
}

/** A new hen with an empty feeder and nest. */
export function newHen(id: number): Hen {
  return { id, slot: 0, streak: 0, nest: null }
}

/** The egg tier a streak of fed days gives (index of the last step reached); null for a streak of 0. */
export function eggTierOf(streak: number): Quality | null {
  let tier: Quality | null = null
  EGG_STREAK_STEPS.forEach((days, index) => {
    if (streak >= days) tier = index
  })
  return tier
}

/** Whether the coop is built and fits its hens. */
export function coopSizeValid(size: number): size is CoopSize {
  return size === 0 || (COOP_SIZES as readonly number[]).includes(size)
}

function henOf(doc: PlayerDoc, id: number): Hen | undefined {
  return doc.coop.hens.find((hen) => hen.id === id)
}

/** Puts 1 racao from the bag in a hen's feeder slot. */
export function feedHen(doc: PlayerDoc, henId: number): FarmRefusal | null {
  const hen = henOf(doc, henId)
  if (!hen) return FARM_REFUSAL.noHen
  if (hen.slot >= PORTIONS_PER_HEN_PER_DAY) return FARM_REFUSAL.slotFull
  if (!removeItem(doc.inventory, COOP_ITEM_ID.racao, PORTIONS_PER_HEN_PER_DAY)) return FARM_REFUSAL.noFeed
  hen.slot += PORTIONS_PER_HEN_PER_DAY
  return null
}

/** Moves the egg in a hen's nest to the bag, with its tier. */
export function takeEgg(doc: PlayerDoc, henId: number): FarmRefusal | null {
  const hen = henOf(doc, henId)
  if (!hen) return FARM_REFUSAL.noHen
  if (hen.nest === null) return FARM_REFUSAL.nestEmpty
  addItem(doc.inventory, COOP_ITEM_ID.ovo, EGGS_PER_NEST, hen.nest)
  hen.nest = null
  return null
}

/** Moves feed from the bag into the silo, up to its capacity (a request over what fits stores what fits). */
export function storeInSilo(doc: PlayerDoc, portions: number): FarmRefusal | null {
  const silo = doc.coop.silo
  if (!silo.built) return FARM_REFUSAL.noSilo
  const room = SILO_CAPACITY - silo.portions
  if (room < 1) return FARM_REFUSAL.siloFull
  const carried = countOf(doc.inventory, COOP_ITEM_ID.racao)
  const moved = Math.min(portions, room, carried)
  if (moved < 1) return FARM_REFUSAL.noFeed
  removeItem(doc.inventory, COOP_ITEM_ID.racao, moved)
  silo.portions += moved
  return null
}

/** Feed one unit of raw milho or capim gives at the grinder. */
const GRIND_YIELD: Readonly<Record<string, number>> = {
  milho: RACAO_PER_MILHO,
  [MATERIAL_ID.capim]: RACAO_PER_CAPIM,
}

/**
 * Grinds 1 milho or 1 capim from the bag into feed. The caller (#244) checks the farmer is within reach of a grinder
 * the player crafted and placed; this is the rule beyond that.
 */
export function grindFeed(doc: PlayerDoc, item: string): FarmRefusal | null {
  const feed = GRIND_YIELD[item]
  if (feed === undefined) return FARM_REFUSAL.notGrindable
  if (!removeItem(doc.inventory, item, 1)) return FARM_REFUSAL.notEnoughItems
  addItem(doc.inventory, COOP_ITEM_ID.racao, feed)
  return null
}

/** One night meal, hen by hen, then the silo refills the empty slots. */
export function nightMeal(coop: CoopState): void {
  for (const hen of coop.hens) {
    if (hen.slot >= PORTIONS_PER_HEN_PER_DAY) {
      hen.slot -= PORTIONS_PER_HEN_PER_DAY
      hen.streak += 1
      if (hen.nest === null) hen.nest = eggTierOf(hen.streak)
    } else {
      hen.streak = 0
    }
  }
  if (!coop.silo.built) return
  for (const hen of coop.hens) {
    if (hen.slot >= PORTIONS_PER_HEN_PER_DAY || coop.silo.portions < PORTIONS_PER_HEN_PER_DAY) continue
    coop.silo.portions -= PORTIONS_PER_HEN_PER_DAY
    hen.slot += PORTIONS_PER_HEN_PER_DAY
  }
}

/**
 * Runs every night meal due at the Brasília midnights since the last one (derived from the clock, like the shipping
 * box). The first look at a built coop only marks today. Returns whether anything changed.
 */
export function settleCoop(doc: PlayerDoc, now: EpochMs): boolean {
  const coop = doc.coop
  if (coop.size === 0) return false
  const today = brazilDay(now)
  if (coop.mealDay === 0) {
    coop.mealDay = today
    return true
  }
  if (today <= coop.mealDay) return false
  const first = Math.max(coop.mealDay + 1, today - MAX_CATCHUP_NIGHTS + 1)
  for (let day = first; day <= today; day++) nightMeal(coop)
  coop.mealDay = today
  return true
}
