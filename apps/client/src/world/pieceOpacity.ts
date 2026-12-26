import type { Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'

/** Where a world point is in a piece's own picture (px from its top left), also while the piece leans or falls. */
export function picturePoint(
  image: Pick<Phaser.GameObjects.Image, 'x' | 'y' | 'rotation' | 'displayOriginX' | 'displayOriginY'>,
  x: number,
  y: number,
): Vec2 {
  const dx = x - image.x
  const dy = y - image.y
  const cos = Math.cos(image.rotation)
  const sin = Math.sin(image.rotation)
  return { x: dx * cos + dy * sin + image.displayOriginX, y: dy * cos - dx * sin + image.displayOriginY }
}

/** Whether a piece image (no scale) has an opaque pixel at (x, y), world px. */
export function pieceCoversPoint(image: Phaser.GameObjects.Image, x: number, y: number): boolean {
  const at = picturePoint(image, x, y)
  const localX = Math.floor(at.x)
  const localY = Math.floor(at.y)
  if (localX < 0 || localY < 0 || localX >= image.width || localY >= image.height) return false
  const alpha = image.scene.textures.getPixelAlpha(localX, localY, image.texture.key, image.frame.name)
  return (alpha ?? 0) > 0
}
