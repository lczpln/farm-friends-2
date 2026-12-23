import { atDensity, FOREST_FULL_POOL, FOREST_NAME, FOREST_TALLY, TREE_SEED, type ForestTally } from '@ff2/shared'
import { bagFrameScene, bagPaperScene } from './entryArt'

/** The forest sign piece at the Morro's entrance (#321, atelier `placa-mata`). */
export const FOREST_SIGN_FRAME = 'placa-mata'

/** The sheet's two folder tabs, in order (opens on the first: who planted, the issue's default). */
export const FOREST_RANKING_TABS: readonly { tally: ForestTally; iconId: string; title: string }[] = [
  { tally: FOREST_TALLY.planted, iconId: TREE_SEED.id, title: 'Plantaram' },
  { tally: FOREST_TALLY.felled, iconId: 'ferramenta-machado', title: 'Cortaram' },
]

/** The Bolsa's tallest wood frame and paper: the list needs the room. */
export const FOREST_RANKING_PICTURES = { frame: bagFrameScene(6), paper: bagPaperScene(6), shop: true } as const

export const FOREST_RANKING_TEXT = {
  standing: (pool: number) => `${FOREST_NAME}: ${pool} de ${FOREST_FULL_POOL} árvores`,
  empty: 'Ninguém mexeu na mata ainda.',
  place: (place: number) => `${place}º`,
} as const

/** Sizes in screen px (designed at density 1). */
export const FOREST_RANKING_LOOK = {
  /** The leafy bar under the title: one segment per this many trees. */
  treesPerSegment: 20,
  barHeight: atDensity(5),
  segmentGap: atDensity(1),
  headerGap: atDensity(3),
  /** Space between the bar and the list. */
  listGap: atDensity(4),
  rowHeight: atDensity(14),
  rowGap: atDensity(1),
  placeWidth: atDensity(14),
  cellGap: atDensity(3),
  /** The thin line over the reader's own row pinned at the paper's foot. */
  pinLine: { colour: 0xc9b088, height: atDensity(0.5), gap: atDensity(2) },
  /** The reader's own row sits on warmer paper. */
  ownBand: { colour: 0xf0c878, alpha: 0.45, inset: atDensity(1) },
  ink: 0x3a2414,
  farmInk: 0x7a5a3a,
  /** The bar: green above half the forest, dry brown below; an unfilled segment is pale. */
  bar: { green: 0x5e8c3a, dry: 0x9a6a3a, empty: 0xd9c49a, edge: 0x5a3c22 },
} as const

export const FOREST_RANKING_FEEL = {
  /** Rows pop in one after another. */
  rowStaggerMs: 30,
  rowPopMs: 160,
  rowRise: atDensity(3),
  /** The bar fills from empty to its value as the sheet lands. */
  barFillMs: 600,
  barFillDelayMs: 120,
  /** The reader's own row swells once when its tab opens. */
  ownPulseDelayMs: 250,
} as const

/** The sheet's draw order over the bag sheet's paper (BAG_LAYER.paper is 23, its icons 28). */
export const FOREST_RANKING_LAYER = { band: 25, bar: 26, ink: 28 } as const
