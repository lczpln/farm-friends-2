import { PINS_BESIDE } from '../constants/ui'
import type { PinSpot, ScreenBox } from './farmerPinPlacement'

/** Which way round the edge: +1 clockwise on the screen, -1 the other way. */
type Side = 1 | -1

/** A point on the screen (screen art px). */
interface ScreenPoint {
  x: number
  y: number
}

/** Another pin on the same edge: where it is, and how far this one keeps from it now. */
interface Neighbour extends ScreenPoint {
  /** How much of its room it has, 0..1: it grows as that pin springs up and is given back once it is gone. */
  room: number
  clear: number
}

/** A place on the edge beside a neighbour. */
interface Slot extends ScreenPoint {
  beside: Neighbour
  side: Side
}

const FULL_TURN = Math.PI * 2
/** Shares of a px that the sums may be off by. */
const TOLERANCE_PX = 0.01
/** From this near, a neighbour in the way is gone round; from farther the pin still heads straight on. */
const CONTACT_PX = 2

/**
 * Keeps an edge pin beside the others that ride the same edge (Lucas, 2026-12-25: pins never cover each other). The
 * others keep their places; this one stands on the edge as near its true place as there is room, and once that is past
 * a neighbour it rolls round the inside to the other side. It glides, and is never nearer to one than its room.
 */
export class PinBeside {
  private readonly at: ScreenPoint = { x: 0, y: 0 }
  private readonly neighbours: Neighbour[] = []
  private slot: Slot | undefined

  /**
   * Moves `spot`, the pin's true place on the edge of `free`, clear of `others` (always the same pins in the same order,
   * undefined while hidden). `fresh`: this pin only now came up, so it does so where there is room.
   */
  place(
    free: ScreenBox,
    spot: PinSpot,
    others: readonly (Readonly<ScreenPoint> | undefined)[],
    deltaMs: number,
    fresh: boolean,
  ): void {
    this.seeNeighbours(others, deltaMs, fresh)
    const around = this.neighbours.filter(({ clear }) => clear > 0)
    this.slot = isClear(spot, around) ? undefined : this.chooseSlot(free, spot, around)
    const to = this.slot ?? spot
    if (fresh) this.moveTo(to)
    else this.stepTowards(free, to, around, deltaMs)
    this.moveTo(nearestClear(free, this.at, around))
    spot.x = Math.round(this.at.x)
    spot.y = Math.round(this.at.y)
  }

  private seeNeighbours(others: readonly (Readonly<ScreenPoint> | undefined)[], deltaMs: number, fresh: boolean): void {
    const step = deltaMs / PINS_BESIDE.roomMs
    others.forEach((other, i) => {
      const neighbour = (this.neighbours[i] ??= { x: 0, y: 0, room: 0, clear: 0 })
      neighbour.room = fresh ? Number(!!other) : clamp01(neighbour.room + (other ? step : -step))
      neighbour.clear = PINS_BESIDE.clearPx * smooth(neighbour.room)
      if (!other) return
      neighbour.x = other.x
      neighbour.y = other.y
    })
  }

  /** The free place beside a neighbour nearest to `spot`; it changes only for one well nearer, so it never dithers. */
  private chooseSlot(free: ScreenBox, spot: ScreenPoint, around: readonly Neighbour[]): Slot | undefined {
    let best: Slot | undefined
    let bestWay = Infinity
    for (const beside of around)
      for (const side of [1, -1] as const) {
        const place = alongEdge(free, beside, side, beside.clear)
        if (!isClear(place, around)) continue
        const isKept = this.slot?.beside === beside && this.slot.side === side
        const way = Math.abs(edgeOffset(free, spot, place)) - (isKept ? PINS_BESIDE.turnPx * 2 : 0)
        if (way >= bestWay) continue
        bestWay = way
        best = { ...place, beside, side }
      }
    return best
  }

  /** A frame's glide towards `to`: straight, or round the inside of a neighbour in the way; it slows as it arrives. */
  private stepTowards(free: ScreenBox, to: ScreenPoint, around: readonly Neighbour[], deltaMs: number): void {
    const { glide } = PINS_BESIDE
    const left = distance(this.at, to)
    const speed = Math.min(glide.maxPxPerMs, Math.max(glide.minPxPerMs, left / glide.easeMs))
    const step = speed * deltaMs
    const inTheWay = around.find((other) => blocks(other, this.at, to))
    if (!inTheWay && left <= step) return this.moveTo(to)
    const next = inTheWay
      ? roundTheInside(free, inTheWay, this.at, to, step)
      : ahead(this.at, angleTo(this.at, to), step)
    this.at.x = Math.min(free.right, Math.max(free.left, next.x))
    this.at.y = Math.min(free.bottom, Math.max(free.top, next.y))
  }

