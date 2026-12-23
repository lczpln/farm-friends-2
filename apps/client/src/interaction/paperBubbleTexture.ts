import type Phaser from 'phaser'
import { BUBBLE_PAPER_KEY } from '../constants/assets'
import { BUBBLE_PAPER_COLOURS, BUBBLE_PAPER_FIBRE_SPACING, BUBBLE_RADIUS } from '../constants/interaction'

/** Light comes from the upper left: the lit and shaded crescents are offset by this many art px. */
const CRESCENT_OFFSET_PX = 1
/** Width of the tone outline and of the shaded rim inside it (art px: a fine line at any density). */
const LINE_PX = 1
/** Fibres keep this far inside the paper so none touches the rim. */
const FIBRE_MARGIN_PX = 1.5
const PIXEL_CENTRE = 0.5
const FIBRE_HASH_A = 73856093
const FIBRE_HASH_B = 19349663

/**
 * Draws the provisional paper bubble as a texture, once at boot (the icons on it are atelier's).
 * Replace with atelier's paper material when it exists; the bubbles only use the texture keys.
 */
export function createPaperBubbleTextures(scene: Phaser.Scene): void {
  drawPaperDisc(scene, BUBBLE_PAPER_KEY, BUBBLE_RADIUS, LINE_PX)
}

/**
 * A paper with round ends in the bubbles' look (#649: the floor badge and the rows of a list), made once per size.
 * At `width === height` it is a disc. Returns the texture's key.
 */
export function paperPillTexture(scene: Phaser.Scene, width: number, height: number): string {
  const key = `${BUBBLE_PAPER_KEY}-${width}x${height}`
  if (scene.textures.exists(key)) return key
  const radius = Math.floor(height / 2)
  const g = scene.make.graphics({}, false)
  const pill = (colour: number, inset: number) => {
    const r = radius - inset
    g.fillStyle(colour)
    g.fillCircle(radius, radius, r).fillCircle(width - radius, radius, r)
    g.fillRect(radius, inset, width - radius * 2, height - inset * 2)
  }
  pill(BUBBLE_PAPER_COLOURS.outline, 0)
  pill(BUBBLE_PAPER_COLOURS.shade, LINE_PX)
  pill(BUBBLE_PAPER_COLOURS.paper, LINE_PX * 2)
  g.generateTexture(key, width, height)
  g.destroy()
  return key
}

/**
 * A paper disc of the bubbles' look, as a texture: a tone outline `linePx` wide, a shaded rim, a lit crescent at the
 * upper left and a few fibres. The bubbles use a fine line; the farmer's pin a heavier one so it holds its edge.
 */
export function drawPaperDisc(scene: Phaser.Scene, key: string, radius: number, linePx: number): void {
  if (scene.textures.exists(key)) return
  const size = radius * 2
  const centre = radius
  const inner = radius - linePx
  const g = scene.make.graphics({}, false)
  g.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillCircle(centre, centre, radius)
  g.fillStyle(BUBBLE_PAPER_COLOURS.shade).fillCircle(centre, centre, inner)
  g.fillStyle(BUBBLE_PAPER_COLOURS.light).fillCircle(
    centre - CRESCENT_OFFSET_PX,
    centre - CRESCENT_OFFSET_PX,
    inner - linePx,
  )
  g.fillStyle(BUBBLE_PAPER_COLOURS.paper).fillCircle(centre, centre, inner - linePx)
  g.fillStyle(BUBBLE_PAPER_COLOURS.fibre)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inside = Math.hypot(x + PIXEL_CENTRE - centre, y + PIXEL_CENTRE - centre) < inner - FIBRE_MARGIN_PX
      const hash = ((x * FIBRE_HASH_A) ^ (y * FIBRE_HASH_B)) >>> 0
      if (inside && hash % (BUBBLE_PAPER_FIBRE_SPACING * BUBBLE_PAPER_FIBRE_SPACING) === 0) g.fillRect(x, y, 1, 1)
    }
  }
  g.generateTexture(key, size, size)
  g.destroy()
}
