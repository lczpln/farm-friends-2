import {
  cropById,
  grownMsAt,
  stageIndex,
  tileToWorld,
  vec2,
  type FarmTile,
  type GrowthSpeed,
  type PlotView,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { CROP_FRAME_SEPARATOR } from '../constants/farm'
import { depthOfFoot } from '../world/depth'

const CELL_CENTRE = 0.5

/**
 * The crops standing on the farm's plots, one y-sorted image per planted cell, drawn with the stage of its atelier
 * piece (`<crop>_<stage>`). Images are kept per cell and reused; a sync only changes frames that moved on.
 */
export class CropLayer {
  private readonly images = new Map<string, Phaser.GameObjects.Image>()
  private readonly seen = new Set<string>()
  private readonly foot = vec2()

  constructor(private readonly scene: Phaser.Scene) {}

  /** Lays every crop of the doc's tiles at `now`. */
  sync(tiles: Readonly<Record<string, FarmTile>>, now: number, growth?: GrowthSpeed): void {
    this.seen.clear()
    for (const key in tiles) {
      const tile = tiles[key]!
      const sheet = tile.crop ? cropById(tile.crop.cropId) : undefined
      if (!tile.crop || !sheet) continue
      const stage = sheet.stages[stageIndex(grownMsAt(tile.crop, tile, sheet, now, growth), sheet)]!
      this.place(key, sheet.id, stage)
    }
    this.hideUnseen()
  }

  /** Lays the crops of a farm seen without its doc (a visitor's view of the room's plots). */
  syncViews(plots: { forEach: (each: (plot: PlotView, key: string) => void) => void }): void {
    this.seen.clear()
    plots.forEach((plot, key) => {
      if (plot.cropId && plot.stage) this.place(key, plot.cropId, plot.stage)
    })
    this.hideUnseen()
  }

  private place(key: string, cropId: string, stage: string): void {
    this.imageAt(key).setFrame(`${cropId}${CROP_FRAME_SEPARATOR}${stage}`).setVisible(true)
    this.seen.add(key)
  }

  private hideUnseen(): void {
    for (const [key, image] of this.images) if (!this.seen.has(key)) image.setVisible(false)
  }

  private imageAt(key: string): Phaser.GameObjects.Image {
    let image = this.images.get(key)
    if (image) return image
    const [u, v] = key.split(',').map(Number) as [number, number]
    tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, this.foot)
    image = this.scene.add.image(this.foot.x, this.foot.y, PIECES_ATLAS_KEY).setDepth(depthOfFoot(this.foot.y))
    this.images.set(key, image)
    return image
  }
}
