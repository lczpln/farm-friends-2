import Phaser from 'phaser'
import { PIECE_LOOPS, WIND_BENDS, type WindBend } from '../constants/motion'
import { prefersReducedMotion } from '../ui/kit/feel'
import { bendRows, type BentBand } from './bendRows'
import { windOver } from './SceneWind'

type Image = Phaser.GameObjects.Image
type RenderNode = Phaser.Renderer.WebGL.RenderNodes.RenderNode
type Texturer = Phaser.Renderer.WebGL.RenderNodes.TexturerImage
type Transformer = Phaser.Renderer.WebGL.RenderNodes.TransformerImage

const SUBMITTER_ROLE = 'Submitter'
const BENT_PLANT_NODE = 'BentPlant'

/** What is drawn over a plant (its tap outline) -> the plant it bends with. */
const bendsWith = new WeakMap<Image, Image>()

/**
 * Phaser's image, drawn in bands of rows that each go a little further with the wind over the scene (world/SceneWind).
 * The plant keeps its one picture, its light and its batch, so it needs no drawn frames and hardly costs more than a
 * still one. It asks for the wind as it is drawn: a plant that grows into another frame or is moved tells nobody.
 */
class BentPlant extends Phaser.Renderer.WebGL.RenderNodes.SubmitterQuad {
  private readonly bands: BentBand[] = []
  /** The band being drawn, in the shape Phaser's submitter reads a texturer and a transformer. */
  private readonly texture = {
    frame: undefined as Phaser.Textures.Frame | undefined,
    uvSource: { u0: 0, v0: 0, u1: 0, v1: 0 },
  }
  private readonly place = { quad: new Float32Array(8) }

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
    texturer.run(drawingContext, image, element)
    transformer.run(drawingContext, image, texturer, parentMatrix, element)
    this.texture.frame = texturer.frame
    for (let i = 0; i < count; i++) {
      if (!this.cut(this.bands[i]!, image, texturer, transformer.quad)) continue
      super.run(drawingContext, image, parentMatrix, element, this.texture as unknown as RenderNode, this.place)
    }
  }

  /** The bands of a plant now, from its foot up to its `top` (px): how many of them. */
  private bend({ stillTo, give }: WindBend, plant: Image, top: number): number {
    const lean = windOver(plant.scene).leanAt(plant.x, plant.y, give.pace)
    return bendRows(lean * give.supple * (top - stillTo), stillTo, top, this.bands)
  }

  /** Sets the part of the picture a band shows and where; false when the picture has none of its rows. */
  private cut(band: BentBand, image: Image, texturer: Texturer, whole: Float32Array): boolean {
    const { frameWidth, frameHeight } = texturer
    // A cropped picture (the Brejo's bank) reads its crop, which has the same numbers as a frame.
    const source = texturer.uvSource as Phaser.Textures.Frame
    // Rows count from the foot up; the picture starts `up` rows above the foot.
    const up = image.displayOriginY - source.y
    const from = Math.max(0, up - band.to) / frameHeight
    const to = Math.min(frameHeight, up - band.from) / frameHeight
    if (from >= to) return false
    const uv = this.texture.uvSource
    uv.u0 = source.u0
    uv.u1 = source.u1
    uv.v0 = source.v0 + (source.v1 - source.v0) * from
    uv.v1 = source.v0 + (source.v1 - source.v0) * to
    // A mirrored picture still goes the way the wind blows.
    const px = (image.flipX ? -band.shift : band.shift) / frameWidth
    const { quad } = this.place
    // Phaser's corners: top left, bottom left, bottom right, top right (x and y each).
    for (let axis = 0; axis < 2; axis++) {
      const shift = (whole[6 + axis]! - whole[axis]!) * px
      const left = whole[2 + axis]! - whole[axis]!
      const right = whole[4 + axis]! - whole[6 + axis]!
      quad[axis] = whole[axis]! + left * from + shift
      quad[2 + axis] = whole[axis]! + left * to + shift
      quad[4 + axis] = whole[6 + axis]! + right * to + shift
      quad[6 + axis] = whole[6 + axis]! + right * from + shift
    }
    return true
  }
}

/** Lets a picture bend in the wind over its scene whenever it shows a plant of WIND_BENDS. */
export function bendInWind(image: Image): void {
  const { renderer } = image.scene.sys
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) || prefersReducedMotion()) return
  const nodes = renderer.renderNodes
  if (!nodes.hasNode(BENT_PLANT_NODE)) nodes.addNodeConstructor(BENT_PLANT_NODE, BentPlant)
  image.setRenderNodeRole(SUBMITTER_ROLE, BENT_PLANT_NODE)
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
