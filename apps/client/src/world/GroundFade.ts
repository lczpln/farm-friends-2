import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { GROUND_FADE } from '../constants/farm'

/**
 * A see-through copy of the ground over it, where a cell's old tile fades out over its new one: soil that dries
 * (wet to drying to dry) changes in a short fade instead of a cut (#153, critic). One tile per cell at most; a fade
 * started again on the same cell restarts from the tile shown then.
 */
export class GroundFade {
  private readonly layer: Phaser.Tilemaps.TilemapLayer
  private readonly fading = new Map<Phaser.Tilemaps.Tile, Phaser.Tweens.Tween>()

  constructor(
    private readonly scene: Phaser.Scene,
    tilemap: Phaser.Tilemaps.Tilemap,
    tileset: Phaser.Tilemaps.Tileset,
    x: number,
  ) {
    const layer = tilemap.createBlankLayer(GROUND_FADE.layerName, tileset, x, 0)
    if (!layer) throw new Error('ground fade layer could not be made')
    this.layer = layer.setDepth(DEPTH.groundFade)
  }

  /** Lays the tile a cell showed (its gid) over it and fades it out. */
  fadeOut(gid: number, u: number, v: number): void {
    const old = this.layer.getTileAt(u, v)
    if (old) {
      this.fading.get(old)?.stop()
      this.fading.delete(old)
    }
    const tile = this.layer.putTileAt(gid, u, v)
    tile.alpha = 1
    const tween = this.scene.tweens.add({
      targets: tile,
      alpha: 0,
      duration: GROUND_FADE.ms,
      onComplete: () => {
        this.fading.delete(tile)
        this.layer.removeTileAt(u, v)
      },
    })
    this.fading.set(tile, tween)
  }
}
