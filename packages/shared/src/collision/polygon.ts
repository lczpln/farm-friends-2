import type { Vec2 } from '../iso/vector'

/** A closed polygon on the ground, in tile units. */
export type GroundPolygon = readonly Vec2[]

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
