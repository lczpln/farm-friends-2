import { CutPicture, drawWith, type Texturer, type Transformer } from './cutPicture'
import type { WorldBounds } from './worldBounds'

type Image = Phaser.GameObjects.Image

const FILLED_PICTURE_NODE = 'FilledPicture'

/** Picture -> its parts with something in them now (px from its top left corner). */
const partsOf = new WeakMap<Image, () => readonly WorldBounds[]>()

/** Draws only the parts of a picture with something in them: what is see-through costs a phone as much as the rest. */
class FilledPicture extends CutPicture {
  override run(
    drawingContext: Phaser.Renderer.WebGL.DrawingContext,
    image: Image,
    parentMatrix: Phaser.GameObjects.Components.TransformMatrix,
    element: object | undefined,
    texturer: Texturer,
    transformer: Transformer,
  ): void {
    this.startPicture(drawingContext, image, parentMatrix, element, texturer, transformer)
    const { frameWidth, frameHeight } = texturer
    for (const { x, y, width, height } of partsOf.get(image)?.() ?? [])
      this.drawPiece(x / frameWidth, y / frameHeight, (x + width) / frameWidth, (y + height) / frameHeight)
  }
}

/** From now on a wide picture that is mostly empty is drawn by `parts` only (FilledBlocks), asked as it is drawn. */
export function drawFilled(image: Image, parts: () => readonly WorldBounds[]): void {
  partsOf.set(image, parts)
  drawWith(image, FILLED_PICTURE_NODE, FilledPicture)
}
