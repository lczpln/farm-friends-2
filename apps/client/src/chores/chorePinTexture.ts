import type Phaser from 'phaser'
import { CHORE_PIN, type ChorePinLook } from '../constants/chores'
import type { PinShape } from './pinPose'

/** A pixel counts as inside a shape by its centre. */
const PIXEL_CENTRE = 0.5

/** Whether a point (px from the beak's tip) is on the paper: the disc, or the beak that narrows from inside it. */
function isPaper({ radius, middle }: PinShape, x: number, y: number): boolean {
  if (Math.hypot(x - middle.x, y - middle.y) <= radius) return true
  const { halfWidth, tuck } = CHORE_PIN.beak
  const reach = Math.hypot(middle.x, middle.y)
  const alongBeak = (x * middle.x + y * middle.y) / reach
  const offBeak = Math.abs(x * middle.y - y * middle.x) / reach
  const beakLength = reach - radius + tuck
  return alongBeak >= 0 && alongBeak < beakLength && offBeak <= (alongBeak / beakLength) * halfWidth
}

/** How many px a point lies inside the paper's edge, counted up to `most`. */
function depthAt(shape: PinShape, x: number, y: number, most: number): number {
  for (let depth = 0; depth < most; depth++) {
    for (let dy = -depth - 1; dy <= depth + 1; dy++) {
      for (let dx = -depth - 1; dx <= depth + 1; dx++) {
        if (Math.hypot(dx, dy) <= depth + 1 && !isPaper(shape, x + dx, y + dy)) return depth
      }
    }
  }
  return most
}

/** A pin's picture and where its beak's tip is in it. */
export interface ChorePinPicture {
  key: string
  tipX: number
  tipY: number
}

/**
 * A pin's paper, painted once a shape, pixel by pixel, so its edge stays crisp: a tone line round disc and beak, a lit
 * and a shaded edge inside it, and a face that shares the disc's middle, where the number goes.
 */
export function chorePinPicture(scene: Phaser.Scene, look: ChorePinLook, shape: PinShape): ChorePinPicture {
  const { radius, middle } = shape
  const tipX = Math.max(0, radius - middle.x)
  const tipY = radius - middle.y
  const picture = { key: `${look.key}-${radius}-${middle.x}`, tipX, tipY }
  if (scene.textures.exists(picture.key)) return picture
  const width = tipX + Math.max(0, middle.x + radius)
  const canvas = scene.textures.createCanvas(picture.key, width, tipY)
  if (!canvas) throw new Error(`cannot make texture "${picture.key}"`)
  const { line } = CHORE_PIN
  const context = canvas.getContext()
  for (let row = 0; row < tipY; row++) {
    for (let column = 0; column < width; column++) {
      const x = column - tipX + PIXEL_CENTRE
      const y = row - tipY + PIXEL_CENTRE
      if (!isPaper(shape, x, y)) continue
      const depth = depthAt(shape, x, y, line * 2)
      const isLit = x - middle.x + (y - middle.y) < 0
      const colour = depth < line ? look.outline : depth >= line * 2 ? look.face : isLit ? look.light : look.shade
      context.fillStyle = `#${colour.toString(16).padStart(6, '0')}`
      context.fillRect(column, row, 1, 1)
    }
  }
  canvas.refresh()
  return picture
}
