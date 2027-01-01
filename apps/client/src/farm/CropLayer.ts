import {
  cropById,
  grownMsAt,
  isThirsty,
  SOIL_WATER,
  stageIndex,
  tileToWorld,
  vec2,
  type AreaCell,
  type MapPiece,
  type FarmTile,
  type GrowthSpeed,
  type PlotView,
} from '@ff2/shared'
import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { HARVEST_POP } from '../constants/effects'
import { CROP_FRAME_SEPARATOR } from '../constants/farm'
import { RIME_CHANGE } from '../constants/weather'
import { prefersReducedMotion } from '../ui/kit/feel'
import { depthOfFoot } from '../world/depth'
import { keepOver } from '../world/hangOnPiece'
import { leaningOf, leanWith, type Leaning } from '../world/leaningImage'
import { windOver } from '../world/SceneWind'
import { standBase } from '../world/StandingPieces'
import { cropRime } from './cropRime'
import { LuckGlints } from './LuckGlints'
import { ThirstSigns } from './ThirstSigns'

const CELL_CENTRE = 0.5
/** The ground a crop covers, from the middle of its cell (tiles): clear of the garden's boards on the cell's edges. */
const CROP_HALF_SIZE_TILES = 0.35

/**
 * The crops standing on the farm's plots, one y-sorted image per planted cell, drawn with the stage of its atelier
 * piece (`<crop>_<stage>`). Images are kept per cell and reused; a sync only changes frames that moved on.
 */
export class CropLayer {
  private readonly images = new Map<string, Phaser.GameObjects.Image>()
  private readonly ice = new Map<string, Phaser.GameObjects.Image>()
  private readonly leaning = new Map<Phaser.GameObjects.Image, Leaning>()
  private readonly still = prefersReducedMotion()
  private frost = 0
  private readonly seen = new Set<string>()
  private readonly foot = vec2()
  /** The pulled crop's jump plays on this copy, so the cell's own image can be hidden at once. */
  private popper: Phaser.GameObjects.Image | undefined
  private readonly thirst: ThirstSigns
  private readonly luck: LuckGlints

