import type Phaser from 'phaser'

/** Whether a static piece image (no scale, no rotation) has an opaque pixel at (x, y), world px. */
export function pieceCoversPoint(image: Phaser.GameObjects.Image, x: number, y: number): boolean {
  const localX = Math.floor(x - image.x + image.displayOriginX)
  const localY = Math.floor(y - image.y + image.displayOriginY)
  if (localX < 0 || localY < 0 || localX >= image.width || localY >= image.height) return false
  const alpha = image.scene.textures.getPixelAlpha(localX, localY, image.texture.key, image.frame.name)
  return (alpha ?? 0) > 0
}
