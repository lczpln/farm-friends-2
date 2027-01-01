import type { GroundPolygon } from '@ff2/shared'

/** The ground a piece's base covers, in tiles, its sides along the grid. */
export interface Base {
  u0: number
  v0: number
  u1: number
  v1: number
}

/** A piece that stands on the ground, as its order is worked out. */
export interface Standing {
  base: Base
  /** The box its picture fills, in world px. */
  picture: { left: number; top: number; right: number; bottom: number }
  /** The depth it would draw at with nothing beside it. */
  wanted: number
}

/** Bases that only touch are apart: no more than this much of a tile counts as the same line. */
const TOUCH_TILES = 1e-6
/** How far apart two ordered neighbours draw at least: what hangs on the one behind stays behind the other. */
export const ORDER_GAP = 0.25

/** How far before or behind a piece somebody draws, where there is room: clear of what hangs on it. */
const PERSON_GAP = 1

export function baseOf(footprint: GroundPolygon): Base {
  const us = footprint.map(({ x }) => x)
  const vs = footprint.map(({ y }) => y)
  return { u0: Math.min(...us), v0: Math.min(...vs), u1: Math.max(...us), v1: Math.max(...vs) }
}

/** Whether base `a` is nearer to the eye than `b`. Neither is where they overlap, or where they stand side by side. */
export function standsBefore(a: Base, b: Base): boolean {
  const isPast = a.u0 >= b.u1 - TOUCH_TILES || a.v0 >= b.v1 - TOUCH_TILES
  const isShort = a.u1 <= b.u0 + TOUCH_TILES || a.v1 <= b.v0 + TOUCH_TILES
  return isPast && !isShort
}

/**
 * The depths of pieces that stand near each other. A piece sorts by the middle of its base (`wanted`), which is wrong
 * for a small one close to a long one: a vase before the end of a fence run has its middle higher on the screen. So where
 * two pictures overlap, the two bases say who is in front. Each piece moves as little as the others let it, half of it
 * up and half down, so people, who sort by their feet, still pass before and behind it.
 */
export function standingDepths(pieces: readonly Standing[]): number[] {
  const behind = whoIsBehind(pieces)
  const order = fromTheBack(behind)
  const raised = pieces.map(({ wanted }) => wanted)
  for (const i of order) for (const j of behind[i]!) raised[i] = Math.max(raised[i]!, raised[j]! + ORDER_GAP)
  const lowered = pieces.map(({ wanted }) => wanted)
  for (const i of order.reverse())
    for (const j of behind[i]!) lowered[j] = Math.min(lowered[j]!, lowered[i]! - ORDER_GAP)
  return raised.map((depth, i) => (depth + lowered[i]!) / 2)
}

/** A piece as drawn now, for somebody on foot beside it. */
export interface Neighbour {
  base: Base
  depth: number
}

/**
 * The depth of somebody at `base` who would draw at `wanted`: before all that stands behind them and behind all that
 * stands before them. Where the pieces leave no room between the two, their own.
 */
export function depthBetween(base: Base, wanted: number, neighbours: readonly Neighbour[]): number {
  let behind = -Infinity
  let before = Infinity
  for (const piece of neighbours) {
    if (standsBefore(base, piece.base)) behind = Math.max(behind, piece.depth)
    else if (standsBefore(piece.base, base)) before = Math.min(before, piece.depth)
  }
  if (behind >= before || (wanted > behind && wanted < before)) return wanted
  if (wanted <= behind) return Math.min(behind + PERSON_GAP, (behind + before) / 2)
  return Math.max(before - PERSON_GAP, (behind + before) / 2)
}

/** For each piece, those its picture overlaps that stand behind it. */
function whoIsBehind(pieces: readonly Standing[]): number[][] {
  const behind: number[][] = pieces.map(() => [])
  const fromTheLeft = pieces.map((_, i) => i).sort((a, b) => pieces[a]!.picture.left - pieces[b]!.picture.left)
  fromTheLeft.forEach((i, place) => {
    const a = pieces[i]!
    for (let next = place + 1; next < fromTheLeft.length; next++) {
      const j = fromTheLeft[next]!
      const b = pieces[j]!
      if (b.picture.left >= a.picture.right) break
      if (a.picture.bottom <= b.picture.top || b.picture.bottom <= a.picture.top) continue
      if (standsBefore(a.base, b.base)) behind[i]!.push(j)
      else if (standsBefore(b.base, a.base)) behind[j]!.push(i)
    }
  })
  return behind
}

/** The pieces so that each comes after all that stand behind it. */
function fromTheBack(behind: readonly number[][]): number[] {
  const order: number[] = []
  const seen = new Set<number>()
  const visit = (i: number): void => {
    if (seen.has(i)) return
    seen.add(i)
    behind[i]!.forEach(visit)
    order.push(i)
  }
  behind.forEach((_, i) => visit(i))
  return order
}
