import { treeForFrame, inFruitSeason, orchardFrame, FRUIT_OFF_MULTIPLIER, type FruitTree } from '../items/treeSapling'
import { fitsInBagAtAnyQuality } from '../inventory/bag'
import { rollQuality, SEASON_STAR_CAP } from '../quality/harvestQuality'
import { DAY_MS } from '../constants/time'
import { hasEnergy, spendEnergy } from '../energy/energy'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import { addItem, type ItemUnits } from '../inventory/inventory'
import { fitsInBag, UNPICKED_ITEM } from '../inventory/bag'
import { seedsUnlockedAt } from '../items/catalogue'
import { sideWorkXp } from '../progress/sideWork'
import { awardXp } from '../progress/awardXp'
import {
  blowsToCut,
  WILD_FRAME,
  WILD_TOOL,
  isBigTreeFrame,
  stumpRegrowMs,
  stumpSheetOf,
  wildSheetOf,
  type WildAfter,
  type WildDrops,
  type WildSheet,
} from './wildSheets'
import { BIOME_PACE } from '../constants/biomePace'
import type { EpochMs, ItemStack, PlayerDoc, WildPlace, WildState } from '../player/PlayerDoc'
import { fallenRootOf, fallenTreeLookOf } from './fallenTrees'
import { addRockMark } from './rockMarks'
import { isGrownWildId } from './wildIds'
import { placeOfWild, storedStage, treeOfStump, wildNow, wildSpotOf, type WildSpot } from './wildSpots'

/** Units of one item a cut put in the bag. */
export interface WildDrop {
  itemId: string
  qty: number
}

/** What one blow did, for the client's motion and sound (the doc holds the state). */
export interface CutResult {
  pieceId: number
  /** The frame the blow struck. */
  stage: string
  /** Whether this blow brought it down. */
  felled: boolean
  /** Blows still needed (0 once felled). */
  hitsLeft: number
  /** What stands after the blow: the same stage, a stump, or null (clear ground). */
  standing: string | null
  /** What fell into the bag (empty until felled). */
  drops: WildDrop[]
  xp: number
  levelsGained: number
}

function spotOf(ctx: FarmContext, pieceId: number): WildSpot | undefined {
  return ctx.wilds && wildSpotOf(ctx.doc, ctx.wilds, pieceId, ctx.now)
}

/** Blows this player's tool still has to give a thing already struck `struck` times (on the hill, by anyone). */
export function blowsLeft(doc: PlayerDoc, sheet: WildSheet, struck: number): number {
  // Struck enough for this better axe: the next blow fells it.
  return Math.max(1, blowsToCut(sheet, toolTier(doc, sheet)) - struck)
}

/** The tier the player's tool has for this wild thing's tool. */
function toolTier(doc: PlayerDoc, sheet: WildSheet): number {
  if (sheet.tool === null) return 0
  return doc.tools.tiers[sheet.tool] ?? 0
}

/** The sheet of what stands on a spot: a stump's depends on the tree it was. */
function sheetOf(ctx: FarmContext, spot: WildSpot, stage: string): WildSheet | undefined {
  const isStump = storedStage(stage) === WILD_FRAME.stump
  return isStump ? stumpSheetOf(treeOfStump(spot, ctx.doc.wilds[spot.id])) : wildSheetOf(stage)
}

/** The planted tree with ripe fruit on it now under this `wilds` key, or undefined. */
export function ripeFruitTree(doc: PlayerDoc, pieceId: number, now: EpochMs): FruitTree | undefined {
  const state = isGrownWildId(pieceId) ? doc.wilds[pieceId] : undefined
  const tree = state?.stage ? treeForFrame(state.stage) : undefined
  return tree && state && orchardFrame(state, now) === tree.tree ? tree : undefined
}

/** Takes all the ripe fruit off a tree, at the stars its owner gets; the next ones start growing now. */
export function takeFruit(ctx: FarmContext, pieceId: number, tree: FruitTree): ItemStack {
  const state = ctx.doc.wilds[pieceId]!
  // Ripe fruit keeps its season until collection. The next interval starts at collection.
  const quality = rollQuality(
    {
      care: 1,
      levelsAbove: ctx.doc.progress.level - tree.level,
      maxStars: inFruitSeason(tree, state.regrowAt!) ? undefined : SEASON_STAR_CAP,
    },
    ctx.random ?? (() => 1),
  )
  state.stage = tree.tree + '_adulta'
  state.hits = 0
  state.regrowAt = ctx.now + tree.interval * DAY_MS * (inFruitSeason(tree, ctx.now) ? 1 : FRUIT_OFF_MULTIPLIER)
  return { itemId: tree.fruit, qty: tree.units, quality }
}