  constructor(private readonly scene: Phaser.Scene) {
    this.thirst = new ThirstSigns(scene)
    this.luck = new LuckGlints(scene)
    const melt = (share: number) => {
      this.frost = share
      for (const [key, plant] of this.images) this.showIce(key, plant)
    }
    scene.events.on(RIME_CHANGE, melt)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(RIME_CHANGE, melt))
  }

  /** Each frame: thirst drops step away from the farmer's foot (world px). */
  update(now: number, farmerX: number, farmerY: number): void {
    this.thirst.update(now, farmerX, farmerY)
  }

  /** Each frame: the crops lean in the wind over the scene (world/SceneWind). */
  sway(): void {
    const wind = windOver(this.scene)
    for (const [image, leaning] of this.leaning) {
      if (image.visible) leaning.lean = wind.leanAt(image.x, image.y)
    }
  }

  /** Every crop standing now. */
  standing(): Phaser.GameObjects.Image[] {
    return [...this.images.values()].filter((image) => image.visible)
  }

  /** Cells whose crop shows it is thirsty (scripted checks). */
  get thirstyCells(): string[] {
    return this.thirst.thirstyCells
  }

  /** The crop standing on cell (u, v), if one shows there. */
  imageOn(u: number, v: number): Phaser.GameObjects.Image | undefined {
    const image = this.images.get(`${u},${v}`)
    return image?.visible ? image : undefined
  }

  /** The crop on cell (u, v) is pulled: a copy of it squashes for a beat, then jumps up and fades. */
  popAt(u: number, v: number): void {
    const image = this.images.get(`${u},${v}`)
    if (!image?.visible) return
    this.thirst.quiet(this.scene.time.now)
    this.popper = popCrop(image, this.popper)
  }

  private lifted = false

  lift(piece: MapPiece) {
    this.lifted = true
    const shown: Phaser.GameObjects.Image[] = []
    const end = piece.footprint[2]!
    for (const key of this.seen) {
      const [u, v] = key.split(',').map(Number) as [number, number]
      if (u < piece.position.x || u >= end.x || v < piece.position.y || v >= end.y) continue
      const image = this.images.get(key)
      if (image?.visible) shown.push(image)
      this.seen.delete(key)
    }
    this.hideUnseen()
    return shown
  }

  land() {
    this.lifted = false
  }

  /** Lays every crop of the doc's tiles at `now`. */
  sync(tiles: Readonly<Record<string, FarmTile>>, now: number, growth?: GrowthSpeed): void {
    if (this.lifted) return
    this.seen.clear()
    for (const key in tiles) {
      const tile = tiles[key]!
      const sheet = tile.crop ? cropById(tile.crop.cropId) : undefined
      if (!tile.crop || !sheet) continue
      const index = stageIndex(grownMsAt(tile.crop, tile, sheet, now, growth), sheet)
      this.place(key, sheet.id, sheet.stages[index]!, isThirsty(tile, sheet, now, growth), index > 0)
      this.luck.set(key, this.images.get(key)!, !!tile.crop.lucky)
    }
    this.hideUnseen()
  }

  /** Lays the crops of a farm seen without its doc (a visitor's view of the room's plots). */
  syncViews(
    plots: { forEach: (each: (plot: PlotView, key: string) => void) => void },
    holds: (cell: AreaCell) => boolean,
  ): void {
    this.seen.clear()
    plots.forEach((plot, key) => {
      const [u, v] = key.split(',').map(Number) as [number, number]
      if (holds({ u, v })) {
        if (this.images.get(key)?.visible) this.seen.add(key)
        return
      }
      if (!plot.cropId || !plot.stage) return
      // The room sends stages, not growth: a dry plot whose crop is not at its last (ripe) stage is paused.
      const stages = cropById(plot.cropId)?.stages
      const grown = plot.stage !== stages?.[0]
      const dry = plot.water === SOIL_WATER.dry
      this.place(key, plot.cropId, plot.stage, dry && plot.stage !== stages?.at(-1), grown)
      this.luck.set(key, this.images.get(key)!, plot.lucky)
    })
    this.hideUnseen()
  }

  /** `grown`: past the seed stage (a seed keeps its colours when thirsty). */
  private place(key: string, cropId: string, stage: string, thirsty: boolean, grown: boolean): void {
    const image = this.imageAt(key).setVisible(true)
    const frame = `${cropId}${CROP_FRAME_SEPARATOR}${stage}`
    if (image.frame.name !== frame) this.stand(key, image.setFrame(frame))
    this.thirst.set(key, image, thirsty, grown)
    this.showIce(key, image)
    this.seen.add(key)
  }

  private showIce(key: string, plant: Phaser.GameObjects.Image): void {
    const previous = this.ice.get(key)
    if (!this.frost || !plant.visible) {
      previous?.setVisible(false)
      return
    }
    const ice = cropRime(this.scene, plant, previous)
    ice.setAlpha(this.frost)
    if (previous) return
    leanWith(ice, plant)
    keepOver(plant, ice)
    this.ice.set(key, ice)
  }

  private hideUnseen(): void {
    for (const [key, image] of this.images) {
      if (this.seen.has(key)) continue
      image.setVisible(false)
      this.ice.get(key)?.setVisible(false)
      this.thirst.hide(key, image)
      this.luck.hide(key)
    }
  }

  private imageAt(key: string): Phaser.GameObjects.Image {
    let image = this.images.get(key)
    if (image) return image
    const [u, v] = key.split(',').map(Number) as [number, number]
    tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, this.foot)
    image = this.scene.add.image(this.foot.x, this.foot.y, PIECES_ATLAS_KEY)
    this.images.set(key, image)
    const leaning = this.still ? undefined : leaningOf(image)
    if (leaning) this.leaning.set(image, leaning)
    return image
  }

  /** Puts a crop in the order of the pieces round it, as each stage's picture is another size. */
  private stand(key: string, image: Phaser.GameObjects.Image): void {
    const [u, v] = key.split(',').map(Number) as [number, number]
    const near = CELL_CENTRE - CROP_HALF_SIZE_TILES
    const far = CELL_CENTRE + CROP_HALF_SIZE_TILES
    standBase(image, { u0: u + near, v0: v + near, u1: u + far, v1: v + far }, depthOfFoot(image.y))
  }
}

/** Copy the standing crop in its own scene projection before the cell is cleared. */
export function popCrop(image: Phaser.GameObjects.Image, copy?: Phaser.GameObjects.Image) {
  const pop = copy ?? image.scene.add.image(0, 0, PIECES_ATLAS_KEY)
  image.scene.tweens.killTweensOf(pop)
  pop
    .setFrame(image.frame.name)
    .setOrigin(image.originX, image.originY)
    .setPosition(image.x, image.y)
    .setDepth(image.depth)
    .setScale(image.scaleX, image.scaleY)
    .setAlpha(1)
    .setVisible(true)
  image.scene.tweens.chain({
    targets: pop,
    tweens: [
      {
        scaleX: image.scaleX * HARVEST_POP.squashX,
        scaleY: image.scaleY * HARVEST_POP.squashY,
        duration: HARVEST_POP.squashMs,
        ease: 'Quad.easeOut',
      },
      {
        scaleX: image.scaleX,
        scaleY: image.scaleY,
        y: image.y - image.scaleY * HARVEST_POP.rise,
        alpha: 0,
        duration: HARVEST_POP.riseMs,
        ease: 'Quad.easeOut',
        onComplete: () => pop.setVisible(false),
      },
    ],
  })
  return pop
}
