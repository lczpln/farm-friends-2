import type { GroundPolygon } from '../collision/polygon'
import { GATE_DECORATIONS } from '../decoration/catalogue'
import type { Vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'

/** What only the farm's gate wears (GATE_DECORATIONS). */
export const isTiedToGate = (frame: string): boolean => (GATE_DECORATIONS as ReadonlySet<string>).has(frame)

/** Ribbons attach to a post, so only the attachment cell is reserved. */
export function placedShape(map: GameMap | undefined, frame: string): GroundPolygon {
  return isTiedToGate(frame) ? [] : (map?.footprints?.get(frame) ?? [])
}

/** Match cellsUnder's open edges. Keep an existing grid phase if it already fits the authored span. */
const EPSILON = 1e-6
function axis(wanted: number, original: number, min: number, max: number) {
  const span = Math.ceil(max - min - EPSILON)
  const fits = (phase: number) => Math.ceil(max + phase - EPSILON) - Math.floor(min + phase + EPSILON) <= span
  // A two-tile bench straddles a tile boundary, a one-tile vase sits on a centre. For an
  // asymmetric footprint neither lattice may fit. Centre the polygon, retaining its pivot offset.
  const phase = fits(original) ? original : fits(0.5) ? 0.5 : fits(0) ? 0 : span / 2 - (min + max) / 2
  return phase + Math.round(wanted - phase)
}

/** Translate the foot, never resize the exported collision or use sprite dimensions. */
export function footAnchor(shape: GroundPolygon | undefined, wanted: Vec2, original: Vec2 = { x: 0.5, y: 0.5 }): Vec2 {
  if (!shape?.length)
    return { x: original.x + Math.round(wanted.x - original.x), y: original.y + Math.round(wanted.y - original.y) }
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (const p of shape) {
    left = Math.min(left, p.x)
    right = Math.max(right, p.x)
    top = Math.min(top, p.y)
    bottom = Math.max(bottom, p.y)
  }
  return { x: axis(wanted.x, original.x, left, right), y: axis(wanted.y, original.y, top, bottom) }
}
