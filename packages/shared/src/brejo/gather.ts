import { sideWorkXp } from '../progress/sideWork'
import { awardXp } from '../progress/awardXp'
import { DAY_MS } from '../constants/time'
import { POSITION_SLACK_TILES, WORK_REACH_TILES } from '../constants/reach'
import { spendEnergy } from '../energy/energy'
import { FARM_REFUSAL } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem } from '../inventory/inventory'
import { MAP_ID } from '../maps/mapIds'
import type { PlayerDoc } from '../player/PlayerDoc'
import { BREJO_PAD, covered } from './maps'
import { brejoTideAt } from './tide'
import { BREJO_GATHER_ENERGY, BREJO_LARVAE_QTY } from './protocol'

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

export function gatherBrejo(doc: PlayerDoc, id: number, now: number, rain: boolean) {
  const node = BREJO_NODES[id]
  const { mapId, x, y } = doc.location
  if (
    !Number.isInteger(id) ||
    !node ||
    mapId !== MAP_ID.brejo ||
    (node.rain && !rain) ||
    (doc.brejoGathered?.[id] ?? 0) > now ||
    covered(brejoTideAt(now), node.u, node.v)
  )
    return FARM_REFUSAL.nothingToHarvest
  const { u, v, itemId } = node
  if (Math.hypot(x - BREJO_PAD - u - 0.5, y - BREJO_PAD - v - 0.5) > WORK_REACH_TILES + POSITION_SLACK_TILES)
    return 'too-far'
  const qty = itemId === 'larvas' ? BREJO_LARVAE_QTY : 1
  if (!fitsInBag(doc, [{ itemId, qty }])) return FARM_REFUSAL.bagFull
  if (!spendEnergy(doc.energy, BREJO_GATHER_ENERGY, now)) return FARM_REFUSAL.noEnergy
  addItem(doc.inventory, itemId, qty)
  awardXp(doc, sideWorkXp(doc.progress.level, BREJO_GATHER_ENERGY), now)
  doc.brejoGathered ??= {}
  doc.brejoGathered[id] = now + 2 * DAY_MS
  return undefined
}
