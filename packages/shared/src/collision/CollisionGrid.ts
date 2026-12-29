import { COLLISION_CELLS_PER_TILE } from '../constants/world'
import { doesPolygonOverlapRect, type GroundPolygon } from './polygon'

const BLOCKED = 1
/** How far (tiles) a polygon must reach into a cell to block it, so float noise on a shared edge blocks nothing. */
const OVERLAP_TOLERANCE_TILES = 1e-6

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
    const firstColumn = Math.max(0, Math.floor(minU * COLLISION_CELLS_PER_TILE))
    const lastColumn = Math.min(this.columns - 1, Math.ceil(maxU * COLLISION_CELLS_PER_TILE))
    const firstRow = Math.max(0, Math.floor(minV * COLLISION_CELLS_PER_TILE))
    const lastRow = Math.min(this.rows - 1, Math.ceil(maxV * COLLISION_CELLS_PER_TILE))
    for (let row = firstRow; row <= lastRow; row++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        if (this.doesPolygonCoverCell(polygon, column, row)) {
          this.cells[row * this.columns + column] = BLOCKED
        }
      }
    }
  }

  private doesPolygonCoverCell(polygon: GroundPolygon, column: number, row: number): boolean {
    const side = 1 / COLLISION_CELLS_PER_TILE
    return doesPolygonOverlapRect(
      polygon,
      column * side + OVERLAP_TOLERANCE_TILES,
      row * side + OVERLAP_TOLERANCE_TILES,
      (column + 1) * side - OVERLAP_TOLERANCE_TILES,
      (row + 1) * side - OVERLAP_TOLERANCE_TILES,
    )
  }

  isCellBlocked(column: number, row: number): boolean {
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return true
    return this.cells[row * this.columns + column] === BLOCKED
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

  /** The cell index along one axis that holds a tile coordinate. */
  cellOf(tileCoordinate: number): number {
    return Math.floor(tileCoordinate * COLLISION_CELLS_PER_TILE)
  }

  /** The tile coordinate of a cell's centre along one axis. */
  cellCentre(cell: number): number {
    return (cell + 0.5) / COLLISION_CELLS_PER_TILE
  }
}