/**
 * Why the player cannot clear a wild thing now. A planted fruit tree is only cut down when that is what they asked for
 * (`fells`): picking its fruit is the same command, and one late pick must never take the tree out.
 */
export function checkCut(ctx: FarmContext, pieceId: number, fells = false): FarmRefusal | null {
  const spot = spotOf(ctx, pieceId)
  if (!spot) return FARM_REFUSAL.notWild
  const now = wildNow(ctx.doc, ctx.ground, spot, ctx.now)
  const tree = now.stage && treeForFrame(now.stage)
  if (tree) {
    const isPlanted = isGrownWildId(pieceId) && !!ctx.doc.wilds[pieceId]?.regrowAt
    const isRipe = ripeFruitTree(ctx.doc, pieceId, ctx.now) !== undefined
    if (fells && isPlanted)
      return isRipe ? FARM_REFUSAL.fruitOnTree : checkBlow(ctx.doc, wildSheetOf(now.stage!)!, ctx.now)
    if (!isRipe) return FARM_REFUSAL.notRipe
    return fitsInBagAtAnyQuality(ctx.doc, tree.fruit, tree.units) ? null : FARM_REFUSAL.bagFull
  }
  const sheet = now.stage === null ? undefined : sheetOf(ctx, spot, now.stage)
  return sheet ? checkBlow(ctx.doc, sheet, ctx.now) : FARM_REFUSAL.nothingToCut
}

/** Why the player cannot strike a thing of this kind now, wherever it stands: their tool, their Bolsa, their energy. */
export function checkBlow(doc: PlayerDoc, sheet: WildSheet, now: EpochMs): FarmRefusal | null {
  if (toolTier(doc, sheet) < sheet.minTier) return FARM_REFUSAL.toolTooWeak
  if (!fitsInBag(doc, mostDrops(sheet.drops))) return FARM_REFUSAL.bagFull
  if (!hasEnergy(doc.energy, sheet.energyPerHit, now)) return FARM_REFUSAL.noEnergy
  return null
}

/**
 * The most a wild thing can give when it falls (#410): every blow asks the Bolsa for room for all of it, so a tree
 * is never struck when its wood could not be taken.
 */
function mostDrops(drops: WildDrops): ItemUnits[] {
  const most: ItemUnits[] = drops.max > 0 ? [{ itemId: drops.itemId, qty: drops.max }] : []
  if (drops.seedOdds > 0) most.push(UNPICKED_ITEM)
  if (drops.extra) most.push({ itemId: drops.extra.itemId, qty: 1 })
  return most
}

/**
 * One blow of the foice or the machado on a wild piece. Weeds fall at once; a tree takes a few blows and leaves its
 * stump, which grows back into it unless pulled; pulling the stump ends the tree and may give a tree seed (#149). The last blow rolls the drops (server dice; the prediction's dice give the
 * least wood and no seed). Every blow gives side-work XP for its energy (levels.md). A fruit tree gives its ripe fruit,
 * or comes out by the root with its sapling when the player asked to cut it down (`fells`).
 */
