import { GROUND_STATE, GROUND_TERRAIN, MAX_TERRAINS_PER_TILE, SOIL_WATER, type SoilWater } from './constants'
import type { GroundTileset } from './GroundTileset'

/** A map cell, in whole tiles. */
export interface GroundCell {
  u: number
  v: number
}

/** Offsets of a cell's corners on the corner grid, in atelier's order: top, right, left, bottom of the diamond. */
const CORNER_OFFSETS: readonly (readonly [number, number])[] = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
]
const CORNERS_PER_CELL = CORNER_OFFSETS.length

/** The state tile each water level shows (dry soil is the base tile). */
const WATER_STATE: Readonly<Record<SoilWater, string | undefined>> = {
  [SOIL_WATER.dry]: undefined,
  [SOIL_WATER.drying]: GROUND_STATE.drying,
  [SOIL_WATER.wet]: GROUND_STATE.wet,
}

/** A cell's two lower sides, the ones a map's front edges show as a bank (atelier's tileset "sides"). */
export type GroundSide = 'left' | 'right'
/** The corners (indices into CORNER_OFFSETS) along each lower side of a cell's diamond. */
const SIDE_CORNERS: Readonly<Record<GroundSide, readonly [number, number]>> = { left: [2, 3], right: [3, 1] }

/**
 * The ground of a map as terrains on the corners of its cells (atelier's corner tiles): the truth for what each cell
 * shows. Changing a cell's terrain sets its four corners, so the eight cells around it change their borders too.
 * Water (dry, drying, wet) is kept per tilled cell; a border cell looks as wet as the wettest tilled cell it touches.
 */
export class Ground {
  private readonly corners: Uint8Array
  private readonly water: Uint8Array
  private readonly cornerColumns: number
  private readonly tilled: number
  private readonly scratch: number[] = [0, 0, 0, 0]

  constructor(
    readonly tileset: GroundTileset,
    readonly width: number,
    readonly height: number,
    fill: string = GROUND_TERRAIN.grass,
  ) {
    this.cornerColumns = width + 1
    this.corners = new Uint8Array(this.cornerColumns * (height + 1)).fill(tileset.terrainNumber(fill))
    this.water = new Uint8Array(width * height)
    this.tilled = tileset.terrainNumber(GROUND_TERRAIN.tilled)
  }

  /**
   * Reads a ground from tile indices (one per cell, row by row, as a Tiled layer lists them; -1 for none).
   * Each corner takes the terrain the cells around it agree on; disagreements are listed in `problems`.
   */
  static fromTiles(
    tileset: GroundTileset,
    width: number,
    height: number,
    tiles: ArrayLike<number>,
    problems: string[],
  ): Ground {
    const ground = new Ground(tileset, width, height)
    const seen = new Uint8Array(ground.corners.length)
    for (let v = 0; v < height; v++) {
      for (let u = 0; u < width; u++) {
        const index = tiles[v * width + u] ?? -1
        const corners = tileset.cornersOf(index)
        if (!corners) {
          problems.push(`ground cell ${u},${v} has no tile of tileset "${tileset.name}"`)
          continue
        }
        CORNER_OFFSETS.forEach(([du, dv], corner) => {
          const at = ground.cornerIndex(u + du, v + dv)
          const terrain = corners[corner]!
          if (seen[at] && ground.corners[at] !== terrain) {
            problems.push(`ground corner ${u + du},${v + dv} disagrees between the cells around it`)
          }
          ground.corners[at] = terrain
          seen[at] = 1
        })
      }
    }
    return ground
  }

  contains(u: number, v: number): boolean {
    return u >= 0 && v >= 0 && u < this.width && v < this.height
  }

  /** A corner can meet a road or river even when this cell is only its grass border. */
  touches(u: number, v: number, terrain: string): boolean {
    return this.contains(u, v) && this.cornersOfCell(u, v).includes(this.tileset.terrainNumber(terrain))
  }

  /** The terrain name of a cell when its four corners agree, else undefined (a border between two terrains). */
  terrainOf(u: number, v: number): string | undefined {
    if (!this.contains(u, v)) return undefined
    const corners = this.cornersOfCell(u, v)
    return corners.every((terrain) => terrain === corners[0]) ? this.tileset.terrains[corners[0]!] : undefined
  }

  /** The terrain a cell shows along one of its lower sides: the upper of that side's two corners (grass over a path). */
  sideTerrain(u: number, v: number, side: GroundSide): string {
    const corners = this.cornersOfCell(u, v)
    const [first, second] = SIDE_CORNERS[side]
    return this.tileset.terrains[Math.max(corners[first]!, corners[second]!)]!
  }

  /** The tile index to lay at a cell (base or state tile); -1 if the tileset has none for its corners. */
  tileAt(u: number, v: number): number {
    const corners = this.cornersOfCell(u, v)
    return this.tileset.tileFor(corners, u, v, WATER_STATE[this.looksWater(u, v, corners)])
  }

