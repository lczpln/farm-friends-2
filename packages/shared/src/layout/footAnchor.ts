import type { GroundPolygon } from '../collision/polygon'
import { PLACE_STEP_TILES } from '../constants/world'
import { GATE_DECORATIONS } from '../decoration/catalogue'
import type { Vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'
import { GARDEN_PIECE } from './gardenLayout'

/** What only the farm's gate wears (GATE_DECORATIONS). */
export const isTiedToGate = (frame: string): boolean => (GATE_DECORATIONS as ReadonlySet<string>).has(frame)

/** Ribbons attach to a post, so only the attachment cell is reserved. */
export function placedShape(map: GameMap | undefined, frame: string): GroundPolygon {
  return isTiedToGate(frame) ? [] : (map?.footprints?.get(frame) ?? [])
}

/**
 * How far a piece goes at a time as it is moved (tiles): a quarter of a square, whole squares for a garden, whose soil
 * is tilled by them, and for what hops from one piece of the gate to the next.
 */
export function placeStep(frame: string): number {
  return frame === GARDEN_PIECE || isTiedToGate(frame) ? 1 : PLACE_STEP_TILES
}

const EPSILON = 1e-6

/** One axis of the lattice, counted in steps. Keeps the phase a foot already has if the footprint fits its steps with it. */
function axis(wanted: number, original: number, min: number, max: number) {
  const span = Math.ceil(max - min - EPSILON)
  const fits = (phase: number) => Math.ceil(max + phase - EPSILON) - Math.floor(min + phase + EPSILON) <= span
  // A footprint an even number of steps wide sits over a line between two, an odd one on the middle of a step. For an
  // asymmetric footprint neither lattice may fit: centre the polygon, retaining its pivot offset.
  const phase = fits(original) ? original : fits(0.5) ? 0.5 : fits(0) ? 0 : span / 2 - (min + max) / 2
  return phase + Math.round(wanted - phase)
}

/**
 * The foot nearest to `wanted` from which the footprint takes as few steps of ground as it can (`step` tiles each), so
 * what stands beside it comes as near as the steps allow. Only the foot moves: the footprint is never resized.
 */
export function footAnchor(
  shape: GroundPolygon | undefined,
  wanted: Vec2,
  original: Vec2 = { x: 0.5, y: 0.5 },
  step = PLACE_STEP_TILES,
): Vec2 {
  const along = (key: 'x' | 'y') => {
    const at = wanted[key] / step
    const from = original[key] / step
    // With no ground of its own it only keeps its phase.
    if (!shape?.length) return step * (from + Math.round(at - from))
    const offsets = shape.map((point) => point[key] / step)
    return step * axis(at, from, Math.min(...offsets), Math.max(...offsets))
  }
  return { x: along('x'), y: along('y') }
}
