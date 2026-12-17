import type Phaser from 'phaser'
import { BUBBLE_PAPER_COLOURS } from '../constants/interaction'
import { FARMER_PIN } from '../constants/ui'

/** A pixel counts as inside a shape by its centre. */
const PIXEL_CENTRE = 0.5

/**
 * The pin's tail, pointing right (the pin turns it): a paper triangle drawn over the disc's rim. Its first
 * `tailTuck - line` columns are plain paper inside the disc (covering the rim there); from where the disc's outline
 * runs, the tail's own outline carries it on to the tip, so disc and tail make one silhouette. Drawn once per game,
 * like the bubbles' paper (provisional until atelier's paper exists).
 */
export function ensurePinTailTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(FARMER_PIN.tailKey)) return
  const length = FARMER_PIN.tailLength + FARMER_PIN.tailTuck
  const half = FARMER_PIN.tailHalfWidth
  const height = half * 2
  const plain = FARMER_PIN.tailTuck - FARMER_PIN.line
  const canvas = scene.textures.createCanvas(FARMER_PIN.tailKey, length, height)
  if (!canvas) throw new Error(`cannot make texture "${FARMER_PIN.tailKey}"`)
  // The triangle narrows from its full width where the disc's outline is to a point at the tip.
  const inside = (x: number, y: number) => {
    if (y < 0 || y >= height || x >= length) return false
    const along = Math.max(0, x + PIXEL_CENTRE - plain) / (length - plain)
    return Math.abs(y + PIXEL_CENTRE - half) <= half * (1 - along)
  }
  const context = canvas.getContext()
  const paint = (colour: number) => (context.fillStyle = `#${colour.toString(16).padStart(6, '0')}`)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < length; x++) {
      if (!inside(x, y)) continue
      let edge = false
      for (let k = 1; k <= FARMER_PIN.line && !edge; k++) {
        edge = !inside(x + k, y) || !inside(x, y - k) || !inside(x, y + k)
      }
      paint(edge && x >= plain ? BUBBLE_PAPER_COLOURS.outline : BUBBLE_PAPER_COLOURS.paper)
      context.fillRect(x, y, 1, 1)
    }
  }
  canvas.refresh()
}
