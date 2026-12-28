import { ORCHARD, treeForFrame, type FruitTree } from '../items/treeSapling'
import { COMMON_PACE, type BiomePace } from '../constants/biomePace'
import { DAY_MS } from '../constants/time'
import { forageFrame, FORAGE, MATERIAL_ID, type MaterialId } from '../items/materials'
import { BIG_TREE_SEED, PINE_SEED, TREE_SEED, type TreeSeedId } from '../items/treeSeed'
import type { ToolId } from '../player/PlayerDoc'
import { FALLEN_TREES, isFallenTree } from './fallenTrees'

/**
 * Wild things on the farm the player cuts (Lucas 2026-12-10, thread "Cortar lenha e mato na fazenda"): tall weeds with
 * the foice, small trees and stumps with the machado, small rocks with the picareta (Lucas 2026-12-11, thread "Minerar
 * pedras com picareta na fazenda"). Big trees and big rocks wait for the bronze tools (economy-balance.md tool table).
 * Each sheet is keyed by the atelier frame that stands on the map.
 */

export const WILD_TOOL = { foice: 'foice', machado: 'machado', picareta: 'picareta' } as const satisfies Record<
  string,
  ToolId
>
export type WildTool = (typeof WILD_TOOL)[keyof typeof WILD_TOOL]

/** Atelier frames of the wild pieces. */
export const WILD_FRAME = {
  weeds: 'mato',
  smallTree: 'arvore_nova',
  /** The big tree a big tree's seed grows into; the maps have it in other shapes too (BIG_TREE_FRAMES). */
  bigTree: 'arvore',
  /** The other big tree, with a seed of its own (Lucas 2026-12-27). */
  pine: 'pinheiro',
  stump: 'toco',
  /** A stump with a sapling growing from it: about 2 days before it is a tree again (#149, art #151). */
  stumpSapling: 'toco_muda',
  /** A pine's stump: a little pine grows from it (Lucas 2026-12-27). */
  pineStumpSapling: 'toco_muda-pinheiro',
  /** A tree seed just planted on grass (#150, art #151): a mound with the seed's top showing. */
  seedHole: 'arvore-cova',
  /** The planted seed's sprout: more than 2 days before it is a tree (#150). */
  seedSprout: 'arvore-broto',
  /** The planted seed's sapling: about 2 days before it is a tree, the same cue as a stump's (#150). */
  seedSapling: 'arvore_muda',
  /** A planted pine's sapling, already a little pine. */
  pineSapling: 'pinheiro_muda',
  twigs: 'gravetos',
  smallRock: 'rocha_pequena',
  bigRock: 'rocha_grande',
} as const

/** Tool tier that fells big trees: bronze, the one after the starting iron (economy-balance.md, "+ árvore grande"). */
export const BIG_TREE_AXE_TIER = 1
/** Tool tier that breaks big rocks: bronze too (Lucas 2026-12-11: like the axe). */
export const BIG_ROCK_PICKAXE_TIER = 1

/** What one cut-down stage gives, rolled by the server's dice. */
export interface WildDrops {
  itemId: MaterialId
  min: number
  max: number
  /** Odds of also finding one seed the player has unlocked (weeds only). */
  seedOdds: number
  /** One unit of a set item found with these odds (a pulled stump's tree seed, #149), or none. */
  extra: WildExtraDrop | null
}

export interface WildExtraDrop {
  itemId: string
  odds: number
}

/** What stands after the last blow. */
export interface WildAfter {
  /** The frame left standing (a tree leaves its stump), or null for clear ground. */
  stage: string | null
  /** The map's piece grows back after this long, or never (null). */
  regrowMs: number | null
}

export interface WildSheet {
  /** The tool that cuts it, or null for what the farmer picks up by hand. */
  tool: WildTool | null
  /** The least tier of the tool that cuts it. */
  minTier: number
  /** Blows to bring it down with the weakest tool that cuts it (`blowsToCut`); each blow costs `energyPerHit`. */
  hits: number
  energyPerHit: number
  drops: WildDrops
  after: WildAfter
}

/** The last days of a stump's wait show a sapling on it, the same cue as a planted seed's (#149, #150). */
export const STUMP_SAPLING_LAST_MS = 2 * DAY_MS

/** How a planted tree seed grows, with no watering: the hole with the seed, then its sprout, its sapling and the tree. */
export interface TreeSeedGrowth {
  /** The tree it grows into. */
  tree: string
  growMs: number
  sproutAtMs: number
  saplingAtMs: number
}

