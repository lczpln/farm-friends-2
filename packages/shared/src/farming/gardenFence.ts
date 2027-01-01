import type { CollisionGrid } from '../collision/CollisionGrid'
import { doesPolygonOverlapRect, rectPolygon, type GroundPolygon } from '../collision/polygon'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import { COLLISION_CELLS_PER_TILE } from '../constants/world'
import type { Vec2 } from '../iso/vector'
import { reachableCells } from '../pathfinding/reachable'
import type { GardenSize } from '../player/PlayerDoc'
import { gardenBounds, GARDEN_MARGIN_CELLS, GARDEN_START, GARDEN_STEPS, type FieldOrigin } from './garden'

/**
 * The fence round the fenced garden (#139, #314): one tile-long run (atelier piece `cerca-horta`) on every cell edge of
 * the garden's outline, including a grass margin only on the front and right. The left and back sides never move.
 * A step that adds a column moves the right side one cell out, a
 * step that adds a row moves the front side, with its gate and the sign. Server and client read the same layout: the
 * server for collision, the sign's place and who hops, the client to draw it.
 */

/** A side of the garden fence. */
export const FENCE_SIDE = { back: 'back', front: 'front', left: 'left', right: 'right' } as const
export type FenceSide = (typeof FENCE_SIDE)[keyof typeof FENCE_SIDE]

/** Atlas frames of a fence run: along u (back and front sides, down to the right) and along v (left and right sides). */
export const GARDEN_FENCE_FRAME = {
  alongU: 'cerca-horta_desce-direita',
  alongV: 'cerca-horta_desce-esquerda',
} as const
/** The sign by the garden gate, where a fence step is paid (#139). */
export const GARDEN_SIGN_FRAME = 'placa'

/** Half the thickness of a fence run's footprint across its line (tiles): the posts' depth seen on the ground. */
export const FENCE_HALF_THICKNESS_TILES = 0.11
/** The gate is the front side's run this many runs from the left corner: the way in, onto the margin path. */
export const GARDEN_GATE_RUN = 1
/** The sign stands in front of the front side's first run (left of the gate), this far out of the fence line (tiles). */
const SIGN_OUT_TILES = 0.5
const SIGN_ALONG_TILES = 0.5
/** The sign's footprint, a small square round its post (tiles). */
const SIGN_HALF_SIZE_TILES = 0.15

/** The fence's outline lines (cell edges, tiles): left u0, back v0, right u1, front v1. */
export interface FenceLines {
  u0: number
  v0: number
  u1: number
  v1: number
}

/** One run of the garden fence, or the sign: its stable key (so a run that moves is the same run), frame and foot. */
export interface GardenFencePiece {
  /** `<side>:<index>` for a run (index from the side's back or left end), `sign` for the sign. */
  key: string
  side: FenceSide
  frame: string
  /** Foot (tiles): a run's middle on its line, the sign's post. */
  u: number
  v: number
  footprint: GroundPolygon
}

/** The garden's fence lines for a garden size. */
export function fenceLines(origin: FieldOrigin, garden: GardenSize = GARDEN_START): FenceLines {
  const { u0, v0, u1, v1 } = gardenBounds(origin, garden)
  return {
    u0,
    v0,
    u1: u1 + GARDEN_MARGIN_CELLS,
    v1: v1 + GARDEN_MARGIN_CELLS,
  }
}

/** Every run of the garden fence (the gate's run left open) and the sign, for a garden size. */
export function gardenFencePieces(origin: FieldOrigin, garden: GardenSize = GARDEN_START): GardenFencePiece[] {
  const lines = fenceLines(origin, garden)
  const pieces: GardenFencePiece[] = []
  const width = lines.u1 - lines.u0
  const depth = lines.v1 - lines.v0
  for (let k = 0; k < width; k++) {
    pieces.push(runAlongU(FENCE_SIDE.back, k, lines.u0 + k, lines.v0))
    if (k !== GARDEN_GATE_RUN) pieces.push(runAlongU(FENCE_SIDE.front, k, lines.u0 + k, lines.v1))
  }
  for (let k = 0; k < depth; k++) {
    pieces.push(runAlongV(FENCE_SIDE.left, k, lines.u0, lines.v0 + k))
    pieces.push(runAlongV(FENCE_SIDE.right, k, lines.u1, lines.v0 + k))
  }
  pieces.push(gardenSign(origin, garden))
  return pieces
}

