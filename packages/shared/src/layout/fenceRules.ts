import { FENCE_FARM_MAX, FENCE_ITEM, type FenceItemId } from '../constants/fence'
import { fenceLines } from '../farming/gardenFence'
import { GARDEN_START, gardenSizeFor } from '../farming/garden'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, countOf, removeItem, type ItemUnits } from '../inventory/inventory'
import { MAP_ID } from '../maps/mapIds'
import type { FenceRun, PlayerDoc } from '../player/PlayerDoc'
import { gardenOrigin } from './gardenLayout'
import { cellsBesideFence, fenceItemOf, fenceKey, splitsCells, touchesGarden } from './fences'
import {
  isNearGate,
  isOffMap,
  keepsEveryPath,
  keepsUseSides,
  shutsGroundOff,
  standingThings,
  walksFromGate,
  type GateWalks,
  type PlacementFarm,
} from './placement'

/**
 * Laying and storing the decoration fence (Lucas 2026-12-28). The client asks the same rules while the finger drags,
 * the server on every command.
 */

/** The farm as one drag finds it: what the check asks for every run, worked out once. */
export interface FenceSite {
  farm: PlacementFarm
  standing: ReturnType<typeof standingThings>
  before: GateWalks | undefined
}

export function fenceSite(farm: PlacementFarm): FenceSite | null {
  const map = farm.wilds.map
  if (!map) return null
  const { layout } = farm.doc
  return { farm, standing: standingThings(farm, map, layout), before: walksFromGate(farm, map, layout) }
}

/** Why one run may not lie on its edge, whatever the others do; null when it may. */
export function checkFenceEdge({ farm, standing }: FenceSite, run: FenceRun): FarmRefusal | null {
  const { doc, fieldOrigin } = farm
  const map = farm.wilds.map!
  const beside = cellsBesideFence(run)
  if (beside.some((cell) => isOffMap(map, cell))) return FARM_REFUSAL.spotTaken
  const there = doc.layout.fence?.find((each) => fenceKey(each) === fenceKey(run))
  // A gate goes in a standing run's place; nothing else shares an edge.
  if (there && (there.gate || !run.gate)) return FARM_REFUSAL.spotTaken
  if (fieldOrigin && touchesGarden(run, fenceLines(gardenOrigin(doc.layout, fieldOrigin), doc.garden ?? GARDEN_START)))
    return FARM_REFUSAL.spotTaken
  const second = doc.layout.secondGarden
  if (second && touchesGarden(run, fenceLines(second, gardenSizeFor(doc, 'second')))) return FARM_REFUSAL.spotTaken
  if (standing.some((cells) => splitsCells(run, cells))) return FARM_REFUSAL.spotTaken
  return beside.some((cell) => isNearGate(map, cell)) ? FARM_REFUSAL.nearGate : null
}

/** Why these runs may not all be laid together, or null. Never asks the Bolsa. */
export function checkFence(site: FenceSite, runs: readonly FenceRun[]): FarmRefusal | null {
  const { farm, before } = site
  for (const run of runs) {
    const refusal = checkFenceEdge(site, run)
    if (refusal) return refusal
  }
  const map = farm.wilds.map!
  const fence = withRuns(farm.doc.layout.fence, runs)
  if (fence.length > FENCE_FARM_MAX) return FARM_REFUSAL.fenceFull
  // A gate stops nobody, so it never shuts anything off.
  if (runs.every((run) => run.gate)) return null
  const walks = walksFromGate(farm, map, { ...farm.doc.layout, fence })
  if (shutsGroundOff(before, walks)) return FARM_REFUSAL.closesTheWay
  if (!keepsEveryPath(farm, walks, () => before)) return FARM_REFUSAL.cutsPath
  return keepsUseSides(walks, () => before) ? null : FARM_REFUSAL.blocksFront
}

/** The farm's runs with `added` laid, each new one in the place of what lay on its edge. */
function withRuns(fence: readonly FenceRun[] = [], added: readonly FenceRun[]): FenceRun[] {
  const keys = new Set(added.map(fenceKey))
  return [...fence.filter((run) => !keys.has(fenceKey(run))), ...added]
}

/** Lays runs from the Bolsa, all of them or none. A run a gate takes the place of goes back to the Bolsa. */
export function layFence(ctx: FarmContext, item: FenceItemId, edges: readonly FenceRun[]): FarmRefusal | null {
  const { doc, wilds } = ctx
  if (!wilds?.map || doc.location.mapId !== MAP_ID.farm) return FARM_REFUSAL.notMovable
  const runs = edges.map(({ u, v, dir }): FenceRun =>
    item === FENCE_ITEM.gate ? { u, v, dir, gate: true } : { u, v, dir },
  )
  if (new Set(runs.map(fenceKey)).size !== runs.length) return FARM_REFUSAL.spotTaken
  if (countOf(doc.inventory, item) < runs.length) return FARM_REFUSAL.notEnoughItems
  const site = fenceSite({ ...ctx, wilds })
  const refusal = site ? checkFence(site, runs) : FARM_REFUSAL.notMovable
  if (refusal) return refusal
  const replaced = fenceOn(doc, runs)
  const back = unitsOf(replaced)
  if (!fitsInBag(doc, back, [{ itemId: item, qty: runs.length }])) return FARM_REFUSAL.bagFull
  removeItem(doc.inventory, item, runs.length)
  for (const { itemId, qty } of back) addItem(doc.inventory, itemId, qty)
  doc.layout.fence = withRuns(doc.layout.fence, runs)
  return null
}

/** Puts standing runs back in the Bolsa, all of them or none. */
export function storeFence({ doc }: FarmContext, edges: readonly FenceRun[]): FarmRefusal | null {
  if (doc.location.mapId !== MAP_ID.farm) return FARM_REFUSAL.notMovable
  const runs = fenceOn(doc, edges)
  if (runs.length === 0 || runs.length !== edges.length) return FARM_REFUSAL.notMovable
  const back = unitsOf(runs)
  if (!fitsInBag(doc, back)) return FARM_REFUSAL.bagFull
  for (const { itemId, qty } of back) addItem(doc.inventory, itemId, qty)
  const left = doc.layout.fence!.filter((run) => !runs.includes(run))
  if (left.length > 0) doc.layout.fence = left
  else delete doc.layout.fence
  return null
}

/** The standing runs on these edges. */
function fenceOn(doc: PlayerDoc, edges: readonly FenceRun[]): FenceRun[] {
  const keys = new Set(edges.map(fenceKey))
  return (doc.layout.fence ?? []).filter((run) => keys.has(fenceKey(run)))
}

function unitsOf(runs: readonly FenceRun[]): ItemUnits[] {
  return Object.values(FENCE_ITEM)
    .map((itemId) => ({ itemId, qty: runs.filter((run) => fenceItemOf(run) === itemId).length }))
    .filter(({ qty }) => qty > 0)
}
