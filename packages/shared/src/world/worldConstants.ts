import type { Biome } from '../account/biomes'

/**
 * The game world as the owner drew it (2026-12-16, #299): the weather grid of 32 x 20 sky cells of 5 km, with the
 * four biome blocks in one column on the west, the village in the middle, the stream east of it and the Morro de
 * todos (the shared forest) beyond the stream. The sea is the grid's east edge. Every number here is the approved
 * layout rule; change it only with the owner, because the weather constants were tuned on this grid.
 */
export const WORLD_COLS = 32
export const WORLD_ROWS = 20
/** Side of one sky cell, in world km (`WorldPoint` is in km). */
export const WORLD_CELL_KM = 5

/** The layout rule measures x from this column line, in cells (dx = x + 0.5 - origin). */
export const LAYOUT_ORIGIN_DX = 7.5

/** A rectangle of the layout rule, in cells of `dx` (east) and `dy` (south), edges included. */
export interface LayoutRect {
  minDx: number
  maxDx: number
  minDy: number
  maxDy: number
}

export const MORRO_RECT: LayoutRect = { minDx: 10.6, maxDx: 13.2, minDy: 2.1, maxDy: 16.7 }
export const BLOCKS_RECT: LayoutRect = { minDx: 1.6, maxDx: 4.1, minDy: 4.1, maxDy: 14.1 }
export const VILLAGE_RECT: LayoutRect = { minDx: 5.1, maxDx: 8.1, minDy: 7.6, maxDy: 10.6 }

/** Each biome block's height in cells of `dy`; the blocks are stacked from the top of `BLOCKS_RECT`. */
export const BLOCK_HEIGHT_DY = 2.5
/** Biome blocks from north to south (owner, 2026-12-16, after a yearly run of every order). */
export const BLOCK_ORDER: readonly Biome[] = ['serra', 'campo', 'rio', 'mata']

/** The stream: between these `dy`, within `STREAM_HALF_WIDTH` of a gentle curve around `dx` 9.3. */
export const STREAM_MIN_DY = 2.3
export const STREAM_MAX_DY = 16.5
export const STREAM_HALF_WIDTH = 0.75
export const STREAM_CENTRE_DX = 9.3
export const STREAM_BEND_DX = 0.6
export const STREAM_BEND_MID_DY = 8.5
export const STREAM_BEND_RATE = 0.3

/** What a cell is made of, by place. `f0` is the tree cover the weather starts from. */
export interface CellNature {
  biome: Biome
  elevation: number
  water: number
  f0: number
}

export const MORRO_NATURE: CellNature = { biome: 'mata', elevation: 0, water: 0.05, f0: 0.9 }
export const VILLAGE_NATURE: CellNature = { biome: 'campo', elevation: 0, water: 0.05, f0: 0.1 }
export const STREAM_NATURE: CellNature = { biome: 'rio', elevation: 0, water: 0.7, f0: 0.35 }
export const OTHER_NATURE: CellNature = { biome: 'campo', elevation: 0, water: 0.05, f0: 0.15 }
export const BLOCK_NATURE: Readonly<Record<Biome, CellNature>> = {
  serra: { biome: 'serra', elevation: 0.3, water: 0.05, f0: 0.4 },
  campo: { biome: 'campo', elevation: 0, water: 0.05, f0: 0.15 },
  rio: { biome: 'rio', elevation: 0, water: 0.4, f0: 0.35 },
  mata: { biome: 'mata', elevation: 0, water: 0.05, f0: 0.9 },
}

/** The village's point: the centre of this cell, the middle of the village block. */
export const VILLAGE_CELL = { x: 14, y: 9 } as const

/** The Rio da estrada's point (#275): the centre of this stream cell, level with the village. */
export const RIVER_CELL = { x: 16, y: 9 } as const

/** The Morro de todos' point: the centre of this hill cell, in the middle of the hill and level with the village. */
export const MORRO_CELL = { x: 19, y: 9 } as const

/** Farms stand at least this far apart, in km (default set in #299). */
export const FARM_MIN_GAP_KM = 1
/**
 * Raised each time the world layout moves farms; a farm placed under an older version is placed again once (#299).
 * Version 1 is the owner's drawn map.
 */
export const WORLD_VERSION = 1
/** A full block (no point keeps the gap): farms go to the roomiest point of a grid this fine, in km. */
export const FARM_FALLBACK_STEP_KM = 0.25