/** A big tree's wait, whichever tree it is. */
const BIG_TREE_GROWTH = { growMs: 8 * DAY_MS, sproutAtMs: 3 * DAY_MS, saplingAtMs: 6 * DAY_MS } as const

/**
 * The common seed is a small tree, the one the starting axe fells; a big tree's takes longer
 * for about three times the wood. Each is 2 days later than its stump left in the ground (Lucas 2026-12-27). The sapling shows for the last 2 days, as on a stump.
 */
export const TREE_SEED_GROWTH: Readonly<Record<TreeSeedId, TreeSeedGrowth>> = {
  [TREE_SEED.id]: {
    tree: WILD_FRAME.smallTree,
    growMs: 6 * DAY_MS,
    sproutAtMs: 2 * DAY_MS,
    saplingAtMs: 4 * DAY_MS,
  },
  [BIG_TREE_SEED.id]: { tree: WILD_FRAME.bigTree, ...BIG_TREE_GROWTH },
  [PINE_SEED.id]: { tree: WILD_FRAME.pine, ...BIG_TREE_GROWTH },
}
/** The common seed's tree: what stands for any planted tree where only its room counts. */
export const TREE_SEED_TREE = TREE_SEED_GROWTH[TREE_SEED.id].tree
/** The tree a stump the farm map starts with grows into (it had no tree felled before it). */
export const MAP_STUMP_TREE = WILD_FRAME.smallTree
/**
 * Half the stumps pulled out give a tree seed; felling gives none (#149: seeds no longer pile up). Every tree's stump has
 * the same odds, of its own seed (Lucas 2026-12-27).
 */
export const STUMP_TREE_SEED_ODDS = 0.5
/** Dry twigs fall again under the trees (Lucas 2026-12-10: "Catar à mão: 1 lenha, voltam"). */
export const TWIGS_REGROW_MS = 2 * DAY_MS
/** Weeds may hide a seed (Lucas 2026-12-10). */
export const WEEDS_SEED_ODDS = 0.15

const WEEDS: WildSheet = {
  tool: WILD_TOOL.foice,
  minTier: 0,
  hits: 1,
  energyPerHit: 1,
  drops: { itemId: MATERIAL_ID.capim, min: 1, max: 1, seedOdds: WEEDS_SEED_ODDS, extra: null },
  // Cut weeds do not come back in place: new ones grow on free grass (#148, wildGrowth.ts).
  after: { stage: null, regrowMs: null },
}

const SMALL_TREE: WildSheet = {
  tool: WILD_TOOL.machado,
  minTier: 0,
  hits: 3,
  energyPerHit: 2,
  drops: { itemId: MATERIAL_ID.lenha, min: 2, max: 4, seedOdds: 0, extra: null },
  after: { stage: WILD_FRAME.stump, regrowMs: COMMON_PACE.stumpRegrowMs.small },
}

const BIG_TREE: WildSheet = {
  tool: WILD_TOOL.machado,
  minTier: BIG_TREE_AXE_TIER,
  hits: 5,
  energyPerHit: 2,
  drops: { itemId: MATERIAL_ID.lenha, min: 8, max: 12, seedOdds: 0, extra: null },
  after: { stage: WILD_FRAME.stump, regrowMs: COMMON_PACE.stumpRegrowMs.big },
}

/**
 * Pulling a stump out gives a little more wood, maybe a tree seed, and ends the tree there (design 6c: the player's
 * choice); with its sapling it is pulled the same way.
 */
const STUMP: WildSheet = {
  tool: WILD_TOOL.machado,
  minTier: 0,
  hits: 2,
  energyPerHit: 2,
  drops: {
    itemId: MATERIAL_ID.lenha,
    min: 1,
    max: 2,
    seedOdds: 0,
    extra: { itemId: TREE_SEED.id, odds: STUMP_TREE_SEED_ODDS },
  },
  after: { stage: null, regrowMs: null },
}

/** The stump of each tree gives that tree's own seed (Lucas 2026-12-27). */
const stumpGiving = (seedId: TreeSeedId): WildSheet => ({
  ...STUMP,
  drops: { ...STUMP.drops, extra: { itemId: seedId, odds: STUMP_TREE_SEED_ODDS } },
})
const STUMP_BY_SEED: Readonly<Record<TreeSeedId, WildSheet>> = {
  [TREE_SEED.id]: STUMP,
  [BIG_TREE_SEED.id]: stumpGiving(BIG_TREE_SEED.id),
  [PINE_SEED.id]: stumpGiving(PINE_SEED.id),
}

