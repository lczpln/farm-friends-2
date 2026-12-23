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
  /** Two lines: the paper is narrower than the whole sentence. The farms can push the pool past a full forest. */
  standing: (pool: number) =>
    `${FOREST_NAME}:\n${Math.min(Math.max(pool, 0), FOREST_FULL_POOL)} de ${FOREST_FULL_POOL} árvores`,
  /** No tree touched yet at all, then only this tab's kind missing. */
  empty: 'Ninguém mexeu\nna mata ainda.',
  emptyTab: { planted: 'Ninguém plantou\numa árvore ainda.', felled: 'Ninguém cortou\numa árvore ainda.' },
  place: (place: number) => String(place),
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
  /** Room for the head, and for the name over the farm. */
  rowHeight: atDensity(22),
  /** Between the name and the farm under it. */
  lineGap: 0,
  rowGap: atDensity(3),
  placeWidth: atDensity(12),
  cellGap: atDensity(3),
  /** The thin line over the reader's own row pinned at the paper's foot. */
  pinLine: { colour: 0xc9b088, height: atDensity(0.5), gap: atDensity(2) },
  /** The reader's own row sits on warmer paper. */
  ownBand: { colour: 0xeab550, alpha: 0.6, inset: atDensity(1), edge: { colour: 0xb98238, width: atDensity(0.5) } },
  ink: 0x3a2414,
  farmInk: 0x7a5a3a,
  /** A thin bar beside a list longer than its window, in the paper's margin: how far it is scrolled. */
  scroll: { width: atDensity(1), gap: atDensity(2), track: 0xd9c49a, thumb: 0x9a6a3a },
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
