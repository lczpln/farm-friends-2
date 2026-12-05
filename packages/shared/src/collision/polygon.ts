import type { Vec2 } from '../iso/vector'

/** A closed polygon on the ground, in tile units. */
export type GroundPolygon = readonly Vec2[]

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
