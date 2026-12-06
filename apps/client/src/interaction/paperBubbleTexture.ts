import type Phaser from 'phaser'
import { BUBBLE_PAPER_KEY } from '../constants/assets'
import { BUBBLE_PAPER_COLOURS, BUBBLE_PAPER_FIBRE_SPACING, BUBBLE_RADIUS } from '../constants/interaction'

/** Light comes from the upper left: the lit and shaded crescents are offset by this many art px. */
const CRESCENT_OFFSET_PX = 1
const FIBRE_HASH_A = 73856093
const FIBRE_HASH_B = 19349663

/**
 * Draws the provisional paper bubble as a texture, once at boot (the icons on it are atelier's).
 * Replace with atelier's paper material when it exists; the bubbles only use the texture keys.
 */
export function createPaperBubbleTextures(scene: Phaser.Scene): void {
  const size = BUBBLE_RADIUS * 2
  const centre = BUBBLE_RADIUS
  const inner = BUBBLE_RADIUS - 1
  const g = scene.make.graphics({}, false)
  g.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillCircle(centre, centre, BUBBLE_RADIUS)
  g.fillStyle(BUBBLE_PAPER_COLOURS.shade).fillCircle(centre, centre, inner)
  g.fillStyle(BUBBLE_PAPER_COLOURS.light).fillCircle(
    centre - CRESCENT_OFFSET_PX,
    centre - CRESCENT_OFFSET_PX,
    inner - 1,
  )
  g.fillStyle(BUBBLE_PAPER_COLOURS.paper).fillCircle(centre, centre, inner - 1)
  g.fillStyle(BUBBLE_PAPER_COLOURS.fibre)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inside = Math.hypot(x + 0.5 - centre, y + 0.5 - centre) < inner - 1.5
      const hash = ((x * FIBRE_HASH_A) ^ (y * FIBRE_HASH_B)) >>> 0
      if (inside && hash % (BUBBLE_PAPER_FIBRE_SPACING * BUBBLE_PAPER_FIBRE_SPACING) === 0) g.fillRect(x, y, 1, 1)
    }
  }
  g.generateTexture(BUBBLE_PAPER_KEY, size, size)
  g.destroy()
}
