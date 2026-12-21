import {
  COOP_SIZES,
  EGGS_PER_NEST,
  RACAO_PER_CAPIM,
  RACAO_PER_MILHO,
  SILO_CAPACITY,
  type CoopSize,
} from '../constants/coop'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { fitsInBag } from '../inventory/bag'
import { COOP_ITEM_ID } from '../items/coop'
import { MATERIAL_ID } from '../items/materials'
import type { CoopState, Hen, PlayerDoc } from '../player/PlayerDoc'

/** A coop that is not built yet. */
export function emptyCoop(): CoopState {
  return { size: 0, hens: [], silo: { built: false, portions: 0 } }
}

/** A new hen with an empty feeder and nest. */
export function newHen(id: number): Hen {
  return { id, slot: 0, streak: 0, nest: null }
}

/** Whether the coop is built and fits its hens. */
export function coopSizeValid(size: number): size is CoopSize {
  return size === 0 || (COOP_SIZES as readonly number[]).includes(size)
}

function henOf(doc: PlayerDoc, id: number): Hen | undefined {
  return doc.coop.hens.find((hen) => hen.id === id)
}

// Quality is rolled at laying time. Both the owner and a visitor take exactly this stack.
export function nestYield(hen: Hen) {
  return hen.nest === null ? null : { itemId: COOP_ITEM_ID.ovo, qty: EGGS_PER_NEST, quality: hen.nest }
}

/** Moves the egg in a hen's nest to the bag, with its tier. */
export function takeEgg(doc: PlayerDoc, henId: number): FarmRefusal | null {
  const hen = henOf(doc, henId)
  if (!hen) return FARM_REFUSAL.noHen
  const egg = nestYield(hen)
  if (!egg) return FARM_REFUSAL.nestEmpty
  if (!fitsInBag(doc, [egg])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, egg.itemId, egg.qty, egg.quality)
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
  if (countOf(doc.inventory, item) < 1) return FARM_REFUSAL.notEnoughItems
  if (!fitsInBag(doc, [{ itemId: COOP_ITEM_ID.racao, qty: feed }], [{ itemId: item, qty: 1 }])) {
    return FARM_REFUSAL.bagFull
  }
  removeItem(doc.inventory, item, 1)
  addItem(doc.inventory, COOP_ITEM_ID.racao, feed)
  return null
}
