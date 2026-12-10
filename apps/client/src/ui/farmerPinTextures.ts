import type Phaser from 'phaser'
import { FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
import { BUBBLE_PAPER_COLOURS } from '../constants/interaction'
import { FARMER_PIN } from '../constants/ui'

/** A pixel counts as inside a shape by its centre. */
const PIXEL_CENTRE = 0.5

/**
 * The pin's tail, pointing right (the pin turns it): a paper triangle with a tone outline, its base open where it
 * tucks under the bubble. Drawn once per game, like the bubble's paper (provisional until atelier's paper exists).
 */
export function ensurePinTailTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(FARMER_PIN.tailKey)) return
  const length = FARMER_PIN.tailLength + FARMER_PIN.tailTuck
  const half = FARMER_PIN.tailHalfWidth
  const height = half * 2
  const canvas = scene.textures.createCanvas(FARMER_PIN.tailKey, length, height)
  if (!canvas) throw new Error(`cannot make texture "${FARMER_PIN.tailKey}"`)
  const inside = (x: number, y: number) => {
    if (y < 0 || y >= height || x >= length) return false
    const reach = half * (1 - (x + PIXEL_CENTRE) / length)
    return Math.abs(y + PIXEL_CENTRE - half) <= reach
  }
  const context = canvas.getContext()
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < length; x++) {
      if (!inside(x, y)) continue
      const edge = !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)
      // The light comes from the upper left: the tail's lower half sits a tone darker.
      const lower = y + PIXEL_CENTRE > half
      const colour = edge
        ? BUBBLE_PAPER_COLOURS.outline
        : lower
          ? BUBBLE_PAPER_COLOURS.shade
          : BUBBLE_PAPER_COLOURS.paper
      context.fillStyle = `#${colour.toString(16).padStart(6, '0')}`
      context.fillRect(x, y, 1, 1)
    }
  }
  canvas.refresh()
}

/**
 * What lies outside the portrait's circle, row by row: erased from the portrait it leaves a round cut. A graphics
 * object, not a canvas texture, because a canvas made in the same frame is not yet on the GPU when the portrait erases.
 */
function outsideCircle(scene: Phaser.Scene, radius: number): Phaser.GameObjects.Graphics {
  const size = radius * 2
  const g = scene.make.graphics({}, false)
  g.fillStyle(0x000000)
  for (let y = 0; y < size; y++) {
    const dy = y + PIXEL_CENTRE - radius
    const half = Math.sqrt(Math.max(0, radius * radius - dy * dy))
    const from = Math.round(radius - half)
    const to = Math.round(radius + half)
    if (from > 0) g.fillRect(0, y, from, 1)
    if (to < size) g.fillRect(to, y, size - to, 1)
  }
  return g
}

/**
 * Paints the farmer's head, cut round, from their baked look (a GPU texture, so it is stamped, not copied by the
 * CPU). `footX/footY` is where the foot is inside the frame. Painted again when the look changes.
 */
export function paintFarmerPortrait(scene: Phaser.Scene, lookKey: string, footX: number, footY: number): void {
  const radius = FARMER_PIN.portraitRadius
  if (scene.textures.exists(FARMER_PIN.portraitKey)) scene.textures.remove(FARMER_PIN.portraitKey)
  const texture = scene.textures.addDynamicTexture(FARMER_PIN.portraitKey, radius * 2, radius * 2)
  if (!texture) throw new Error(`cannot make texture "${FARMER_PIN.portraitKey}"`)
  const focusY = footY - FARMER_HEAD_ABOVE_FOOT + FARMER_PIN.portraitFocusBelowHead
  texture.stamp(lookKey, FARMER_PIN.portraitFrame, Math.round(radius - footX), Math.round(radius - focusY), {
    originX: 0,
    originY: 0,
  })
  const cut = outsideCircle(scene, radius)
  texture.erase(cut, 0, 0)
  texture.render()
  cut.destroy()
}
