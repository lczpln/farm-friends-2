import Phaser from 'phaser'

type Leanable = Phaser.GameObjects.Image

const TRANSFORMER_ROLE = 'Transformer'

/**
 * Phaser's image quad, sheared about the image's foot: what is above the foot moves sideways, the foot stays. The
 * picture keeps its batch and its texture, so a field of leaning crops costs no more draws than a still one.
 */
class LeaningTransformer extends Phaser.Renderer.WebGL.RenderNodes.TransformerImage {
  /** How far the top goes to the right, as a share of its height over the foot. */
  lean = 0

  override run(
    drawingContext: Phaser.Renderer.WebGL.DrawingContext,
    image: Leanable,
    texturer: Phaser.Renderer.WebGL.RenderNodes.TexturerImage,
    parentMatrix?: Phaser.GameObjects.Components.TransformMatrix,
    element?: object,
  ): void {
    super.run(drawingContext, image, texturer, parentMatrix, element)
    const top = (image.displayOriginY - image.frame.y) * image.scaleY
    // The top goes by whole art px: a smoother lean would shimmer along every edge.
    const topShift = Math.round(this.lean * top)
    if (topShift === 0) return
    const bottomShift = (topShift / top) * (top - texturer.frameHeight * image.scaleY)
    const zoom = drawingContext.camera?.zoom ?? 1
    const { quad } = this
    quad[0]! += topShift * zoom
    quad[6]! += topShift * zoom
    quad[2]! += bottomShift * zoom
    quad[4]! += bottomShift * zoom
  }
}

/** Leans an image about its foot. */
export interface Leaning {
  lean: number
}

/** Lets `image` lean (set `lean` on what it returns); undefined where there is no WebGL to do it. */
export function leaningOf(image: Leanable): Leaning | undefined {
  const { renderer } = image.scene.sys
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return undefined
  const transformer = new LeaningTransformer(renderer.renderNodes)
  image.setRenderNodeRole(TRANSFORMER_ROLE, transformer)
  return transformer
}

/** Whatever lies over a picture (its outline, its ice) leans exactly as it does, or stands as still as it does. */
export function leanWith(overlay: Leanable, image: Leanable): void {
  const roles = image.customRenderNodes as Record<string, Phaser.Renderer.WebGL.RenderNodes.RenderNode | undefined>
  overlay.setRenderNodeRole(TRANSFORMER_ROLE, roles[TRANSFORMER_ROLE] ?? null)
}
