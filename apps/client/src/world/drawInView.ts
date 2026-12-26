import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DRAW_MARGIN_PX } from '../constants/render'
import type { WorldBounds } from './worldBounds'

/** What tells where a picture stands: an image or sprite of the scene. */
export type Picture = Pick<
  Phaser.GameObjects.Image,
  | 'x'
  | 'y'
  | 'displayOriginX'
  | 'displayOriginY'
  | 'width'
  | 'height'
  | 'scaleX'
  | 'scaleY'
  | 'rotation'
  | 'scrollFactorX'
  | 'scrollFactorY'
>

/**
 * Whether a picture lies wholly off the view, more than `margin` px (world) past its edge. A turned picture or one that
 * does not move with the world counts as in view: it is drawn as ever. Plain numbers, as it is asked of every piece in
 * every frame.
 */
export function isOffView(picture: Picture, view: Readonly<WorldBounds>, margin: number): boolean {
  if (picture.rotation !== 0 || picture.scrollFactorX !== 1 || picture.scrollFactorY !== 1) return false
  const { x, y, scaleX, scaleY } = picture
  const oneSide = x - picture.displayOriginX * scaleX
  const otherSide = oneSide + picture.width * scaleX
  const oneEnd = y - picture.displayOriginY * scaleY
  const otherEnd = oneEnd + picture.height * scaleY
  return (
    Math.max(oneSide, otherSide) < view.x - margin ||
    Math.min(oneSide, otherSide) > view.x + view.width + margin ||
    Math.max(oneEnd, otherEnd) < view.y - margin ||
    Math.min(oneEnd, otherEnd) > view.y + view.height + margin
  )
}

const isOfPiecesAtlas = (object: Phaser.GameObjects.GameObject): boolean =>
  (object as Partial<Phaser.GameObjects.Image>).texture?.key === PIECES_ATLAS_KEY

/**
 * Draws only what is in view of the pieces atlas (houses, trees, crops): the standard of every map. Each lit piece off
 * the screen used to cost about a draw call. It is asked as the camera draws, with the view of that very frame, so
 * nothing comes in late however fast the view is dragged. Off the screen a piece is only not drawn: it stays loaded and
 * on the scene's lists, and whatever moves, grows or falls needs to tell nobody.
 */
export function drawInView(scene: Phaser.Scene): void {
  const { cameras } = scene
  const original = cameras.getVisibleChildren
  cameras.getVisibleChildren = (children, camera) =>
    children.filter(
      (child) =>
        child.willRender(camera) &&
        !(isOfPiecesAtlas(child) && isOffView(child as Phaser.GameObjects.Image, camera.worldView, DRAW_MARGIN_PX)),
    )
  scene.events.once('shutdown', () => (cameras.getVisibleChildren = original))
}
