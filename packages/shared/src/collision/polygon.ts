import type { Vec2 } from '../iso/vector'

/** A closed polygon on the ground, in tile units. */
export type GroundPolygon = readonly Vec2[]

/** The rectangle between two opposite corners. */
export function rectPolygon(u0: number, v0: number, u1: number, v1: number): GroundPolygon {
  return [
    { x: u0, y: v0 },
    { x: u1, y: v0 },
    { x: u1, y: v1 },
    { x: u0, y: v1 },
  ]
}

/** A polygon around a foot, or any other offset from it, where that foot stands. */
export function polygonAt(shape: GroundPolygon, { x, y }: Vec2): GroundPolygon {
  return shape.map((point) => ({ x: x + point.x, y: y + point.y }))
}

/**
 * The point of a polygon (its inside or its edge) nearest to (x, y), written into `out`; returns the distance (0
 * inside).
 */
export function closestPointOfPolygon(x: number, y: number, polygon: GroundPolygon, out: Vec2): number {
  if (isPointInPolygon(x, y, polygon)) {
    out.x = x
    out.y = y
    return 0
  }
  let best = Number.POSITIVE_INFINITY
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j]!
    const b = polygon[i]!
    const dx = b.x - a.x
    const dy = b.y - a.y
    const lengthSq = dx * dx + dy * dy
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / lengthSq))
    const px = a.x + t * dx
    const py = a.y + t * dy
    const distance = Math.hypot(x - px, y - py)
    if (distance < best) {
      best = distance
      out.x = px
      out.y = py
    }
  }
  return best
}

/** Even-odd rule point-in-polygon test. */
export function isPointInPolygon(x: number, y: number, polygon: GroundPolygon): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!
    const b = polygon[j]!
    const crosses = a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
    if (crosses) inside = !inside
  }
  return inside
}

/**
 * Whether the polygon covers some area of the axis-aligned rectangle [minX, maxX] x [minY, maxY]; touching an edge
 * does not count.
 */
export function doesPolygonOverlapRect(
  polygon: GroundPolygon,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): boolean {
  const middleX = (minX + maxX) / 2
  const middleY = (minY + maxY) / 2
  if (isPointInPolygon(middleX, middleY, polygon)) return true
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    if (doesSegmentCrossRectInside(polygon[j]!, polygon[i]!, minX, minY, maxX, maxY)) return true
  }
  return false
}

/** Whether the segment a-b passes through the open inside of the rectangle (Liang-Barsky clipping). */
function doesSegmentCrossRectInside(a: Vec2, b: Vec2, minX: number, minY: number, maxX: number, maxY: number): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  if (dx === 0 && (a.x <= minX || a.x >= maxX)) return false
  if (dy === 0 && (a.y <= minY || a.y >= maxY)) return false
  let enter = 0
  let leave = 1
  // No list of the edges here: this runs thousands of times for each place a piece in hand is tried in.
  if (dx !== 0) {
    enter = Math.max(enter, ((dx > 0 ? minX : maxX) - a.x) / dx)
    leave = Math.min(leave, ((dx > 0 ? maxX : minX) - a.x) / dx)
  }
  if (dy !== 0) {
    enter = Math.max(enter, ((dy > 0 ? minY : maxY) - a.y) / dy)
    leave = Math.min(leave, ((dy > 0 ? maxY : minY) - a.y) / dy)
  }
  if (enter >= leave) return false
  // The clipped piece's middle must lie strictly inside, so a segment that only grazes an edge or a corner misses.
  const insideX = a.x + dx * ((enter + leave) / 2)
  const insideY = a.y + dy * ((enter + leave) / 2)
  return insideX > minX && insideX < maxX && insideY > minY && insideY < maxY
}
