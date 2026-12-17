import { MAP_LAYER, TILE_HALF_WIDTH, type Ground } from '@ff2/shared'
import type Phaser from 'phaser'
import { GROUND_BANKS_INFO_KEY, GROUND_BANKS_TEXTURE_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { GroundBanks } from './GroundBanks'
import { GroundFade } from './GroundFade'
import type { GroundBanksData } from './groundBankCells'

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
  private readonly layer: Phaser.Tilemaps.TilemapLayer
  private readonly firstGid: number
  private readonly banks: GroundBanks
  private readonly fade: GroundFade
  /** The water level each cell was last laid with, to tell drying (faded) from watering (cut). */
  private readonly shownWater: Uint8Array

  constructor(
    scene: Phaser.Scene,
    mapKey: string,
    private readonly ground: Ground,
    tilesetTextureKey: string,
  ) {
    const tilemap = scene.make.tilemap({ key: mapKey })
    const tileset = tilemap.addTilesetImage(ground.tileset.name, tilesetTextureKey)
    if (!tileset) throw new Error(`tileset "${ground.tileset.name}" is not in map "${mapKey}"`)
    const layer = tilemap.createLayer(MAP_LAYER.ground, tileset, -TILE_HALF_WIDTH, 0)
    if (!layer || !('putTileAt' in layer)) throw new Error(`map "${mapKey}" has no "${MAP_LAYER.ground}" layer`)
    this.layer = layer.setDepth(DEPTH.ground) as Phaser.Tilemaps.TilemapLayer
    this.firstGid = tileset.firstgid
    this.fade = new GroundFade(scene, tilemap, tileset, -TILE_HALF_WIDTH)
    this.shownWater = new Uint8Array(ground.width * ground.height)
    for (let v = 0; v < ground.height; v++)
      for (let u = 0; u < ground.width; u++) {
        this.shownWater[v * ground.width + u] = ground.waterAt(u, v)
        this.lay(u, v)
      }
    const banks = scene.cache.json.get(GROUND_BANKS_INFO_KEY) as GroundBanksData
    this.banks = new GroundBanks(scene, ground, banks, GROUND_BANKS_TEXTURE_KEY)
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

  private lay(u: number, v: number): void {
    const tile = this.ground.tileAt(u, v)
    if (tile >= 0) this.layer.putTileAt(this.firstGid + tile, u, v)
  }
}
