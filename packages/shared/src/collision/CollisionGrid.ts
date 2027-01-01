import { COLLISION_CELLS_PER_TILE } from '../constants/world'
import { doesPolygonOverlapRect, type GroundPolygon } from './polygon'

const BLOCKED = 1
/** How far (tiles) a polygon must reach into a cell to block it, so float noise on a shared edge blocks nothing. */
const OVERLAP_TOLERANCE_TILES = 1e-6

/**
 * Whether some collision cell the polygon (tile units) covers any part of suits, those past the map's edge among them.
 * Stops at the first one.
 */
export function someCellUnder(polygon: GroundPolygon, suits: (column: number, row: number) => boolean): boolean {
  let minU = Infinity
  let minV = Infinity
  let maxU = -Infinity
  let maxV = -Infinity
  for (const point of polygon) {
    minU = Math.min(minU, point.x)
    minV = Math.min(minV, point.y)
    maxU = Math.max(maxU, point.x)
    maxV = Math.max(maxV, point.y)
  }
  for (let row = Math.floor(minV * COLLISION_CELLS_PER_TILE); row <= maxV * COLLISION_CELLS_PER_TILE; row++) {
    for (let column = Math.floor(minU * COLLISION_CELLS_PER_TILE); column <= maxU * COLLISION_CELLS_PER_TILE; column++)
      if (doesPolygonCoverCell(polygon, column, row) && suits(column, row)) return true
  }
  return false
}

function doesPolygonCoverCell(polygon: GroundPolygon, column: number, row: number): boolean {
  const side = 1 / COLLISION_CELLS_PER_TILE
  return doesPolygonOverlapRect(
    polygon,
    column * side + OVERLAP_TOLERANCE_TILES,
    row * side + OVERLAP_TOLERANCE_TILES,
    (column + 1) * side - OVERLAP_TOLERANCE_TILES,
    (row + 1) * side - OVERLAP_TOLERANCE_TILES,
  )
}

/**
 * Blocked ground, rasterised on cells finer than the tiles (COLLISION_CELLS_PER_TILE per tile side).
 * Everything outside the map counts as blocked.
 */
export class CollisionGrid {
  readonly columns: number
  readonly rows: number
  private readonly cells: Uint8Array

  constructor(
    readonly mapWidthTiles: number,
    readonly mapHeightTiles: number,
  ) {
    this.columns = mapWidthTiles * COLLISION_CELLS_PER_TILE
    this.rows = mapHeightTiles * COLLISION_CELLS_PER_TILE
    this.cells = new Uint8Array(this.columns * this.rows)
  }

  /** Unblocks every cell (to block the ground again from scratch). */
  clear(): void {
    this.cells.fill(0)
  }

  /** A temporary passage through a strip of blocked terrain, in whole map cells. */
  openColumn(x: number, top: number, bottom: number): void {
    const scale = COLLISION_CELLS_PER_TILE
    for (let y = top * scale; y < bottom * scale; y++) {
      const start = y * this.columns + x * scale
      this.cells.fill(0, start, start + scale)
    }
  }

  /** Takes the blocked cells of a grid of the same size. */
  copyFrom(other: CollisionGrid): void {
    if (other.columns !== this.columns || other.rows !== this.rows) throw new Error('collision grids differ in size')
    this.cells.set(other.cells)
  }

  /**
   * Blocks every cell the polygon (tile units) covers any part of. Testing only cell centres let a footprint thinner
   * than a cell, such as a fence run, fall between two rows of centres and block nothing.
   */
  blockPolygon(polygon: GroundPolygon): void {
    someCellUnder(polygon, (column, row) => {
      this.blockCell(column, row)
      return false
    })
  }

  /** Blocks whole tiles, from the corner (u0, v0) to the corner (u1, v1). */
  blockTiles(u0: number, v0: number, u1: number, v1: number): void {
    for (let row = v0 * COLLISION_CELLS_PER_TILE; row < v1 * COLLISION_CELLS_PER_TILE; row++) {
      for (let column = u0 * COLLISION_CELLS_PER_TILE; column < u1 * COLLISION_CELLS_PER_TILE; column++)
        this.blockCell(column, row)
    }
  }

  private blockCell(column: number, row: number): void {
    if (this.contains(column, row)) this.cells[row * this.columns + column] = BLOCKED
  }

  contains(column: number, row: number): boolean {
    return column >= 0 && row >= 0 && column < this.columns && row < this.rows
  }

  /** Whether any ground under the polygon (tile units) is blocked, or off the map. */
  isPolygonBlocked(polygon: GroundPolygon): boolean {
    return someCellUnder(polygon, (column, row) => this.isCellBlocked(column, row))
  }

  isCellBlocked(column: number, row: number): boolean {
    return !this.contains(column, row) || this.cells[row * this.columns + column] === BLOCKED
  }

  /** Whether the ground point (u, v), in tiles, is blocked. */
  isBlockedAt(u: number, v: number): boolean {
    return this.isCellBlocked(this.cellOf(u), this.cellOf(v))
  }

  /** Whether any part of the axis-aligned ground square centred on (u, v) is blocked. */
  isSquareBlocked(u: number, v: number, halfSize: number): boolean {
    const firstColumn = this.cellOf(u - halfSize)
    const lastColumn = this.cellOf(u + halfSize)
    const firstRow = this.cellOf(v - halfSize)
    const lastRow = this.cellOf(v + halfSize)
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        if (this.isCellBlocked(column, row)) return true
      }
    }
    return false
  }

  /**
   * For every cell at once, whether the square centred on it is blocked (`isSquareBlocked`): 1 in the returned mask
   * (index `row * columns + column`).
   */
  blockedSquares(halfSize: number): Uint8Array {
    const { columns, rows, cells } = this
    const reach = this.cellOf(this.cellCentre(0) + halfSize)
    const blocked = new Uint8Array(columns * rows).fill(BLOCKED)
    for (let row = reach; row < rows - reach; row++) blocked.fill(0, row * columns + reach, (row + 1) * columns - reach)
    for (let cell = 0; cell < cells.length; cell++) {
      if (cells[cell] !== BLOCKED) continue
      const column = cell % columns
      const first = Math.max(0, column - reach) - column
      const last = Math.min(columns - 1, column + reach) - column
      for (let near = cell - reach * columns; near <= cell + reach * columns; near += columns)
        if (near >= 0 && near < cells.length) blocked.fill(BLOCKED, near + first, near + last + 1)
    }
    return blocked
  }

  /** The cell index along one axis that holds a tile coordinate. */
  cellOf(tileCoordinate: number): number {
    return Math.floor(tileCoordinate * COLLISION_CELLS_PER_TILE)
  }

  /** The tile coordinate of a cell's centre along one axis. */
  cellCentre(cell: number): number {
    return (cell + 0.5) / COLLISION_CELLS_PER_TILE
  }
}
