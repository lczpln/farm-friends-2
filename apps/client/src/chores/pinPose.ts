import { CHORE_PIN, CHORE_PIN_SIGHT } from '../constants/chores'
import type { Box } from '../names/nameBox'

/** How a pin stands on its beak's tip: straight up, or leaning aside to leave in sight what is behind it. */
export type PinPose = 'up' | 'left' | 'right'

const SIDE_OF: Readonly<Record<PinPose, number>> = { up: 0, left: -1, right: 1 }
/** The first of those that hide as little wins. */
const POSES: readonly PinPose[] = ['up', 'left', 'right']

interface Point {
  readonly x: number
  readonly y: number
}

/** A pin's measures, in art px of the screen, from its beak's tip. */
export interface PinShape {
  readonly radius: number
  /** The disc's middle, on whole px. */
  readonly middle: Point
}

export function pinShape(pose: PinPose, isAway: boolean): PinShape {
  const { beak, lean } = CHORE_PIN
  const radius = isAway ? CHORE_PIN.radius.away : CHORE_PIN.radius.near
  const side = SIDE_OF[pose]
  if (side === 0) return { radius, middle: { x: 0, y: -(radius + beak.height) } }
  const reach = radius + lean.beakHeight
  return {
    radius,
    middle: { x: side * Math.round(reach * Math.sin(lean.angle)), y: -Math.round(reach * Math.cos(lean.angle)) },
  }
}

/** The square round a disc whose beak stands on `tip` (world px), `scale` world px to one of the screen. */
export function discBox({ radius, middle }: PinShape, tip: Point, scale: number): Box {
  const x = tip.x + middle.x * scale
  const y = tip.y + middle.y * scale
  const reach = radius * scale
  return { left: x - reach, right: x + reach, top: y - reach, bottom: y + reach }
}

/** How much of `box` lies within another, 0 to 1. */
function shareWithin(other: Box, box: Box): number {
  const width = Math.min(other.right, box.right) - Math.max(other.left, box.left)
  const height = Math.min(other.bottom, box.bottom) - Math.max(other.top, box.top)
  if (width <= 0 || height <= 0) return 0
  return (width * height) / ((box.right - box.left) * (box.bottom - box.top))
}

export interface StandingPin {
  /** Its beak's tip (world px). */
  readonly tip: Point
  /** How it stands now. */
  readonly pose: PinPose
  /** The thing it numbers (world px). */
  readonly thing: Box
}

/** What hangs over the ground while somebody takes something (world px). */
export interface Overhead {
  /** How much of a theft is done. */
  readonly bars: readonly Box[]
  /** The mask over each thief. */
  readonly masks: readonly Box[]
}

export const NOTHING_OVERHEAD: Overhead = { bars: [], masks: [] }

/**
 * How far up (world px) a pin stands off its thing: one that a bar lies over is numbered from the bar's edge, or the beak
 * would end on how much is left (critic).
 */
export function liftOff({ bars }: Overhead, { x, y }: Point): number {
  const over = bars.filter(({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y <= bottom)
  return Math.max(0, ...over.map(({ top }) => y - top))
}

/** What stands round the pins (world px). */
export interface PinSurroundings {
  /** What the camera shows: past its edge a number is cut. */
  readonly view: Box
  /** Whatever else one may tap. */
  readonly things: readonly Box[]
  /** They draw the eye: over a rock right behind one, a beak straight down seems to mean the torch (critic). */
  readonly flames: readonly Box[]
  readonly overhead: Overhead
}

/**
 * How each pin should stand so that none hides another number, a thing that waits or anything else one may tap (critic:
 * the 6 hid the rock of the 4, whose beak then seemed to mean the 6), means a flame, is cut by the screen's edge or
 * comes over what else hangs there. A pin moves only when that shows clearly more.
 */
export function choosePoses(
  pins: readonly StandingPin[],
  { view, things, flames, overhead }: PinSurroundings,
  isAway: boolean,
  scale: number,
): PinPose[] {
  const weight = CHORE_PIN_SIGHT
  const poses = pins.map(({ pose }) => pose)
  const discOf = (pin: StandingPin, pose: PinPose) => discBox(pinShape(pose, isAway), pin.tip, scale)
  /** As much ground past the tip as the disc covers before it: where the beak leads the eye. */
  const leadsTo = (pin: StandingPin, pose: PinPose) => {
    const { radius, middle } = pinShape(pose, isAway)
    return discBox({ radius, middle: { x: -middle.x, y: -middle.y } }, pin.tip, scale)
  }
  pins.forEach((pin, own) => {
    const costOf = (pose: PinPose): number => {
      const disc = discOf(pin, pose)
      let cost = (pose === 'up' ? 0 : weight.leaning) + (pose === pin.pose ? 0 : weight.moving)
      cost += weight.cut * (1 - shareWithin(view, disc))
      pins.forEach((other, i) => {
        if (i === own) return
        cost +=
          weight.thing * shareWithin(disc, other.thing) + weight.number * shareWithin(disc, discOf(other, poses[i]!))
      })
      for (const box of things) cost += weight.thing * shareWithin(disc, box)
      for (const box of [...overhead.bars, ...overhead.masks]) cost += weight.overhead * shareWithin(box, disc)
      for (const flame of flames) {
        cost += weight.thing * (shareWithin(disc, flame) + shareWithin(leadsTo(pin, pose), flame))
      }
      return cost
    }
    const costs = POSES.map(costOf)
    poses[own] = POSES[costs.indexOf(Math.min(...costs))]!
  })
  return poses
}