/** The sign by the gate: it stands on the front side's outside, so it moves out with the front side. */
export function gardenSign(origin: FieldOrigin, garden: GardenSize = GARDEN_START): GardenFencePiece {
  const lines = fenceLines(origin, garden)
  const u = lines.u0 + SIGN_ALONG_TILES
  const v = lines.v1 + SIGN_OUT_TILES
  const r = SIGN_HALF_SIZE_TILES
  return {
    key: 'sign',
    side: FENCE_SIDE.front,
    frame: GARDEN_SIGN_FRAME,
    u,
    v,
    footprint: [
      { x: u - r, y: v - r },
      { x: u + r, y: v - r },
      { x: u + r, y: v + r },
      { x: u - r, y: v + r },
    ],
  }
}

/** The middle of the gate's opening on the front line (tiles): where one walks in. */
export function gardenGate(origin: FieldOrigin, garden: GardenSize = GARDEN_START): Vec2 {
  const lines = fenceLines(origin, garden)
  return { x: lines.u0 + GARDEN_GATE_RUN + 0.5, y: lines.v1 }
}

/** The square before the gate: nothing stands there, so one always walks straight in. */
export function gardenDoorstep(origin: FieldOrigin, garden: GardenSize): GroundPolygon {
  const gate = gardenGate(origin, garden)
  return rectPolygon(gate.x - 0.5, gate.y, gate.x + 0.5, gate.y + 1)
}

function runAlongU(side: FenceSide, index: number, uStart: number, line: number): GardenFencePiece {
  const t = FENCE_HALF_THICKNESS_TILES
  return {
    key: `${side}:${index}`,
    side,
    frame: GARDEN_FENCE_FRAME.alongU,
    u: uStart + 0.5,
    v: line,
    footprint: [
      { x: uStart, y: line - t },
      { x: uStart + 1, y: line - t },
      { x: uStart + 1, y: line + t },
      { x: uStart, y: line + t },
    ],
  }
}

function runAlongV(side: FenceSide, index: number, line: number, vStart: number): GardenFencePiece {
  const t = FENCE_HALF_THICKNESS_TILES
  return {
    key: `${side}:${index}`,
    side,
    frame: GARDEN_FENCE_FRAME.alongV,
    u: line,
    v: vStart + 0.5,
    footprint: [
      { x: line - t, y: vStart },
      { x: line + t, y: vStart },
      { x: line + t, y: vStart + 1 },
      { x: line - t, y: vStart + 1 },
    ],
  }
}

/** Whether a ground point lies within `clearance` tiles of a fence run or the sign at a garden size. */
export function isNearFence(origin: FieldOrigin, garden: GardenSize, point: Vec2, clearance: number): boolean {
  const square: GroundPolygon = [
    { x: point.x - clearance, y: point.y - clearance },
    { x: point.x + clearance, y: point.y - clearance },
    { x: point.x + clearance, y: point.y + clearance },
    { x: point.x - clearance, y: point.y + clearance },
  ]
  return overlapsFence(origin, garden, square)
}

/** Whether a footprint (tiles) overlaps a fence run or the sign at a garden size. */
export function overlapsFence(origin: FieldOrigin, garden: GardenSize, footprint: GroundPolygon): boolean {
  return gardenFencePieces(origin, garden).some((piece) => {
    const [first, , third] = piece.footprint
    return doesPolygonOverlapRect(footprint, first!.x, first!.y, third!.x, third!.y)
  })
}

/** A farm cell (whole tiles). */
export interface FenceCell {
  u: number
  v: number
}

/**
 * The cells the fence and its sign stand on at a garden size (#314): both cells beside each run's line (its posts
 * reach into both) and the sign's cell. Nothing may stand on them when the fence gets there.
 */
export function fenceCellsOf(origin: FieldOrigin, garden: GardenSize = GARDEN_START): FenceCell[] {
  const lines = fenceLines(origin, garden)
  const cells = new Map<string, FenceCell>()
  const add = (u: number, v: number) => cells.set(`${u},${v}`, { u, v })
  for (let u = lines.u0; u < lines.u1; u++) {
    add(u, lines.v0 - 1)
    add(u, lines.v0)
    add(u, lines.v1 - 1)
    add(u, lines.v1)
  }
  for (let v = lines.v0; v < lines.v1; v++) {
    add(lines.u0 - 1, v)
    add(lines.u0, v)
    add(lines.u1 - 1, v)
    add(lines.u1, v)
  }
  const sign = gardenSign(origin, garden)
  add(Math.floor(sign.u), Math.floor(sign.v))
  return [...cells.values()]
}

/** Every garden size the fence ever stands at: the start and each step. */
export function gardenSizes(): GardenSize[] {
  return [GARDEN_START, ...GARDEN_STEPS.map(({ cols, rows }) => ({ cols, rows }))]
}