  /** Whether the whole cell can become this terrain without any cell around it meeting three terrains. */
  canSetCell(u: number, v: number, terrain: string): boolean {
    if (!this.contains(u, v)) return false
    const number = this.tileset.terrainNumber(terrain)
    for (let dv = -1; dv <= 1; dv++) {
      for (let du = -1; du <= 1; du++) {
        if (!this.contains(u + du, v + dv)) continue
        const kinds = new Set<number>()
        CORNER_OFFSETS.forEach(([cu, cv]) => {
          // A corner of the changed cell takes the new terrain.
          const changed = du + cu >= 0 && du + cu <= 1 && dv + cv >= 0 && dv + cv <= 1
          kinds.add(changed ? number : this.corners[this.cornerIndex(u + du + cu, v + dv + cv)]!)
        })
        if (kinds.size > MAX_TERRAINS_PER_TILE) return false
      }
    }
    return true
  }

  /**
   * Makes the whole cell this terrain (its four corners). Returns false, changing nothing, where a cell around it
   * would meet three terrains. The caller re-lays the cell and its eight neighbours.
   */
  setCell(u: number, v: number, terrain: string): boolean {
    if (!this.canSetCell(u, v, terrain)) return false
    const number = this.tileset.terrainNumber(terrain)
    for (const [du, dv] of CORNER_OFFSETS) this.corners[this.cornerIndex(u + du, v + dv)] = number
    if (number !== this.tilled) this.water[v * this.width + u] = SOIL_WATER.dry
    return true
  }

  /** Sets how wet a tilled cell is; false (no change) on a cell that is not wholly tilled. */
  setWater(u: number, v: number, water: SoilWater): boolean {
    if (this.terrainOf(u, v) !== this.tileset.terrains[this.tilled]) return false
    this.water[v * this.width + u] = water
    return true
  }

  /** How wet a cell is (dry outside the map and on any cell never watered). */
  waterAt(u: number, v: number): SoilWater {
    return this.contains(u, v) ? (this.water[v * this.width + u] as SoilWater) : SOIL_WATER.dry
  }

  isWet(u: number, v: number): boolean {
    return this.waterAt(u, v) === SOIL_WATER.wet
  }

  /**
   * A fully tilled cell shows only its own water; a border cell (with at least one non-tilled corner) shows the
   * wettest tilled cell its tilled corners belong to, so the patch keeps its soft edge without making neighbouring
   * plots look watered or drying (#119).
   */
  private looksWater(u: number, v: number, corners: readonly number[]): SoilWater {
    const own = this.waterAt(u, v)
    if (own === SOIL_WATER.wet || corners.every((terrain) => terrain === this.tilled)) return own
    let water: SoilWater = own
    for (let corner = 0; corner < CORNERS_PER_CELL; corner++) {
      if (corners[corner] !== this.tilled) continue
      const [du, dv] = CORNER_OFFSETS[corner]!
      // The four cells around this corner.
      for (const [cu, cv] of CORNER_OFFSETS) {
        const around = this.waterAt(u + du - cu, v + dv - cv)
        if (around > water) water = around
      }
    }
    return water
  }

  private cornersOfCell(u: number, v: number): number[] {
    for (let corner = 0; corner < CORNERS_PER_CELL; corner++) {
      const [du, dv] = CORNER_OFFSETS[corner]!
      this.scratch[corner] = this.corners[this.cornerIndex(u + du, v + dv)]!
    }
    return this.scratch
  }

  /** A copy of this ground (same tileset), to change without touching this one. */
  clone(): Ground {
    const copy = new Ground(this.tileset, this.width, this.height)
    copy.copyFrom(this)
    return copy
  }

  /** Takes the terrains and water of a ground of the same size (no allocation). */
  copyFrom(other: Ground): void {
    if (other.width !== this.width || other.height !== this.height) throw new Error('grounds differ in size')
    this.corners.set(other.corners)
    this.water.set(other.water)
  }

  /**
   * Cells that may look different from another ground of the same size: each cell touching a changed corner or a
   * changed water level, with its neighbours (wet and drying borders spread one cell).
   */
  cellsChangedFrom(other: Ground): GroundCell[] {
    const marked = new Uint8Array(this.width * this.height)
    const mark = (u: number, v: number) => {
      for (let dv = -1; dv <= 1; dv++)
        for (let du = -1; du <= 1; du++) if (this.contains(u + du, v + dv)) marked[(v + dv) * this.width + u + du] = 1
    }
    for (let cv = 0; cv <= this.height; cv++) {
      for (let cu = 0; cu < this.cornerColumns; cu++) {
        const at = this.cornerIndex(cu, cv)
        if (this.corners[at] !== other.corners[at]) mark(cu, cv)
      }
    }
    for (let i = 0; i < this.water.length; i++)
      if (this.water[i] !== other.water[i]) mark(i % this.width, Math.floor(i / this.width))
    const cells: GroundCell[] = []
    for (let i = 0; i < marked.length; i++)
      if (marked[i]) cells.push({ u: i % this.width, v: Math.floor(i / this.width) })
    return cells
  }

  private cornerIndex(cornerU: number, cornerV: number): number {
    return cornerV * this.cornerColumns + cornerU
  }
}