export function cutWild(ctx: FarmContext, pieceId: number, fells = false): CutResult | FarmRefusal {
  const refusal = checkCut(ctx, pieceId, fells)
  if (refusal) return refusal
  const spot = spotOf(ctx, pieceId)!
  const before = wildNow(ctx.doc, ctx.ground, spot, ctx.now)
  const stage = before.stage!
  const tree = treeForFrame(stage)
  if (tree && !fells) {
    const { itemId, qty, quality } = takeFruit(ctx, pieceId, tree)
    addItem(ctx.doc.inventory, itemId, qty, quality)
    return {
      pieceId,
      stage,
      felled: true,
      hitsLeft: 0,
      standing: ctx.doc.wilds[pieceId]!.stage,
      drops: [{ itemId, qty }],
      xp: 0,
      levelsGained: 0,
    }
  }
  const sheet = sheetOf(ctx, spot, stage)!
  spendEnergy(ctx.doc.energy, sheet.energyPerHit, ctx.now)
  const xp = sideWorkXp(ctx.doc.progress.level, sheet.energyPerHit)
  const levelsGained = awardXp(ctx.doc, xp, ctx.now)

  const hits = before.hits + 1
  const hitsLeft = blowsLeft(ctx.doc, sheet, before.hits) - 1
  if (hitsLeft > 0) {
    if (tree) {
      // It keeps growing on its own time: only the blow is written down.
      ctx.doc.wilds[pieceId]!.hits = hits
      return { pieceId, stage, felled: false, hitsLeft, standing: stage, drops: [], xp, levelsGained }
    }
    // A stump struck and left keeps growing back on its time.
    ctx.doc.wilds[spot.id] = {
      stage: storedStage(stage),
      hits,
      regrowAt: before.regrowAt,
      at: placeOfWild(ctx.doc, spot.id),
      ...plantedTreeOf(ctx, spot, stage),
    }
    return { pieceId, stage, felled: false, hitsLeft, standing: stage, drops: [], xp, levelsGained }
  }

  const drops = rollDrops(ctx, sheet.drops)
  for (const drop of drops) addItem(ctx.doc.inventory, drop.itemId, drop.qty)
  if (sheet.tool === WILD_TOOL.picareta) addRockMark(ctx.doc, spot, ctx.now)
  const { after } = sheet
  // A thing that grew by itself and leaves clear ground is gone for good: its entry goes (#147).
  if (after.stage === null && isGrownWildId(spot.id)) {
    delete ctx.doc.wilds[spot.id]
    return { pieceId, stage, felled: true, hitsLeft: 0, standing: null, drops, xp, levelsGained }
  }
  ctx.doc.wilds[spot.id] = {
    stage: after.stage,
    hits: 0,
    regrowAt: regrowAtAfter(ctx, spot, after),
    at: placeAfter(ctx, spot.id, stage),
    ...plantedTreeOf(ctx, spot, stage),
  }
  return { pieceId, stage, felled: true, hitsLeft: 0, standing: after.stage, drops, xp, levelsGained }
}

/** Which big tree a planted one is: its stump has no map piece to tell. */
function plantedTreeOf(ctx: FarmContext, spot: WildSpot, stage: string): Pick<WildState, 'tree'> {
  const tree = isBigTreeFrame(stage) && isGrownWildId(spot.id) ? stage : ctx.doc.wilds[spot.id]?.tree
  return tree ? { tree } : {}
}

/** When what a blow left is back: a stump at its farm's own pace (#361), the rest after its sheet's time. */
function regrowAtAfter(ctx: FarmContext, spot: WildSpot, after: WildAfter): EpochMs | null {
  if (after.stage === WILD_FRAME.stump) {
    const tree = treeOfStump(spot, ctx.doc.wilds[spot.id])
    return ctx.now + stumpRegrowMs(tree, BIOME_PACE[ctx.doc.farm.biome])
  }
  return after.regrowMs === null ? null : ctx.now + after.regrowMs
}

/**
 * Where what a blow leaves stands: where the thing stood, except for a tree lying blown down (#305), whose stump stands
 * at its root, back on the map's own spot when the tree stood there.
 */
function placeAfter(ctx: FarmContext, id: number, stage: string): WildPlace | null {
  const at = placeOfWild(ctx.doc, id)
  const look = fallenTreeLookOf(stage)
  if (!look || !at) return at
  const root = fallenRootOf(look, at)
  const mapSpot = ctx.wilds?.get(id)
  const onMapSpot =
    mapSpot &&
    Math.abs(mapSpot.position.x - root.u) < SAME_PLACE_TILES &&
    Math.abs(mapSpot.position.y - root.v) < SAME_PLACE_TILES
  return onMapSpot ? null : root
}

/** Two places this close (tiles) are the same: a root worked back from a lying tree's foot carries rounding. */
const SAME_PLACE_TILES = 1e-6

function rollDrops(ctx: FarmContext, drops: WildDrops): WildDrop[] {
  const random = ctx.random ?? Math.random
  // A higher roll gives less, so the prediction's roll of 1 shows the least until the server's roll arrives.
  const span = drops.max - drops.min + 1
  const qty = drops.max - Math.min(span - 1, Math.floor(random() * span))
  const result: WildDrop[] = qty > 0 ? [{ itemId: drops.itemId, qty }] : []
  if (drops.seedOdds > 0 && random() < drops.seedOdds) {
    const seeds = seedsUnlockedAt(ctx.doc.progress.level)
    const pick = seeds[Math.min(seeds.length - 1, Math.floor(random() * seeds.length))]
    if (pick) result.push({ itemId: pick.seedId, qty: 1 })
  }
  if (drops.extra && (drops.extra.odds >= 1 || random() < drops.extra.odds))
    result.push({ itemId: drops.extra.itemId, qty: 1 })
  return result
}
