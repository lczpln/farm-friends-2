import { DAY_MS } from '../constants/time'
import { ENERGY_COST, hasEnergy, spendEnergy } from '../energy/energy'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import { countOf, removeItem } from '../inventory/inventory'
import { isTreeSeedId, TREE_SEED } from '../items/treeSeed'
import { treeForSapling, treeForFrame, type FruitTree } from '../items/treeSapling'
import { cellsOfPiece, type Cell } from './growthGround'
import { pieceAt } from './wildCollision'
import { fruitTreesTooClose, plantedFootOf, TreeRoom } from './treeRoom'
import { freeGrassNow, type Standing } from './wildGrowth'
import { isTreeFrame, TREE_SEED_GROWTH, TREE_SEED_TREE, WILD_FRAME } from './wildSheets'

/**
 * Planting a tree seed on the farm's grass (#150): the only way a new tree starts on a farm besides a stump left in
 * the ground (#149). The seed goes in a free grass cell (FreeGrass: grass all round, nothing on it, nothing solid beside
 * it, not near the gate nor in the garden's field) with room for the grown tree beside the others (TreeRoom).
 * Weeds and other loose things may stand beside it (Lucas 2026-12-24: reforesting a farm was too hard). It is
 * stored as a wild thing of its own (a `wilds` key from `doc.wildGrowth.nextId`, its foot in `at`): the hole with the
 * seed and when it is a tree (`regrowAt`); its sprout and sapling come from the time (`plantedTreeNow`), with no
 * watering, so a restart changes nothing.
 */

/** Energy planting a tree seed costs: the same as sowing a plot. */
export const TREE_PLANT_ENERGY = ENERGY_COST.plant

/** Frames that are a tree at some stage: grown, felled to a stump, regrowing, or planted. */
const TREE_STAGES: ReadonlySet<string> = new Set([
  WILD_FRAME.stump,
  WILD_FRAME.stumpSapling,
  WILD_FRAME.pineStumpSapling,
  WILD_FRAME.seedHole,
  WILD_FRAME.seedSprout,
  WILD_FRAME.seedSapling,
  WILD_FRAME.pineSapling,
])

export function isTreeStage(frame: string): boolean {
  return !!treeForFrame(frame) || TREE_STAGES.has(frame) || isTreeFrame(frame)
}

type SownTree = Cell & { seedId?: string }

/** The preview and server use the same room, energy and bag checks for both planting routes. */
export function checkPlantTree(
  ctx: FarmContext,
  u: number,
  v: number,
  sown: readonly SownTree[] = [],
  item: string = TREE_SEED.id,
): FarmRefusal | null {
  const fruit = treeForSapling(item)
  if (!isTreeSeedId(item) && !fruit) return FARM_REFUSAL.noSeed
  if (fruit && ctx.doc.progress.level < fruit.level) return FARM_REFUSAL.locked
  if (countOf(ctx.doc.inventory, item) < 1) return FARM_REFUSAL.noSeed
  const noRoom = treeRoomRefusal(ctx, { u, v }, sown, item, fruit)
  if (noRoom) return noRoom
  if (!hasEnergy(ctx.doc.energy, TREE_PLANT_ENERGY, ctx.now)) return FARM_REFUSAL.noEnergy
  return null
}

/** Plants a tree seed in a cell; returns the planted thing's `wilds` key, or why not. */
export function plantTree(ctx: FarmContext, u: number, v: number, item: string = TREE_SEED.id): number | FarmRefusal {
  const refusal = checkPlantTree(ctx, u, v, [], item)
  if (refusal) return refusal
  const { doc, now } = ctx
  spendEnergy(doc.energy, TREE_PLANT_ENERGY, now)
  removeItem(doc.inventory, item, 1)
  // Keep the canonical saved seed hole. plantedTreeNow derives every frame from the time remaining.
  const fruit = treeForSapling(item)
  const seed = isTreeSeedId(item) ? TREE_SEED_GROWTH[item] : undefined
  const id = doc.wildGrowth.nextId++
  doc.wilds[id] = {
    stage: fruit ? fruit.tree + '_muda' : WILD_FRAME.seedHole,
    hits: 0,
    regrowAt: now + (fruit ? fruit.first * DAY_MS : seed!.growMs),
    at: plantedFootOf({ u, v }),
    ...(seed && seed.tree !== TREE_SEED_TREE && { tree: seed.tree }),
  }
  return id
}

/**
 * Weeds, twigs and forage block nobody, so a tree may be planted right beside them (never on them); beside another tree
 * TreeRoom says how close.
 */
function isTightBesideTree(thing: Standing): boolean {
  return !thing.solid || isTreeStage(thing.stage)
}

/** Why a tree has no room in the cell now, or null; `sown`: seeds marked and still to be planted, which keep their room. */
function treeRoomRefusal(
  ctx: FarmContext,
  cell: Cell,
  sown: readonly SownTree[],
  item: string,
  fruit?: FruitTree,
): FarmRefusal | null {
  const wilds = ctx.wilds
  // A farm with no ground to grow on (no map wild pieces) has room for none.
  if (!wilds?.growth) return FARM_REFUSAL.noRoomForTree
  const { grass, standing } = freeGrassNow(ctx, wilds, wilds.growth, [], undefined, isTightBesideTree)
  const trees = standing.filter((thing) => isTreeStage(thing.stage)).map((thing) => thing.foot)
  const solid = standing.filter((thing) => thing.solid).flatMap((thing) => thing.cells)
  const fruitTrees = standing.filter((thing) => treeForFrame(thing.stage)).map((thing) => thing.foot)
  // A seed already queued in the client reserves its adult footprint too.
  for (const seed of sown) {
    const other = treeForSapling(seed.seedId)
    if (!other) continue
    fruitTrees.push(seed)
    const piece = wilds.templateOf(other.tree)
    if (piece) {
      const cells = cellsOfPiece(pieceAt(piece, plantedFootOf(seed)))
      grass.takeOnly(cells)
      solid.push(...cells)
    }
  }
  if (fruit && fruitTrees.some((other) => fruitTreesTooClose(other, cell))) return FARM_REFUSAL.fruitTreesTooClose
  const tree = fruit?.tree ?? (isTreeSeedId(item) ? TREE_SEED_GROWTH[item].tree : TREE_SEED_TREE)
  const template = wilds.templateOf(tree)
  return new TreeRoom({ grass, trees: [...trees, ...sown], solid, template }).refusal(cell)
}
