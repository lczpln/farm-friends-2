import { DAY_MS } from '../constants/time'
import { MATERIAL_ID, type MaterialId } from '../items/materials'
import type { ToolId } from '../player/PlayerDoc'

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
  stump: 'toco',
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
  /** Blows to bring it down; each blow costs `energyPerHit`. */
  hits: number
  energyPerHit: number
  drops: WildDrops
  after: WildAfter
}

/** Weeds grow back where they were cut (Lucas 2026-12-10: "voltam devagar"). */
export const WEEDS_REGROW_MS = 2 * DAY_MS
/** A cut tree's stump resprouts into the tree unless pulled (design 6c; economy sim REGROW_DAYS_SMALL / _BIG). */
export const SMALL_TREE_REGROW_MS = 3 * DAY_MS
export const BIG_TREE_REGROW_MS = 7 * DAY_MS
/** Dry twigs fall again under the trees (Lucas 2026-12-10: "Catar à mão: 1 lenha, voltam"). */
export const TWIGS_REGROW_MS = 2 * DAY_MS
/** The ground pushes stones up again where rocks were broken (Lucas 2026-12-11: "voltam"; design 6b erosion). */
export const ROCK_REGROW_MS = 3 * DAY_MS
/** Weeds may hide a seed (Lucas 2026-12-10). */
export const WEEDS_SEED_ODDS = 0.15

const WEEDS: WildSheet = {
  tool: WILD_TOOL.foice,
  minTier: 0,
  hits: 1,
  energyPerHit: 1,
  drops: { itemId: MATERIAL_ID.capim, min: 1, max: 1, seedOdds: WEEDS_SEED_ODDS },
  after: { stage: null, regrowMs: WEEDS_REGROW_MS },
}

const SMALL_TREE: WildSheet = {
  tool: WILD_TOOL.machado,
  minTier: 0,
  hits: 3,
  energyPerHit: 2,
  drops: { itemId: MATERIAL_ID.lenha, min: 2, max: 4, seedOdds: 0 },
  after: { stage: WILD_FRAME.stump, regrowMs: SMALL_TREE_REGROW_MS },
}

const BIG_TREE: WildSheet = {
  tool: WILD_TOOL.machado,
  minTier: BIG_TREE_AXE_TIER,
  hits: 5,
  energyPerHit: 2,
  drops: { itemId: MATERIAL_ID.lenha, min: 8, max: 12, seedOdds: 0 },
  after: { stage: WILD_FRAME.stump, regrowMs: BIG_TREE_REGROW_MS },
}

/** Pulling a stump out gives a little more wood and ends the tree there (design 6c: the player's choice). */
const STUMP: WildSheet = {
  tool: WILD_TOOL.machado,
  minTier: 0,
  hits: 2,
  energyPerHit: 2,
  drops: { itemId: MATERIAL_ID.lenha, min: 1, max: 2, seedOdds: 0 },
  after: { stage: null, regrowMs: null },
}

/** Twigs are picked up by hand: a little wood before the axe pays (Lucas 2026-12-10). */
const TWIGS: WildSheet = {
  tool: null,
  minTier: 0,
  hits: 1,
  energyPerHit: 1,
  drops: { itemId: MATERIAL_ID.lenha, min: 1, max: 1, seedOdds: 0 },
  after: { stage: null, regrowMs: TWIGS_REGROW_MS },
}

/** A small rock breaks in two blows of the starting picareta into a few stones (Lucas 2026-12-11). */
const SMALL_ROCK: WildSheet = {
  tool: WILD_TOOL.picareta,
  minTier: 0,
  hits: 2,
  energyPerHit: 2,
  drops: { itemId: MATERIAL_ID.pedra, min: 1, max: 3, seedOdds: 0 },
  after: { stage: null, regrowMs: ROCK_REGROW_MS },
}

const BIG_ROCK: WildSheet = {
  tool: WILD_TOOL.picareta,
  minTier: BIG_ROCK_PICKAXE_TIER,
  hits: 4,
  energyPerHit: 2,
  drops: { itemId: MATERIAL_ID.pedra, min: 4, max: 6, seedOdds: 0 },
  after: { stage: null, regrowMs: ROCK_REGROW_MS },
}

/** Big tree frames on the farm maps (atelier `arvore` variants and the pine). */
const BIG_TREE_FRAMES = [
  'arvore',
  'arvore_galhos-a',
  'arvore_galhos-b',
  'arvore_galhos-c',
  'arvore_larga',
  'arvore_alta',
  'pinheiro',
] as const

export const WILD_SHEETS: ReadonlyMap<string, WildSheet> = new Map<string, WildSheet>([
  [WILD_FRAME.weeds, WEEDS],
  [WILD_FRAME.smallTree, SMALL_TREE],
  [WILD_FRAME.stump, STUMP],
  [WILD_FRAME.twigs, TWIGS],
  [WILD_FRAME.smallRock, SMALL_ROCK],
  [WILD_FRAME.bigRock, BIG_ROCK],
  ...BIG_TREE_FRAMES.map((frame) => [frame, BIG_TREE] as const),
])

export function wildSheetOf(frame: string): WildSheet | undefined {
  return WILD_SHEETS.get(frame)
}

/** Whether a map frame is something the player can cut (now or with a better tool). */
export function isWildFrame(frame: string): boolean {
  return WILD_SHEETS.has(frame)
}
