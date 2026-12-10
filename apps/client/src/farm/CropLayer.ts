import {
  cropById,
  grownMsAt,
  isThirsty,
  stageIndex,
  tileToWorld,
  vec2,
  type FarmTile,
  type GrowthSpeed,
  type PlotView,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { HARVEST_POP } from '../constants/effects'
import { CROP_FRAME_SEPARATOR } from '../constants/farm'
import { depthOfFoot } from '../world/depth'
import { ThirstSigns } from './ThirstSigns'

const CELL_CENTRE = 0.5

/**
 * The crops standing on the farm's plots, one y-sorted image per planted cell, drawn with the stage of its atelier
 * piece (`<crop>_<stage>`). Images are kept per cell and reused; a sync only changes frames that moved on.
 */
export class CropLayer {
  private readonly images = new Map<string, Phaser.GameObjects.Image>()
  private readonly seen = new Set<string>()
  private readonly foot = vec2()
  /** The pulled crop's jump plays on this copy, so the cell's own image can be hidden at once. */
  private popper: Phaser.GameObjects.Image | undefined
  private readonly thirst: ThirstSigns

  constructor(private readonly scene: Phaser.Scene) {
    this.thirst = new ThirstSigns(scene)
  }

  /** Cells whose crop shows it is thirsty (scripted checks). */
  get thirstyCells(): string[] {
    return this.thirst.thirstyCells
  }

  /** The crop on cell (u, v) is pulled: a copy of it squashes for a beat, then jumps up and fades. */
  popAt(u: number, v: number): void {
    const image = this.images.get(`${u},${v}`)
    if (!image?.visible) return
    const pop = (this.popper ??= this.scene.add.image(0, 0, PIECES_ATLAS_KEY))
    this.scene.tweens.killTweensOf(pop)
    pop
      .setFrame(image.frame.name)
      .setOrigin(image.originX, image.originY)
      .setPosition(image.x, image.y)
      .setDepth(image.depth)
      .setScale(1)
      .setAlpha(1)
      .setVisible(true)
    this.scene.tweens.chain({
      targets: pop,
      tweens: [
        {
          scaleX: HARVEST_POP.squashX,
          scaleY: HARVEST_POP.squashY,
          duration: HARVEST_POP.squashMs,
          ease: 'Quad.easeOut',
        },
        {
          scaleX: 1,
          scaleY: 1,
          y: image.y - HARVEST_POP.rise,
          alpha: 0,
          duration: HARVEST_POP.riseMs,
          ease: 'Quad.easeOut',
          onComplete: () => pop.setVisible(false),
        },
      ],
    })
  }

  /** Lays every crop of the doc's tiles at `now`. */
  sync(tiles: Readonly<Record<string, FarmTile>>, now: number, growth?: GrowthSpeed): void {
    this.seen.clear()
    for (const key in tiles) {
      const tile = tiles[key]!
      const sheet = tile.crop ? cropById(tile.crop.cropId) : undefined
      if (!tile.crop || !sheet) continue
      const stage = sheet.stages[stageIndex(grownMsAt(tile.crop, tile, sheet, now, growth), sheet)]!
      this.place(key, sheet.id, stage, isThirsty(tile, sheet, now, growth))
    }
    this.hideUnseen()
  }

  /** Lays the crops of a farm seen without its doc (a visitor's view of the room's plots). */
  syncViews(plots: { forEach: (each: (plot: PlotView, key: string) => void) => void }): void {
    this.seen.clear()
    plots.forEach((plot, key) => {
      if (!plot.cropId || !plot.stage) return
      // The room sends stages, not growth: a dry plot whose crop is not at its last (ripe) stage is paused.
      const ripeStage = cropById(plot.cropId)?.stages.at(-1)
      this.place(key, plot.cropId, plot.stage, !plot.wet && plot.stage !== ripeStage)
    })
    this.hideUnseen()
  }

  private place(key: string, cropId: string, stage: string, thirsty: boolean): void {
    const image = this.imageAt(key).setFrame(`${cropId}${CROP_FRAME_SEPARATOR}${stage}`).setVisible(true)
    this.thirst.set(key, image, thirsty)
    this.seen.add(key)
  }

  private hideUnseen(): void {
    for (const [key, image] of this.images) {
      if (this.seen.has(key)) continue
      image.setVisible(false)
      this.thirst.hide(key, image)
    }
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