  private moveTo({ x, y }: ScreenPoint): void {
    this.at.x = x
    this.at.y = y
  }
}

function isClear(point: ScreenPoint, around: readonly Neighbour[]): boolean {
  return around.every((other) => distance(point, other) >= other.clear - TOLERANCE_PX)
}

/** Whether `other`, right beside `from`, stands on the straight way to `to`. */
function blocks(other: Neighbour, from: ScreenPoint, to: ScreenPoint): boolean {
  if (distance(from, other) > other.clear + CONTACT_PX) return false
  const wayX = to.x - from.x
  const wayY = to.y - from.y
  const long = wayX * wayX + wayY * wayY
  if (long === 0) return false
  const share = clamp01(((other.x - from.x) * wayX + (other.y - from.y) * wayY) / long)
  return distance({ x: from.x + wayX * share, y: from.y + wayY * share }, other) < other.clear - CONTACT_PX
}

/** A `step` round the rim of `other`'s room, from `from` to `to` on the side of the middle of the screen. */
function roundTheInside(
  free: ScreenBox,
  other: Neighbour,
  from: ScreenPoint,
  to: ScreenPoint,
  step: number,
): ScreenPoint {
  const start = angleTo(other, from)
  const middle = { x: (free.left + free.right) / 2, y: (free.top + free.bottom) / 2 }
  // The way that does not come by the outside, whether the inside is still ahead or already behind.
  const outside = angleTo(middle, other)
  const isClockwise = positiveTurn(outside - start) >= positiveTurn(angleTo(other, to) - start)
  const turn = step / other.clear
  return ahead(other, start + (isClockwise ? turn : -turn), other.clear)
}

/** The point `way` px from `from` at `angle`. */
function ahead(from: ScreenPoint, angle: number, way: number): ScreenPoint {
  return { x: from.x + Math.cos(angle) * way, y: from.y + Math.sin(angle) * way }
}

/** The point of `box` nearest to `point` (a point of it) that is clear of everyone. */
function nearestClear(box: ScreenBox, point: ScreenPoint, around: readonly Neighbour[]): ScreenPoint {
  if (isClear(point, around)) return point
  let best = point
  let bestWay = Infinity
  for (const place of around.flatMap((other, i) => rimPlaces(box, point, other, around.slice(i + 1)))) {
    const way = distance(point, place)
    if (way < bestWay && isInside(box, place) && isClear(place, around)) {
      best = place
      bestWay = way
    }
  }
  return best
}

/** Where the nearest clear point can be on the rim of `other`'s room: straight out, or where it meets an edge or a rim. */
function rimPlaces(
  box: ScreenBox,
  point: ScreenPoint,
  other: Neighbour,
  rest: readonly Neighbour[],
): readonly ScreenPoint[] {
  const { x, y, clear } = other
  const places = [ahead(other, angleTo(other, point), clear)]
  for (const edge of [box.left, box.right]) {
    const half = Math.sqrt(clear * clear - (edge - x) ** 2)
    places.push({ x: edge, y: y - half }, { x: edge, y: y + half })
  }
  for (const edge of [box.top, box.bottom]) {
    const half = Math.sqrt(clear * clear - (edge - y) ** 2)
    places.push({ x: x - half, y: edge }, { x: x + half, y: edge })
  }
  for (const next of rest) {
    const apart = distance(other, next)
    const along = (apart * apart + clear * clear - next.clear * next.clear) / (2 * apart)
    const half = Math.sqrt(clear * clear - along * along)
    const wayX = (next.x - x) / apart
    const wayY = (next.y - y) / apart
    for (const side of [half, -half])
      places.push({ x: x + wayX * along - wayY * side, y: y + wayY * along + wayX * side })
  }
  // Rims that do not meet give no number.
  return places.filter((place) => Number.isFinite(place.x) && Number.isFinite(place.y))
}

function isInside(box: ScreenBox, { x, y }: ScreenPoint): boolean {
  return (
    x >= box.left - TOLERANCE_PX &&
    x <= box.right + TOLERANCE_PX &&
    y >= box.top - TOLERANCE_PX &&
    y <= box.bottom + TOLERANCE_PX
  )
}

function angleTo(from: ScreenPoint, to: ScreenPoint): number {
  return Math.atan2(to.y - from.y, to.x - from.x)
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