/** The fence cells of every step, start to 6x6 (#314): wild things never grow on them. */
export function fenceCellsOfEveryStep(origin: FieldOrigin): FenceCell[] {
  const cells = new Map<string, FenceCell>()
  for (const size of gardenSizes()) {
    for (const cell of fenceCellsOf(origin, size)) cells.set(`${cell.u},${cell.v}`, cell)
  }
  return [...cells.values()]
}

/** Room past whatever a hop clears (tiles): one collision cell, as the ground blocks whole cells under a footprint. */
const HOP_EXTRA_TILES = 1 / COLLISION_CELLS_PER_TILE
const HOP_CLEARANCE_TILES = FENCE_HALF_THICKNESS_TILES + FOOTPRINT_HALF_SIZE_TILES + HOP_EXTRA_TILES

/**
 * Where a farmer standing at `point` lands when the garden grows from `from` to `to` (#314): one cell outward with the
 * side that moves when they stand outside it and no further out than its new line (with the posts' reach), so the
 * boards never close over them; null when the move does not touch them.
 */
export function fenceHop(origin: FieldOrigin, from: GardenSize, to: GardenSize, point: Vec2): Vec2 | null {
  const before = fenceLines(origin, from)
  const after = fenceLines(origin, to)
  const reach = HOP_CLEARANCE_TILES
  let landing: Vec2 | null = null
  if (after.u1 > before.u1) {
    const alongside = point.y >= after.v0 - reach && point.y <= after.v1 + reach
    if (alongside && point.x > before.u1 && point.x < after.u1 + reach) {
      landing = { x: Math.max(point.x + 1, after.u1 + reach), y: point.y }
    }
  }
  if (after.v1 > before.v1) {
    const alongside = point.x >= after.u0 - reach && point.x <= after.u1 + reach
    if (alongside && point.y > before.v1 && point.y < after.v1 + reach) {
      landing = { x: point.x, y: Math.max(point.y + 1, after.v1 + reach) }
    }
    // The sign moves out with the front side: whoever stands where it lands steps out in front of it.
    const sign = gardenSign(origin, to)
    const at = landing ?? point
    const clear = SIGN_HALF_SIZE_TILES + FOOTPRINT_HALF_SIZE_TILES + HOP_EXTRA_TILES
    if (Math.abs(at.x - sign.u) < clear && Math.abs(at.y - sign.v) < clear && at.y > before.v1) {
      landing = { x: at.x, y: sign.v + clear }
    }
  }
  return landing
}

/** How far from where the hop aims a farmer may land when something solid is there (tiles). */
const HOP_SEARCH_TILES = 2

/**
 * Where a hop aimed at `aim` really lands: there, or, with the map's edge or something solid in the way (a garden
 * laid against the front edge), the nearest free spot outside the new fence, along it and beside the sign. `grid` is
 * the ground blocked with the garden at `to`. The spot always has a way to the garden's gate. Null when no spot is free: the garden can't grow then.
 */
export function clearFenceLanding(origin: FieldOrigin, to: GardenSize, aim: Vec2, grid: CollisionGrid): Vec2 | null {
  const isFree = (x: number, y: number) => !grid.isSquareBlocked(x, y, FOOTPRINT_HALF_SIZE_TILES)
  if (isFree(aim.x, aim.y)) return aim
  const lines = fenceLines(origin, to)
  const isInside = (x: number, y: number) => x > lines.u0 && x < lines.u1 && y > lines.v0 && y < lines.v1
  const reached = reachableCells(grid, gardenGate(origin, to))
  const step = 1 / COLLISION_CELLS_PER_TILE
  let best: Vec2 | null = null
  let bestDistance = HOP_SEARCH_TILES
  for (let x = aim.x - HOP_SEARCH_TILES; x <= aim.x + HOP_SEARCH_TILES; x += step) {
    for (let y = aim.y - HOP_SEARCH_TILES; y <= aim.y + HOP_SEARCH_TILES; y += step) {
      // Cell centres, so every screen and the server land on the same spot.
      const column = grid.cellOf(x)
      const row = grid.cellOf(y)
      if (column < 0 || row < 0 || column >= grid.columns || row >= grid.rows) continue
      const spot = { x: grid.cellCentre(column), y: grid.cellCentre(row) }
      const distance = Math.hypot(spot.x - aim.x, spot.y - aim.y)
      if (distance >= bestDistance || isInside(spot.x, spot.y) || !reached[row * grid.columns + column]) continue
      best = spot
      bestDistance = distance
    }
  }
  return best
}
