import { ENERGY_COST, hasEnergy, spendEnergy } from '../energy/energy'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import { countOf, removeItem } from '../inventory/inventory'
import { TREE_SEED } from '../items/treeSeed'
import { cellsOfPiece, type Cell } from './growthGround'
import { freeGrassNow, type Standing } from './wildGrowth'
import { pieceAt } from './wildCollision'
import { isTreeFrame, TREE_SEED_GROW_MS, TREE_SEED_TREE, WILD_FRAME } from './wildSheets'

/**
 * Planting a tree seed on the farm's grass (#150): the only way a new tree starts on a farm besides a stump left in
 * the ground (#149). The seed goes in a free grass cell (FreeGrass: grass all round, nothing on it, nothing solid beside
 * it, not near the gate nor in the garden's field) with room for the grown tree's footprint and away from other trees.
 * Weeds and other loose things may stand beside it (Lucas 2026-12-24: reforesting a farm was too hard). It is
 * stored as a wild thing of its own (a `wilds` key from `doc.wildGrowth.nextId`, its foot in `at`): the hole with the
 * seed and when it is a tree (`regrowAt`); its sprout and sapling come from the time (`plantedTreeNow`), with no
 * watering, so a restart changes nothing.
 */

/**
 * Cells (Chebyshev, foot to foot) a planted seed keeps from any other tree, stump or planted seed: one grass cell
 * between them (Lucas 2026-12-24, it was two), so each tree still reads and the farmer walks and chops between them.
 */
export const TREE_PLANT_SPACING = 2
/** Energy planting a tree seed costs: the same as sowing a plot. */
export const TREE_PLANT_ENERGY = ENERGY_COST.plant

/** A seed goes in the middle of its cell. */
const CELL_MIDDLE = 0.5

/** Frames that are a tree at some stage: grown, felled to a stump, regrowing, or planted. */
const TREE_STAGES: ReadonlySet<string> = new Set([
  WILD_FRAME.stump,
  WILD_FRAME.stumpSapling,
  WILD_FRAME.seedHole,
  WILD_FRAME.seedSprout,
  WILD_FRAME.seedSapling,
])

export function isTreeStage(frame: string): boolean {
  return TREE_STAGES.has(frame) || isTreeFrame(frame)
}

/** Whether a tree seed from the bag can go in this cell now. */
export function checkPlantTree(ctx: FarmContext, u: number, v: number): FarmRefusal | null {
  if (countOf(ctx.doc.inventory, TREE_SEED.id) < 1) return FARM_REFUSAL.noSeed
  if (!hasRoomForTree(ctx, { u, v })) return FARM_REFUSAL.noRoomForTree
  if (!hasEnergy(ctx.doc.energy, TREE_PLANT_ENERGY, ctx.now)) return FARM_REFUSAL.noEnergy
  return null
}

/** Plants a tree seed in a cell; returns the planted thing's `wilds` key, or why not. */
export function plantTree(ctx: FarmContext, u: number, v: number): number | FarmRefusal {
  const refusal = checkPlantTree(ctx, u, v)
  if (refusal) return refusal
  const { doc, now } = ctx
  spendEnergy(doc.energy, TREE_PLANT_ENERGY, now)
  removeItem(doc.inventory, TREE_SEED.id, 1)
  const id = doc.wildGrowth.nextId++
  doc.wilds[id] = {
    stage: WILD_FRAME.seedHole,
    hits: 0,
    regrowAt: now + TREE_SEED_GROW_MS,
    at: { u: u + CELL_MIDDLE, v: v + CELL_MIDDLE },
  }
  return id
}

/** Weeds, twigs and forage: they block nobody, so a tree may be planted right beside them (never on them). */
function isLoose(thing: Standing): boolean {
  return !thing.solid && !isTreeStage(thing.stage)
}

/**
 * Free grass in the cell and under the grown tree's footprint, and no tree, stump or planted seed within
 * TREE_PLANT_SPACING. A farm with no ground to grow on (no map wild pieces) has room for none.
 */
function hasRoomForTree(ctx: FarmContext, cell: Cell): boolean {
  const wilds = ctx.wilds
  if (!wilds?.growth) return false
  const { grass, standing } = freeGrassNow(ctx, wilds, wilds.growth, [], undefined, isLoose)
  if (!grass.isFree(cell.u, cell.v)) return false
  const template = wilds.templateOf(TREE_SEED_TREE)
  if (template) {
    const tree = pieceAt(template, { u: cell.u + CELL_MIDDLE, v: cell.v + CELL_MIDDLE })
    if (!cellsOfPiece(tree).every((taken) => grass.isFree(taken.u, taken.v))) return false
  }
  return !standing.some((thing) => isTreeStage(thing.frame) && areTreesTooClose(thing.foot, cell))
}

/** Whether two trees (their foot cells) stand closer than TREE_PLANT_SPACING (also for seeds still to be planted). */
export function areTreesTooClose(a: Cell, b: Cell): boolean {
  return Math.max(Math.abs(a.u - b.u), Math.abs(a.v - b.v)) < TREE_PLANT_SPACING
}