/**
 * A big tree a storm blew down (#305): any axe chops it, 5 blows of 1 energy, twice the wood of a felled big tree,
 * and the stump stays at its root (it grows back, pulling it may give the tree seed).
 */
const FALLEN_TREE: WildSheet = {
  tool: WILD_TOOL.machado,
  minTier: 0,
  hits: 5,
  energyPerHit: 1,
  drops: { itemId: MATERIAL_ID.lenha, min: 16, max: 24, seedOdds: 0, extra: null },
  after: { stage: WILD_FRAME.stump, regrowMs: COMMON_PACE.stumpRegrowMs.big },
}

/**
 * A planted fruit tree is felled as the small tree is, but comes out by the root and gives its sapling back whole
 * (Lucas 2026-12-28): a stump would grow it again beside the sapling. Its frame with ripe fruit has no sheet: only the
 * fruit is taken then.
 */
const fruitTreeGiving = ({ sapling }: FruitTree): WildSheet => ({
  ...SMALL_TREE,
  drops: { ...SMALL_TREE.drops, extra: { itemId: sapling, odds: 1 } },
  after: { stage: null, regrowMs: null },
})

/** One still growing its trunk: a single blow, and no wood. */
const youngFruitTreeGiving = (tree: FruitTree): WildSheet => {
  const grown = fruitTreeGiving(tree)
  return { ...grown, hits: 1, drops: { ...grown.drops, min: 0, max: 0 } }
}

/** Twigs are picked up by hand: a little wood before the axe pays (Lucas 2026-12-10). */
const TWIGS: WildSheet = {
  tool: null,
  minTier: 0,
  hits: 1,
  energyPerHit: 1,
  drops: { itemId: MATERIAL_ID.lenha, min: 1, max: 1, seedOdds: 0, extra: null },
  after: { stage: null, regrowMs: TWIGS_REGROW_MS },
}

/**
 * A small rock breaks in two blows of the starting picareta into a few stones (Lucas 2026-12-11). A broken rock does
 * not come back in its place: new ones grow on free grass (#147, wildGrowth.ts).
 */
const SMALL_ROCK: WildSheet = {
  tool: WILD_TOOL.picareta,
  minTier: 0,
  hits: 2,
  energyPerHit: 2,
  drops: { itemId: MATERIAL_ID.pedra, min: 1, max: 3, seedOdds: 0, extra: null },
  after: { stage: null, regrowMs: null },
}

const BIG_ROCK: WildSheet = {
  tool: WILD_TOOL.picareta,
  minTier: BIG_ROCK_PICKAXE_TIER,
  hits: 4,
  energyPerHit: 2,
  drops: { itemId: MATERIAL_ID.pedra, min: 4, max: 6, seedOdds: 0, extra: null },
  after: { stage: null, regrowMs: null },
}

/** Big tree frames on the farm maps (atelier `arvore` variants and the pine). */
const BIG_TREE_FRAMES = [
  'arvore',
  'arvore_galhos-a',
  'arvore_galhos-b',
  'arvore_galhos-c',
  'arvore_larga',
  'arvore_alta',
  WILD_FRAME.pine,
] as const

/** The stages of a fruit tree without ripe fruit, by how its frame ends (`orchardFrame`). */
const YOUNG_FRUIT_TREE = ['_muda', '_jovem'] as const
const GROWN_FRUIT_TREE = ['_adulta', '_flor'] as const

export const WILD_SHEETS: ReadonlyMap<string, WildSheet> = new Map<string, WildSheet>([
  [WILD_FRAME.weeds, WEEDS],
  [WILD_FRAME.smallTree, SMALL_TREE],
  [WILD_FRAME.stump, STUMP],
  [WILD_FRAME.stumpSapling, STUMP],
  [WILD_FRAME.pineStumpSapling, STUMP],
  [WILD_FRAME.twigs, TWIGS],
  ...Object.values(FORAGE).map(
    (itemId) => [forageFrame(itemId), { ...TWIGS, drops: { ...TWIGS.drops, itemId } }] as const,
  ),
  [WILD_FRAME.smallRock, SMALL_ROCK],
  [WILD_FRAME.bigRock, BIG_ROCK],
  ...BIG_TREE_FRAMES.map((frame) => [frame, BIG_TREE] as const),
  ...FALLEN_TREES.map((look) => [look.frame, FALLEN_TREE] as const),
  ...ORCHARD.flatMap((tree) => [
    ...YOUNG_FRUIT_TREE.map((suffix) => [tree.tree + suffix, youngFruitTreeGiving(tree)] as const),
    ...GROWN_FRUIT_TREE.map((suffix) => [tree.tree + suffix, fruitTreeGiving(tree)] as const),
  ]),
])

