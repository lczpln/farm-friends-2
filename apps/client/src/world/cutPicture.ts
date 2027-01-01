import Phaser from 'phaser'

type Image = Phaser.GameObjects.Image
type RenderNode = Phaser.Renderer.WebGL.RenderNodes.RenderNode
export type Texturer = Phaser.Renderer.WebGL.RenderNodes.TexturerImage
export type Transformer = Phaser.Renderer.WebGL.RenderNodes.TransformerImage
type NodeMaker = new (manager: never) => RenderNode

export const SUBMITTER_ROLE = 'Submitter'

/**
 * Phaser's image drawn in pieces of its one picture, each where it is asked: it keeps its light, its tint and its batch.
 * A node draws one picture at a time: `startPicture`, then each piece of it.
 */
export class CutPicture extends Phaser.Renderer.WebGL.RenderNodes.SubmitterQuad {
  private drawingContext!: Phaser.Renderer.WebGL.DrawingContext
  private image!: Image
  private parentMatrix!: Phaser.GameObjects.Components.TransformMatrix
  private element: object | undefined
  /** The whole picture's place in its texture. */
  private source!: Phaser.Textures.Frame
  /** The whole picture's corners, as Phaser lays them: top left, bottom left, bottom right, top right (x and y each). */
  private whole!: Float32Array
  /** The piece being drawn, in the shape Phaser's submitter reads a texturer and a transformer. */
  private readonly texture = {
    frame: undefined as Phaser.Textures.Frame | undefined,
    uvSource: { u0: 0, v0: 0, u1: 0, v1: 0 },
  }
  private readonly place = { quad: new Float32Array(8) }

  /** Works out where the whole picture goes, before its pieces are drawn. */
  protected startPicture(
    drawingContext: Phaser.Renderer.WebGL.DrawingContext,
    image: Image,
    parentMatrix: Phaser.GameObjects.Components.TransformMatrix,
    element: object | undefined,
    texturer: Texturer,
    transformer: Transformer,
  ): void {
    texturer.run(drawingContext, image, element)
    transformer.run(drawingContext, image, texturer, parentMatrix, element)
    this.drawingContext = drawingContext
    this.image = image
    this.parentMatrix = parentMatrix
    this.element = element
    this.texture.frame = texturer.frame
    // A cropped picture (the Brejo's bank) reads its crop, which has the same numbers as a frame.
    this.source = texturer.uvSource as Phaser.Textures.Frame
    this.whole = transformer.quad
  }

  /** Draws the piece between two shares (0 to 1) across the picture and two down it, `shift` widths further to the right. */
  protected drawPiece(left: number, top: number, right: number, bottom: number, shift = 0): void {
    const { source, whole } = this
    const uv = this.texture.uvSource
    uv.u0 = source.u0 + (source.u1 - source.u0) * left
    uv.u1 = source.u0 + (source.u1 - source.u0) * right
    uv.v0 = source.v0 + (source.v1 - source.v0) * top
    uv.v1 = source.v0 + (source.v1 - source.v0) * bottom
    const { quad } = this.place
    for (let axis = 0; axis < 2; axis++) {
      const origin = whole[axis]!
      const down = whole[2 + axis]! - origin
      const across = whole[6 + axis]! - origin
      const from = origin + across * (left + shift)
      const to = origin + across * (right + shift)
      quad[axis] = from + down * top
      quad[2 + axis] = from + down * bottom
      quad[4 + axis] = to + down * bottom
      quad[6 + axis] = to + down * top
    }
    const texture = this.texture as unknown as RenderNode
    super.run(this.drawingContext, this.image, this.parentMatrix, this.element, texture, this.place)
  }
}

/** Has a picture drawn by a render node of ours, `name`, from now on. */
export function drawWith(image: Image, name: string, node: NodeMaker): void {
  const { renderer } = image.scene.sys
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return
  const nodes = renderer.renderNodes
  if (!nodes.hasNode(name)) nodes.addNodeConstructor(name, node)
  image.setRenderNodeRole(SUBMITTER_ROLE, name)
}
