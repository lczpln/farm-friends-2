import type Phaser from 'phaser'

/** Keep the dark outline and fruit readable. Ice catches on the lit upper lip of each leaf,
 * with scattered crystals below. Work on a private copy of one stage, never on the pieces atlas.
 * Read bottom to top so rows above still contain the original silhouette. */
export function leafIce(data: Uint8ClampedArray, width: number): void {
  const stride = width * 4
  for (let i = data.length - 4; i >= 0; i -= 4) {
    if (!data[i + 3]) continue
    const y = Math.floor(i / stride)
    const x = (i / 4) % width
    const upper = y < 3 || !data[i - 3 * stride + 3]
    const green = data[i + 1]!
    const leaf = green >= 70 && green >= data[i]!
    const grain = (x * 17 + y * 11) % 10
    data[i + 3] = leaf && grain < (upper ? 9 : 1) ? (upper ? 255 : 150) : 0
    // The light blue from the geada strip (art/effects/geada.json).
    data[i] = 209
    data[i + 1] = 222
    data[i + 2] = 223
  }
}

/** One small transparent texture per crop stage, shared by every plot and only made on a frost morning. */
export function cropRime(
  scene: Phaser.Scene,
  plant: Phaser.GameObjects.Image,
  previous?: Phaser.GameObjects.Image,
): Phaser.GameObjects.Image {
  const frame = plant.frame
  const key = 'rime-' + frame.name
  if (!scene.textures.exists(key)) {
    const { cutX, cutY, cutWidth: w, cutHeight: h } = frame
    const texture = scene.textures.createCanvas(key, w, h)!
    const ctx = texture.getContext()
    ctx.drawImage(frame.source.image as CanvasImageSource, cutX, cutY, w, h, 0, 0, w, h)
    const pixels = ctx.getImageData(0, 0, w, h)
    leafIce(pixels.data, w)
    ctx.putImageData(pixels, 0, 0)
    texture.refresh()
  }
  const image = previous ?? scene.add.image(plant.x, plant.y, key)
  if (image.texture.key !== key) image.setTexture(key)
  return image.setOrigin(plant.originX, plant.originY).setDepth(plant.depth).setVisible(true)
}
