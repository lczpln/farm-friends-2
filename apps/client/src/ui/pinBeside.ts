import { PINS_BESIDE } from '../constants/ui'
import type { PinSpot, ScreenBox } from './farmerPinPlacement'

/** Which way round the edge: +1 clockwise on the screen, -1 the other way. */
type Side = 1 | -1

/** A point on the screen (screen art px). */
interface ScreenPoint {
  x: number
  y: number
}

const FULL_TURN = Math.PI * 2

/**
 * Keeps an edge pin beside another one that rides the same edge (Lucas, 2026-12-25: the home pin and the farmer's never
 * cover each other). The other pin keeps its true place; this one stops `clearPx` short of it along the edge, and once
 * its own target is past the other's it rolls round the inside to the other side. Its place never jumps.
 */
export class PinBeside {
  private side: Side = 1
  /** How far it has rolled over to `side`, 0..1. */
  private roll = 1
  /** How much room it makes, 0..1: it slides aside when the other pin springs up and back once that one is gone. */
  private room = 0
  private readonly other: ScreenPoint = { x: 0, y: 0 }

  /**
   * Moves `spot`, the pin's true place on the edge of `free`, clear of `other` (undefined while that pin is hidden).
   * `fresh`: this pin only now came up, so it does so where there is room.
   */
  place(free: ScreenBox, spot: PinSpot, other: Readonly<ScreenPoint> | undefined, deltaMs: number, fresh: boolean) {
    const step = deltaMs / PINS_BESIDE.roomMs
    this.room = fresh ? Number(!!other) : clamp01(this.room + (other ? step : -step))
    if (this.room === 0) return
    if (other) {
      this.other.x = other.x
      this.other.y = other.y
    }
    this.chooseSide(free, spot, deltaMs, fresh)
    const at = this.clearPlace(free, spot)
    const room = smooth(this.room)
    spot.x = Math.round(spot.x + (at.x - spot.x) * room)
    spot.y = Math.round(spot.y + (at.y - spot.y) * room)
  }

  /** The side its true place is on; it changes only once that place is well past the other pin, so it never dithers. */
  private chooseSide(free: ScreenBox, spot: ScreenPoint, deltaMs: number, fresh: boolean): void {
    const past = edgeOffset(free, this.other, spot)
    if (fresh) {
      this.side = past < 0 ? -1 : 1
      this.roll = 1
      return
    }
    this.roll = clamp01(this.roll + deltaMs / PINS_BESIDE.rollMs)
    if (past * this.side >= -PINS_BESIDE.turnPx) return
    this.side = past < 0 ? -1 : 1
    // Clear of the other pin there is nothing to roll round; a roll cut short goes back the way it came.
    this.roll = distance(spot, this.other) >= PINS_BESIDE.clearPx ? 1 : 1 - this.roll
  }

  /** Where the pin stands clear of the other: its true place, a step along the edge, or on the way round the inside. */
  private clearPlace(free: ScreenBox, spot: ScreenPoint): ScreenPoint {
    const { clearPx } = PINS_BESIDE
    const to = distance(spot, this.other) >= clearPx ? spot : alongEdge(free, this.other, this.side, clearPx)
    if (this.roll === 1) return to
    const from = alongEdge(free, this.other, this.side === 1 ? -1 : 1, clearPx)
    const middle = { x: (free.left + free.right) / 2, y: (free.top + free.bottom) / 2 }
    const start = this.angleTo(from)
    let turn = positiveTurn(this.angleTo(to) - start)
    if (positiveTurn(this.angleTo(middle) - start) > turn) turn -= FULL_TURN
    const share = smooth(this.roll)
    const angle = start + turn * share
    const reach = clearPx + (distance(to, this.other) - clearPx) * share
    return { x: this.other.x + Math.cos(angle) * reach, y: this.other.y + Math.sin(angle) * reach }
  }

  private angleTo(point: ScreenPoint): number {
    return Math.atan2(point.y - this.other.y, point.x - this.other.x)
  }
}

/** The point on the edge of `box`, going `side` round from `from`, that is `clear` px from it as the crow flies. */
export function alongEdge(box: ScreenBox, from: ScreenPoint, side: Side, clear: number): ScreenPoint {
  const length = edgeLength(box)
  const start = edgePlace(box, from)
  // The first corner ahead: before it the way is straight, past it the distance grows as a right triangle's.
  const corners = cornerPlaces(box)
  const ahead = corners.map((corner) => positiveMod((corner - start) * side, length)).filter((way) => way > 0)
  const toCorner = Math.min(...ahead)
  const way = toCorner >= clear ? clear : toCorner + Math.sqrt(clear * clear - toCorner * toCorner)
  return edgePoint(box, start + way * side)
}

/** How far round the edge of `box` `to` is from `from`, the shorter way: more than 0 clockwise. */
export function edgeOffset(box: ScreenBox, from: ScreenPoint, to: ScreenPoint): number {
  const length = edgeLength(box)
  const offset = positiveMod(edgePlace(box, to) - edgePlace(box, from), length)
  return offset > length / 2 ? offset - length : offset
}

function edgeLength(box: ScreenBox): number {
  return 2 * (box.right - box.left + box.bottom - box.top)
}

/** The corners' places round the edge, clockwise from the top left one. */
function cornerPlaces(box: ScreenBox): number[] {
  const width = box.right - box.left
  const height = box.bottom - box.top
  return [0, width, width + height, 2 * width + height]
}

/** How far round the edge, clockwise from the top left corner, the point of it nearest to `point` is. */
function edgePlace(box: ScreenBox, point: ScreenPoint): number {
  const [topLeft, topRight, bottomRight, bottomLeft] = cornerPlaces(box) as [number, number, number, number]
  const x = Math.min(Math.max(point.x, box.left), box.right)
  const y = Math.min(Math.max(point.y, box.top), box.bottom)
  const sides = [
    { off: y - box.top, place: topLeft + x - box.left },
    { off: box.right - x, place: topRight + y - box.top },
    { off: box.bottom - y, place: bottomRight + box.right - x },
    { off: x - box.left, place: bottomLeft + box.bottom - y },
  ]
  return sides.reduce((near, side) => (side.off < near.off ? side : near)).place
}

/** The point this far round the edge, clockwise from the top left corner. */
function edgePoint(box: ScreenBox, place: number): ScreenPoint {
  const [, topRight, bottomRight, bottomLeft] = cornerPlaces(box) as [number, number, number, number]
  const at = positiveMod(place, edgeLength(box))
  if (at <= topRight) return { x: box.left + at, y: box.top }
  if (at <= bottomRight) return { x: box.right, y: box.top + at - topRight }
  if (at <= bottomLeft) return { x: box.right - (at - bottomRight), y: box.bottom }
  return { x: box.left, y: box.bottom - (at - bottomLeft) }
}

function distance(a: ScreenPoint, b: ScreenPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function positiveMod(value: number, by: number): number {
  return ((value % by) + by) % by
}

function positiveTurn(angle: number): number {
  return positiveMod(angle, FULL_TURN)
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/** Starts and ends at rest; `smooth(1 - t)` is `1 - smooth(t)`, so a way back is the way there. */
function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}
