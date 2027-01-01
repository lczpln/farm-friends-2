import { FENCE_ITEM, type FenceItemId } from '../constants/fence'
import { FENCE_HALF_THICKNESS_TILES, GARDEN_FENCE_FRAME, type FenceLines } from '../farming/gardenFence'
import { doesPolygonOverlapRect, type GroundPolygon } from '../collision/polygon'
import { PLACE_STEP_TILES } from '../constants/world'
import type { Vec2 } from '../iso/vector'
import type { FenceRun } from '../player/PlayerDoc'
import type { Cell } from '../wilds/growthGround'

/**
 * The decoration fence's shapes. A run lies on the edge between two cells, from the corner (u, v) one tile along its
 * axis, so runs that share a corner share its post: straight lines, corners and crossings join by themselves.
 */

/** Atlas frames of a run and of the gate, closed, half open and open. */
export const FENCE_FRAME = {
  run: { u: GARDEN_FENCE_FRAME.alongU, v: GARDEN_FENCE_FRAME.alongV },
  gate: { u: 'portao-cerca_desce-direita', v: 'portao-cerca_desce-esquerda' },
  gateHalf: { u: 'portao-cerca-meio_desce-direita', v: 'portao-cerca-meio_desce-esquerda' },
  gateOpen: { u: 'portao-cerca-aberto_desce-direita', v: 'portao-cerca-aberto_desce-esquerda' },
} as const

export function isFenceItem(value: unknown): value is FenceItemId {
  return value === FENCE_ITEM.run || value === FENCE_ITEM.gate
}

/** The Bolsa's item a standing run goes back to. */
export const fenceItemOf = (run: FenceRun): FenceItemId => (run.gate ? FENCE_ITEM.gate : FENCE_ITEM.run)

/** The edge a run lies on: no two runs share one. */
export const fenceKey = ({ u, v, dir }: FenceRun): string => `${dir}:${u},${v}`

/** Where a run is drawn and tapped: the middle of its edge (tiles). */
export function fenceFoot({ u, v, dir }: FenceRun): Vec2 {
  return dir === 'u' ? { x: u + 0.5, y: v } : { x: u, y: v + 0.5 }
}

/** The two cells a run stands between. */
export function cellsBesideFence({ u, v, dir }: FenceRun): [Cell, Cell] {
  return dir === 'u'
    ? [
        { u, v: v - 1 },
        { u, v },
      ]
    : [
        { u: u - 1, v },
        { u, v },
      ]
}

/** The ground a run blocks. */
export function fenceFootprint({ u, v, dir }: FenceRun): GroundPolygon {
  const t = FENCE_HALF_THICKNESS_TILES
  const [x0, y0, x1, y1] = dir === 'u' ? [u, v - t, u + 1, v + t] : [u - t, v, u + t, v + 1]
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
}

/** The footprints that stop a walker: a gate opens for whoever comes, so it stops nobody. */
export function fenceBlockers(runs: readonly FenceRun[] = []): GroundPolygon[] {
  return runs.filter((run) => !run.gate).map(fenceFootprint)
}

/** How far (tiles) past its line a run must meet something to cut it, so what ends on the line itself is not cut. */
const CUT_TOLERANCE_TILES = 1e-3

/**
 * Whether a run would cut through something that takes this ground: it has ground right at the run's line on each side
 * of it. Things stand flush against a fence on both its sides, as it has no thickness here.
 */
export function cutsThrough({ u, v, dir }: FenceRun, ground: readonly GroundPolygon[]): boolean {
  const near = CUT_TOLERANCE_TILES
  const far = PLACE_STEP_TILES
  const isOnSide = (from: number, to: number) =>
    ground.some((polygon) =>
      dir === 'u'
        ? doesPolygonOverlapRect(polygon, u + near, v + from, u + 1 - near, v + to)
        : doesPolygonOverlapRect(polygon, u + from, v + near, u + to, v + 1 - near),
    )
  return isOnSide(-far, -near) && isOnSide(near, far)
}

/** Whether a run stands between two of these cells, which something that grows needs as one. */
export function splitsCells(run: FenceRun, cells: readonly Cell[]): boolean {
  return cellsBesideFence(run).every((side) => cells.some((cell) => cell.u === side.u && cell.v === side.v))
}

/** Whether a run lies on a garden's own fence or inside it. */
export function touchesGarden({ u, v, dir }: FenceRun, { u0, v0, u1, v1 }: FenceLines): boolean {
  return dir === 'u' ? u >= u0 && u < u1 && v >= v0 && v <= v1 : v >= v0 && v < v1 && u >= u0 && u <= u1
}

/** The standing runs of the straight line `run` is in, joined post to post, `run` among them. */
export function fenceLineOf(runs: readonly FenceRun[], run: FenceRun): FenceRun[] {
  const byKey = new Map(runs.map((each) => [fenceKey(each), each]))
  const line: FenceRun[] = []
  const step = (by: number) => {
    let { u, v } = run
    for (;;) {
      if (run.dir === 'u') u += by
      else v += by
      const next = byKey.get(fenceKey({ u, v, dir: run.dir }))
      if (!next) return
      line.push(next)
    }
  }
  const own = byKey.get(fenceKey(run))
  if (own) line.push(own)
  step(1)
  step(-1)
  return line
}