/** Whether a frame is a planted fruit tree the axe takes out: any of its stages but the one with ripe fruit. */
export function isFruitTreeToFell(frame: string): boolean {
  return !!treeForFrame(frame) && WILD_SHEETS.has(frame)
}

/** Whether a fruit tree has a trunk that tips over (its young stages are only pulled out). */
export function isGrownFruitTree(frame: string): boolean {
  return !!treeForFrame(frame) && !YOUNG_FRUIT_TREE.some((suffix) => frame.endsWith(suffix))
}

/**
 * The big trees a storm can blow down (#305): the `arvore` variants, whose lying picture the art has (#308). The pine
 * stands: a broadleaf trunk would not read as it.
 */
const STORM_FELLED_TREES: ReadonlySet<string> = new Set(BIG_TREE_FRAMES.filter((frame) => frame !== WILD_FRAME.pine))

/** Whether a frame is a big tree standing. */
export function isBigTreeFrame(frame: string): boolean {
  return (BIG_TREE_FRAMES as readonly string[]).includes(frame)
}

/** Whether a storm can blow down a tree standing as this frame. */
export function isStormFelledTree(frame: string): boolean {
  return STORM_FELLED_TREES.has(frame)
}

export function wildSheetOf(frame: string): WildSheet | undefined {
  return WILD_SHEETS.get(frame)
}

/** The sheet of a stump by the tree it was: they all look the same and give different seeds. */
export function stumpSheetOf(tree: string): WildSheet {
  return STUMP_BY_SEED[treeSeedOf(tree)]
}

/**
 * How long the stump of a tree takes to be that tree again: at its farm's pace (`BIOME_PACE`, #361), or the common one,
 * as on the Morro.
 */
export function stumpRegrowMs(tree: string, pace: BiomePace = COMMON_PACE): number {
  return isBigTreeFrame(tree) ? pace.stumpRegrowMs.big : pace.stumpRegrowMs.small
}

/** A planted tree's sapling: a pine is a little pine from the start. */
export function seedSaplingOf(tree: string): string {
  return tree === WILD_FRAME.pine ? WILD_FRAME.pineSapling : WILD_FRAME.seedSapling
}

/** The same sapling growing from the tree's stump. */
export function stumpSaplingOf(tree: string): string {
  return tree === WILD_FRAME.pine ? WILD_FRAME.pineStumpSapling : WILD_FRAME.stumpSapling
}

export function isSeedSapling(frame: string | null): boolean {
  return frame === WILD_FRAME.seedSapling || frame === WILD_FRAME.pineSapling
}

export function isStumpSapling(frame: string | null): boolean {
  return frame === WILD_FRAME.stumpSapling || frame === WILD_FRAME.pineStumpSapling
}

/** The seed a tree comes from. */
export function treeSeedOf(tree: string): TreeSeedId {
  if (tree === WILD_FRAME.pine) return PINE_SEED.id
  return isBigTreeFrame(tree) ? BIG_TREE_SEED.id : TREE_SEED.id
}

/**
 * Blows a thing takes from a tool of this tier. A better axe fells sooner, as a better pickaxe does in the mine (Lucas
 * 2026-12-27): each tier above the weakest that cuts it saves a blow, never the last one.
 */
export function blowsToCut(sheet: WildSheet, toolTier: number): number {
  if (sheet.tool !== WILD_TOOL.machado) return sheet.hits
  return Math.max(1, sheet.hits - Math.max(0, toolTier - sheet.minTier))
}

/** Whether a frame is a standing tree (felling it leaves a stump); a tree lying blown down is not (#305). */
export function isTreeFrame(frame: string): boolean {
  return WILD_SHEETS.get(frame)?.after.stage === WILD_FRAME.stump && !isFallenTree(frame)
}

/** Whether a map frame is something the player can cut (now or with a better tool). */
export function isWildFrame(frame: string): boolean {
  return WILD_SHEETS.has(frame) || !!treeForFrame(frame)
}
