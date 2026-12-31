import { sideWorkXp } from '../progress/sideWork'
import { awardXp } from '../progress/awardXp'
import { DAY_MS } from '../constants/time'
import { POSITION_SLACK_TILES, WORK_REACH_TILES } from '../constants/reach'
import { hasEnergy, spendEnergy } from '../energy/energy'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem } from '../inventory/inventory'
import { MAP_ID } from '../maps/mapIds'
import type { PlayerDoc } from '../player/PlayerDoc'
import { BREJO_PAD, covered } from './maps'
import { brejoTideAt } from './tide'
import { BREJO_GATHER_ENERGY, BREJO_LARVAE_QTY } from './protocol'
import type { Vec2 } from '../iso/vector'

/** A find grows in the middle of its cell. */
const CELL_MIDDLE = 0.5

/** Stable keys in the save. The standing tile, not the decorative sprite, sets reach. */
export const BREJO_NODES = [
  { itemId: 'taboa', u: 15, v: 12, rain: false },
  { itemId: 'larvas', u: 2, v: 5, rain: false },
  { itemId: 'argila', u: 1, v: 3, rain: false },
  { itemId: 'aguape', u: 6, v: 5, rain: false },
  { itemId: 'larvas', u: 3, v: 4, rain: true },
] as const

/** Whether the player ever picked this in the Brejo: a node keeps its last pick for good. */
export function hasGatheredInBrejo(doc: PlayerDoc, itemId: string): boolean {
  return BREJO_NODES.some((node, id) => node.itemId === itemId && doc.brejoGathered?.[id] !== undefined)
}

/** How many of a find one pick gives. */
export const brejoFindQty = (itemId: string): number => (itemId === 'larvas' ? BREJO_LARVAE_QTY : 1)

/** Why a find cannot be picked now, wherever the player stands; null when it can. Changes nothing. */
export function checkBrejoGather(doc: PlayerDoc, id: number, now: number, rain: boolean): FarmRefusal | null {
  const node = BREJO_NODES[id]
  if (
    !node ||
    (node.rain && !rain) ||
    (doc.brejoGathered?.[id] ?? 0) > now ||
    covered(brejoTideAt(now), node.u, node.v)
  )
    return FARM_REFUSAL.nothingToHarvest
  const { itemId } = node
  if (!fitsInBag(doc, [{ itemId, qty: brejoFindQty(itemId) }])) return FARM_REFUSAL.bagFull
  return hasEnergy(doc.energy, BREJO_GATHER_ENERGY, now) ? null : FARM_REFUSAL.noEnergy
}

/** Where a find stands on the marsh's map (tiles). */
export function brejoFindAt(id: number): Vec2 {
  const { u, v } = BREJO_NODES[id]!
  return { x: BREJO_PAD + u + CELL_MIDDLE, y: BREJO_PAD + v + CELL_MIDDLE }
}

export function gatherBrejo(doc: PlayerDoc, id: number, now: number, rain: boolean) {
  const { mapId, x, y } = doc.location
  const refusal = checkBrejoGather(doc, id, now, rain)
  if (mapId !== MAP_ID.brejo || refusal === FARM_REFUSAL.nothingToHarvest) return FARM_REFUSAL.nothingToHarvest
  const { itemId } = BREJO_NODES[id]!
  const at = brejoFindAt(id)
  if (Math.hypot(x - at.x, y - at.y) > WORK_REACH_TILES + POSITION_SLACK_TILES) return 'too-far'
  if (refusal) return refusal
  spendEnergy(doc.energy, BREJO_GATHER_ENERGY, now)
  addItem(doc.inventory, itemId, brejoFindQty(itemId))
  awardXp(doc, sideWorkXp(doc.progress.level, BREJO_GATHER_ENERGY), now)
  doc.brejoGathered ??= {}
  doc.brejoGathered[id] = now + 2 * DAY_MS
  return undefined
}
