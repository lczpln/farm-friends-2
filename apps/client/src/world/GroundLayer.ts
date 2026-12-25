import {
  GROUND_TERRAIN,
  SOIL_WATER,
  MAP_LAYER,
  TILE_HEIGHT,
  TILE_WIDTH,
  tileToWorld,
  vec2,
  type MapPiece,
  cellsOfPiece,
  TILE_HALF_WIDTH,
  type Ground,
  type MapDoor,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { GROUND_BANKS_INFO_KEY, GROUND_BANKS_TEXTURE_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { GroundBanks } from './GroundBanks'
import { GroundFade } from './GroundFade'
import type { GroundBanksData } from './groundBankCells'
import { closeTileSeams, drawSharp } from './groundSeams'
import { wetSweepOf } from './weatherLook'

/** A map's ground as it is drawn: the model, and which of its cells show (GroundLayer). */
export type LaidGround = Pick<GroundLayer, 'ground' | 'isLaid'>

/** Cells around a changed cell whose borders change with it (its corners are theirs too). */
const NEIGHBOURHOOD = 1

/**
 * Draws the map's ground from the Ground model with atelier's ground tileset. Every cell is laid from its corners
 * (not from the tile Tiled saved), and a changed cell re-lays itself and its neighbours.
 * Phaser places a tile's bounding box at (u - v) * half width, so the layer is shifted half a tile left to put the
 * map's top corner at world (0, 0), as in @ff2/shared's projection. Under its two front edges lies the bank of earth
 * (GroundBanks), so the map reads as a block. Soil that dries fades into its new look (GroundFade); watering cuts
 * at once, under the watering effect.
 */
export class GroundLayer {
  private readonly tileset: Phaser.Tilemaps.Tileset
  private readonly layer: Phaser.Tilemaps.TilemapLayer
  private readonly firstGid: number
  private readonly banks: GroundBanks
  private readonly fade: GroundFade
  /** The water level each cell was last laid with, to tell drying (faded) from watering (cut). */
  private readonly bicaWaiting = new Set<number>()
  private readonly shownWater: Uint8Array
  private landTint?: number
  private readonly details = new Map<number, Phaser.GameObjects.Image[]>()

  /** The images of the earth under the map's front edges. */
  get bankImages(): Phaser.GameObjects.Image[] {
    return this.banks.all
  }

  tintLand(tint: number) {
    this.landTint = tint
    this.layer.forEachTile((tile) => this.paint(tile.x, tile.y, tile))
  }

  addDetail(u: number, v: number, image: Phaser.GameObjects.Image) {
    const key = v * this.ground.width + u
    const group = this.details.get(key)
    if (group) group.push(image)
    else this.details.set(key, [image])
  }

  private paint(u: number, v: number, tile: Phaser.Tilemaps.Tile, ground: Ground = this.ground) {
    if (this.landTint === undefined) return
    const terrain = ground.terrainOf(u, v)
    tile.tint = terrain === GROUND_TERRAIN.tilled ? 0xffffff : this.landTint
    const group = this.details.get(v * this.ground.width + u)
    if (group) for (const detail of group) detail.setVisible(terrain === GROUND_TERRAIN.grass)
  }

  constructor(
    private readonly scene: Phaser.Scene,
    mapKey: string,
    readonly ground: Ground,
    tilesetTextureKey: string,
    threshold?: MapDoor,
    sideDoor?: MapDoor,
  ) {
    const edges = threshold?.area.map((point) => point.x)
    const ledge = edges ? { first: Math.min(...edges), last: Math.max(...edges) - 1 } : undefined
    const ys = sideDoor?.area.map((p) => p.y)
    const side =
      sideDoor && ys
        ? { u: Math.min(...sideDoor.area.map((p) => p.x)), first: Math.min(...ys), last: Math.max(...ys) - 1 }
        : undefined
    // Isometric diamond tiles have transparent margins around each cell; LINEAR sampling
    // (enabled by smoothPixelArt) bleeds alpha along the diagonal seams between adjacent tiles.
    drawSharp(scene.textures.get(tilesetTextureKey))
    const tilemap = scene.make.tilemap({ key: mapKey })
    const tileset = tilemap.addTilesetImage(ground.tileset.name, tilesetTextureKey)
    if (!tileset) throw new Error(`tileset "${ground.tileset.name}" is not in map "${mapKey}"`)
    const layer = tilemap.createLayer(MAP_LAYER.ground, tileset, -TILE_HALF_WIDTH, 0)
    if (!layer || !('putTileAt' in layer)) throw new Error(`map "${mapKey}" has no "${MAP_LAYER.ground}" layer`)
    this.layer = layer.setDepth(DEPTH.ground) as Phaser.Tilemaps.TilemapLayer
    closeTileSeams(this.layer)
    this.tileset = tileset
    this.firstGid = tileset.firstgid
    this.fade = new GroundFade(scene, tilemap, tileset, -TILE_HALF_WIDTH)
    this.shownWater = new Uint8Array(ground.width * ground.height)
    for (let v = 0; v < ground.height; v++)
      for (let u = 0; u < ground.width; u++) {
        this.shownWater[v * ground.width + u] = ground.waterAt(u, v)
        if (
          (ledge && v === ground.height - 1 && (u < ledge.first || u > ledge.last)) ||
          (side && u === side.u && (v < side.first || v > side.last))
        )
          this.layer.removeTileAt(u, v)
        else this.lay(u, v)
      }
    const banks = scene.cache.json.get(GROUND_BANKS_INFO_KEY) as GroundBanksData
    this.banks = new GroundBanks(scene, ground, banks, GROUND_BANKS_TEXTURE_KEY, ledge, side)
  }

  /** Keep the current soil visible until the bamboo stream reaches each row, for owner and visitors alike. */
  waterRows(rows: { u: number; v: number }[][], splash: (u: number, v: number) => void) {
    const stepMs = 120
    rows.forEach((row, index) => {
      for (const { u, v } of row) this.bicaWaiting.add(v * this.ground.width + u)
      this.scene.time.delayedCall((index + 1) * stepMs, () => {
        for (const { u, v } of row) {
          this.bicaWaiting.delete(v * this.ground.width + u)
          // A visitor redraws from the schema only once a second. The server has already confirmed these cells.
          this.ground.setWater(u, v, SOIL_WATER.wet)
          this.layWater(u, v)
          splash(u, v)
        }
      })
    })
  }

  /** Whether the ground shows at a cell: not past the map, nor beside a road's mouth, where the edge row was taken away. */
  isLaid(u: number, v: number): boolean {
    return this.ground.contains(u, v) && this.layer.getTileAt(u, v) !== null
  }

  /** Stops drawing cells that something opaque always lies over, as the painted water does over its own. */
  leaveOut(cells: readonly { u: number; v: number }[]): void {
    for (const { u, v } of cells) this.layer.getTileAt(u, v)?.setVisible(false)
  }

  /** Re-lays a changed cell and the cells around it; where the cell dried, the old look fades out. */
  refresh(u: number, v: number): void {
    const at = v * this.ground.width + u
    const water = this.ground.waterAt(u, v)
    const dried = this.ground.contains(u, v) && water < this.shownWater[at]!
    if (this.ground.contains(u, v)) this.shownWater[at] = water
    for (let dv = -NEIGHBOURHOOD; dv <= NEIGHBOURHOOD; dv++) {
      for (let du = -NEIGHBOURHOOD; du <= NEIGHBOURHOOD; du++) {
        if (!this.ground.contains(u + du, v + dv)) continue
        const shown = this.layer.getTileAt(u + du, v + dv)?.index
        this.lay(u + du, v + dv)
        const now = this.layer.getTileAt(u + du, v + dv)?.index
        if (dried && shown !== undefined && shown !== now) this.fade.fadeOut(shown, u + du, v + dv)
        this.banks.refresh(u + du, v + dv)
      }
    }
  }

  /**
   * Redraws cells the weather changed (#304): the ones that got wetter turn one by one in a random order over
   * `spanMs` (rain reaching the farm), the rest at once. Water is the cell's own state, so a cell turning wet lays
   * only itself: its neighbours keep the look they show.
   */
  sweep(cells: readonly { u: number; v: number }[], spanMs: number): void {
    const wetter = cells.filter(
      ({ u, v }) =>
        this.ground.contains(u, v) && this.ground.waterAt(u, v) > this.shownWater[v * this.ground.width + u]!,
    )
    for (const cell of cells) if (!wetter.includes(cell)) this.refresh(cell.u, cell.v)
    for (const { cell, delayMs } of wetSweepOf(wetter, spanMs, Math.random)) {
      this.scene.time.delayedCall(delayMs, () => this.layWater(cell.u, cell.v))
    }
  }

  /** Lays one cell with the water it has now (its corners and neighbours unchanged). */
  private layWater(u: number, v: number): void {
    this.shownWater[v * this.ground.width + u] = this.ground.waterAt(u, v)
    this.lay(u, v)
  }

  /** Copy the actual wet/dry soil into the lifted group. Leave the predicted model untouched until confirmation. */
  liftGarden(group: Phaser.GameObjects.Container, piece: MapPiece) {
    const bare = this.ground.clone()
    const texture = this.tileset.image!
    const cells = cellsOfPiece(piece)
    for (const { u, v } of cells) {
      if (this.ground.terrainOf(u, v) !== GROUND_TERRAIN.tilled) continue
      const gid = this.ground.tileAt(u, v) + this.firstGid
      const coords = this.tileset.getTileTextureCoordinates(gid) as { x: number; y: number } | null
      if (!coords) continue
      const frame = 'lift-' + gid
      if (!texture.has(frame)) texture.add(frame, 0, coords.x, coords.y, TILE_WIDTH, TILE_HEIGHT)
      const pt = tileToWorld(u + 0.5, v + 0.5, vec2())
      group.add(this.scene.add.image(pt.x - group.x, pt.y - group.y, texture, frame).setAlpha(0.55))
      bare.setCell(u, v, GROUND_TERRAIN.grass)
    }
    const hidden = this.ground.cellsChangedFrom(bare)
    for (const { u, v } of hidden) {
      this.paint(u, v, this.layer.putTileAt(bare.tileAt(u, v) + this.firstGid, u, v), bare)
    }
    return () => {
      // A matching acknowledgement has no changed cells: prediction already shifted the model.
      for (const { u, v } of this.ground.cellsChangedFrom(bare)) this.layWater(u, v)
    }
  }

  private lay(u: number, v: number): void {
    if (this.bicaWaiting.has(v * this.ground.width + u)) return
    const tile = this.ground.tileAt(u, v)
    if (tile >= 0) this.paint(u, v, this.layer.putTileAt(this.firstGid + tile, u, v))
  }
}
