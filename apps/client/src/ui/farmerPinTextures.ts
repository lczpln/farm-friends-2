import type Phaser from 'phaser'
import { FARMER_HEAD_ABOVE_FOOT } from '../constants/character'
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

/** A head cut round from a baked look: the texture to make, its radius, and where in the look's frame to cut. */
export interface HeadCut {
  key: string
  radius: number
  /** The baked look and its frame (a standing pose facing the viewer). */
  lookKey: string
  frame: string
  /** Where the foot is inside the frame. */
  footX: number
  footY: number
  /** The cut's middle, this far below the top of the head. */
  focusBelowHead: number
}

/**
 * Paints a character's head, cut round, from their baked look (a GPU texture, so it is stamped, not copied by the
 * CPU): the farmer pin's portrait, a letter's sender (#289). Painted again when called again.
 */
export function paintHeadPortrait(scene: Phaser.Scene, cut: HeadCut): void {
  const { key, radius } = cut
  if (scene.textures.exists(key)) scene.textures.remove(key)
  const texture = scene.textures.addDynamicTexture(key, radius * 2, radius * 2)
  if (!texture) throw new Error(`cannot make texture "${key}"`)
  const focusY = cut.footY - FARMER_HEAD_ABOVE_FOOT + cut.focusBelowHead
  texture.stamp(cut.lookKey, cut.frame, Math.round(radius - cut.footX), Math.round(radius - focusY), {
    originX: 0,
    originY: 0,
  })
  const outside = outsideCircle(scene, radius)
  texture.erase(outside, 0, 0)
  texture.render()
  outside.destroy()
}

/** Paints the farmer pin's head from the farmer's baked look; `footX/footY` is where the foot is inside the frame. */
export function paintFarmerPortrait(scene: Phaser.Scene, lookKey: string, footX: number, footY: number): void {
  paintHeadPortrait(scene, {
    key: FARMER_PIN.portraitKey,
    radius: FARMER_PIN.portraitRadius,
    lookKey,
    frame: FARMER_PIN.portraitFrame,
    footX,
    footY,
    focusBelowHead: FARMER_PIN.portraitFocusBelowHead,
  })
}
