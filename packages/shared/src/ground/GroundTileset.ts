/**
 * Atelier's iso ground tileset (export `tiles/<id>.json`): which tile shows which terrains at its four corners,
 * and the look of a tile in each state. The ground repeats over a block of `period` x `period` tiles, so the tile
 * for a cell also depends on the cell's place in that block.
 * Tiles are given and taken as tile ids (their place in the image, as Tiled and Phaser count them).
 */

/** Corners of a map cell, in atelier's order: the diamond's top, right, left and bottom. */
export type CornerTerrains = readonly [string, string, string, string]

/** A tile of the tileset, as atelier exports it (fields the game reads). */
export interface GroundTileData {
  /** Atelier's own numbering (stateOf uses it); not the tile's place in the image. */
  index: number
  /** The tile's place in the image; Tiled and Phaser number tiles by it (row * columns + col). */
  col: number
  row: number
  corners: CornerTerrains
  /** The tile's place in the period block: lay it at cells where [u mod period, v mod period] equals this. */
  at: readonly [number, number]
  /** Set on a state tile: which state, and the base tile it redraws. */
  state?: string
  base?: number
}

/** Atelier's tileset export (`tiles/<id>.json`), the fields the game reads. */
export interface GroundTilesetData {
  tileset: string
  tileArt: readonly [number, number]
  columns: number
  terrains: readonly string[]
  period: number
  tiles: readonly GroundTileData[]
  /** stateOf[state][base tile index] = the index of that tile drawn in the state. */
  stateOf: Readonly<Record<string, Readonly<Record<string, number>>>>
}

const NO_TILE = -1

export class GroundTileset {
  readonly name: string
  readonly period: number
  /** Terrain names, lowest first; a terrain's number is its position here. */
  readonly terrains: readonly string[]
  /** Base tile index by corners and place. */
  private readonly byKey = new Map<string, number>()
  /** Corner terrains by tile id (base tiles only). */
  private readonly cornersById = new Map<number, readonly number[]>()
  /** Tile id by atelier index. */
  private readonly idByIndex = new Map<number, number>()
  private readonly stateOf: GroundTilesetData['stateOf']

  constructor(data: GroundTilesetData) {
    this.name = data.tileset
    this.period = data.period
    this.terrains = data.terrains
    this.stateOf = data.stateOf
    for (const tile of data.tiles) {
      const id = tile.row * data.columns + tile.col
      this.idByIndex.set(tile.index, id)
      if (tile.state !== undefined) continue
      const corners = tile.corners.map((terrain) => this.terrainNumber(terrain))
      this.cornersById.set(id, corners)
      this.byKey.set(this.key(corners, tile.at[0], tile.at[1]), tile.index)
    }
  }

  /** The number of a terrain name (its rank, lowest first). Throws for a name the tileset does not have. */
  terrainNumber(terrain: string): number {
    const number = this.terrains.indexOf(terrain)
    if (number < 0) throw new Error(`terrain "${terrain}" is not in tileset "${this.name}"`)
    return number
  }

  /**
   * The tile id to lay at cell (u, v) with these corner terrains (numbers, atelier's corner order), in a state or
   * not; -1 when the tileset has no such tile (three terrains in one cell).
   */
  tileFor(corners: readonly number[], u: number, v: number, state?: string): number {
    const base = this.byKey.get(this.key(corners, this.place(u), this.place(v)))
    if (base === undefined) return NO_TILE
    const index = state === undefined ? base : (this.stateOf[state]?.[String(base)] ?? base)
    return this.idByIndex.get(index) ?? NO_TILE
  }

  /** The corner terrains (numbers) of a base tile id, or undefined for an id the tileset does not have. */
  cornersOf(id: number): readonly number[] | undefined {
    return this.cornersById.get(id)
  }

  private place(coordinate: number): number {
    return ((coordinate % this.period) + this.period) % this.period
  }

  private key(corners: readonly number[], atU: number, atV: number): string {
    return `${corners.join(',')}@${atU},${atV}`
  }
}
