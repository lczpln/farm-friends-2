import Phaser from 'phaser'
import { PIECE_LOOPS, WIND_BENDS, type WindBend } from '../constants/motion'
import { prefersReducedMotion } from '../ui/kit/feel'
import { bendRows, type BentBand } from './bendRows'
import { CutPicture, drawWith, SUBMITTER_ROLE, type Texturer, type Transformer } from './cutPicture'
import { windOver } from './SceneWind'

type Image = Phaser.GameObjects.Image
type RenderNode = Phaser.Renderer.WebGL.RenderNodes.RenderNode

const BENT_PLANT_NODE = 'BentPlant'

/** What is drawn over a plant (its tap outline) -> the plant it bends with. */
const bendsWith = new WeakMap<Image, Image>()

/**
 * Phaser's image, drawn in bands of rows that each go a little further with the wind over the scene (world/SceneWind).
 * The plant keeps its one picture, its light and its batch, so it needs no drawn frames and hardly costs more than a
 * still one. It asks for the wind as it is drawn: a plant that grows into another frame or is moved tells nobody.
 */
class BentPlant extends CutPicture {
  private readonly bands: BentBand[] = []

  override run(
    drawingContext: Phaser.Renderer.WebGL.DrawingContext,
    image: Image,
    parentMatrix: Phaser.GameObjects.Components.TransformMatrix,
    element: object | undefined,
    texturer: Texturer,
    transformer: Transformer,
  ): void {
    const plant = bendsWith.get(image) ?? image
    const bend = WIND_BENDS[plant.frame.name]
    const top = plant.displayOriginY - plant.frame.y
    const count = bend ? this.bend(bend, plant, top) : 1
    if (count === 1) {
      super.run(drawingContext, image, parentMatrix, element, texturer, transformer)
      return
    }
    this.startPicture(drawingContext, image, parentMatrix, element, texturer, transformer)
    for (let i = 0; i < count; i++) this.drawBand(this.bands[i]!, image, texturer)
  }

  /** The bands of a plant now, from its foot up to its `top` (px): how many of them. */
  private bend({ stillTo, give }: WindBend, plant: Image, top: number): number {
    const lean = windOver(plant.scene).leanAt(plant.x, plant.y, give.pace)
    return bendRows(lean * give.supple * (top - stillTo), stillTo, top, this.bands)
  }

  /** Draws the rows of the picture a band shows, if it has any of them. */
  private drawBand(band: BentBand, image: Image, { frameWidth, frameHeight, uvSource }: Texturer): void {
    // Rows count from the foot up; the picture starts `up` rows above the foot.
    const up = image.displayOriginY - (uvSource as Phaser.Textures.Frame).y
    const from = Math.max(0, up - band.to) / frameHeight
    const to = Math.min(frameHeight, up - band.from) / frameHeight
    // A mirrored picture still goes the way the wind blows.
    if (from < to) this.drawPiece(0, from, 1, to, (image.flipX ? -band.shift : band.shift) / frameWidth)
  }
}

/** Lets a picture bend in the wind over its scene whenever it shows a plant of WIND_BENDS. */
export function bendInWind(image: Image): void {
  if (!prefersReducedMotion()) drawWith(image, BENT_PLANT_NODE, BentPlant)
}

/** Keeps a piece's image out of the wind, on its still picture: what stands inside a building. */
export function shelterFromWind(image: Image): void {
  image.setRenderNodeRole(SUBMITTER_ROLE, null)
  if (image instanceof Phaser.GameObjects.Sprite && PIECE_LOOPS[image.name]) image.stop().setFrame(image.name)
}

/** Whatever lies over a plant bends exactly as it does, or stands as still as it does. */
export function bendWith(overlay: Image, plant: Image): void {
  const roles = plant.customRenderNodes as Record<string, RenderNode | undefined>
  overlay.setRenderNodeRole(SUBMITTER_ROLE, roles[SUBMITTER_ROLE] ?? null)
  bendsWith.set(overlay, plant)
}
