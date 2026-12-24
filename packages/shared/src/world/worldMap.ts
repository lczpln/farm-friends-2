import type { Biome } from '../account/biomes'
import type { WorldPoint } from '../player/PlayerDoc'
import {
  BLOCK_HEIGHT_DY,
  BLOCK_NATURE,
  BLOCK_ORDER,
  BLOCKS_RECT,
  LAYOUT_ORIGIN_DX,
  MORRO_CELL,
  MORRO_NATURE,
  MORRO_RECT,
  OTHER_NATURE,
  RIVER_CELL,
  STREAM_BEND_DX,
  STREAM_BEND_MID_DY,
  STREAM_BEND_RATE,
  STREAM_CENTRE_DX,
  STREAM_HALF_WIDTH,
  STREAM_MAX_DY,
  STREAM_MIN_DY,
  STREAM_NATURE,
  VILLAGE_CELL,
  VILLAGE_NATURE,
  VILLAGE_RECT,
  WORLD_CELL_KM,
  WORLD_COLS,
  WORLD_ROWS,
  type CellNature,
  type LayoutRect,
} from './worldConstants'

/** What stands in a cell: a farm block, the village, the stream, the Morro de todos (`hill`) or open campo. */
export type WorldPlace = 'block' | 'village' | 'stream' | 'hill' | 'other'

/** One sky cell of the world grid (x east, y south, in cells). */
export interface WorldCell extends CellNature {
  x: number
  y: number
  place: WorldPlace
  /** The Morro de todos, the shared forest across the bridge. */
  isHill: boolean
}

/** Builds one cell by the layout rule (#299), tested in the rule's order. */
function layoutCell(x: number, y: number): WorldCell {
  const dx = x + 0.5 - LAYOUT_ORIGIN_DX
  const dy = y + 0.5
  const cell = (place: WorldPlace, nature: CellNature): WorldCell => ({
    x,
    y,
    place,
    isHill: place === 'hill',
    ...nature,
  })
  if (inRect(MORRO_RECT, dx, dy)) return cell('hill', MORRO_NATURE)
  if (inRect(BLOCKS_RECT, dx, dy)) {
    const index = Math.min(BLOCK_ORDER.length - 1, Math.floor((dy - BLOCKS_RECT.minDy) / BLOCK_HEIGHT_DY))
    const biome = BLOCK_ORDER[index] ?? OTHER_NATURE.biome
    return cell('block', BLOCK_NATURE[biome])
  }
  if (inRect(VILLAGE_RECT, dx, dy)) return cell('village', VILLAGE_NATURE)
  if (isStream(dx, dy)) return cell('stream', STREAM_NATURE)
  return cell('other', OTHER_NATURE)
}

function inRect(rect: LayoutRect, dx: number, dy: number): boolean {
  return dx >= rect.minDx && dx <= rect.maxDx && dy >= rect.minDy && dy <= rect.maxDy
}

function isStream(dx: number, dy: number): boolean {
  if (dy < STREAM_MIN_DY || dy > STREAM_MAX_DY) return false
  const centre = STREAM_CENTRE_DX - STREAM_BEND_DX * Math.cos((dy - STREAM_BEND_MID_DY) * STREAM_BEND_RATE)
  return Math.abs(dx - centre) < STREAM_HALF_WIDTH
}

/** Every cell, row by row (index = y * WORLD_COLS + x). Built once; never changed at runtime. */
export const WORLD_CELLS: readonly WorldCell[] = Array.from({ length: WORLD_COLS * WORLD_ROWS }, (_, index) =>
  Object.freeze(layoutCell(index % WORLD_COLS, Math.floor(index / WORLD_COLS))),
)

/** The cell at cell coordinates, or undefined off the grid. */
export function cellAtIndex(x: number, y: number): WorldCell | undefined {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= WORLD_COLS || y >= WORLD_ROWS)
    return undefined
  return WORLD_CELLS[y * WORLD_COLS + x]
}

/** The cell a world point (km) falls in, or undefined off the grid. A point on a cell line belongs to the east/south cell. */
export function cellAt(point: WorldPoint): WorldCell | undefined {
  return cellAtIndex(Math.floor(point.x / WORLD_CELL_KM), Math.floor(point.y / WORLD_CELL_KM))
}

/** The biome of the world at a point, or undefined off the grid. */
export function biomeAt(point: WorldPoint): Biome | undefined {
  return cellAt(point)?.biome
}

/** The farm block of a biome (only `block` cells; the campo filler around the blocks is not a farm block). */
export function blockCells(biome: Biome): WorldCell[] {
  return WORLD_CELLS.filter((cell) => cell.place === 'block' && cell.biome === biome)
}

/** The Morro de todos, the shared forest strip east of the stream. */
export function hillCells(): WorldCell[] {
  return WORLD_CELLS.filter((cell) => cell.isHill)
}

/** True when the point lies in the farm block of that biome. */
export function isInBlock(point: WorldPoint, biome: Biome): boolean {
  const cell = cellAt(point)
  return cell?.place === 'block' && cell.biome === biome
}

/** The centre of a cell, in km. */
export function cellCentre(cell: { x: number; y: number }): WorldPoint {
  return { x: (cell.x + 0.5) * WORLD_CELL_KM, y: (cell.y + 0.5) * WORLD_CELL_KM }
}

/** The village's point: the centre of the middle village cell. */
export const VILLAGE_POINT: WorldPoint = Object.freeze(cellCentre(VILLAGE_CELL))

/** The Rio da estrada's point: the sky over the public river is read here, the same for everyone on it. */
export const RIVER_POINT: WorldPoint = Object.freeze(cellCentre(RIVER_CELL))

/** The Morro de todos' point: the sky over the shared forest is read here, the same for everyone on it. */
export const MORRO_POINT: WorldPoint = Object.freeze(cellCentre(MORRO_CELL))
