import { WORK_AREA_ENERGY, WORK_AREA_SHAPES, type AreaTool, type WorkAreaShape } from '../constants/tools'
import { hasEnergy, spendEnergy } from '../energy/energy'
import {
  FARM_REFUSAL,
  tillCell,
  tillRefusal,
  waterCell,
  waterRefusal,
  type FarmContext,
  type FarmRefusal,
} from './plots'

/**
 * Work areas of the better hoe and can (#401): one tap works a shape of plots around the one tapped, for one cost that
 * is more than a plot's and less than tapping them one by one. The shape a tool may use follows its tier.
 */

/** The grid axis a line of 3 lies along: `u` runs along a garden row (a tap), `v` across it. */
export type AreaAxis = 'u' | 'v'

export interface WorkArea {
  shape: WorkAreaShape
  axis: AreaAxis
}

export interface AreaCell {
  u: number
  v: number
}

/** A single plot, as every tool works without a bigger area. */
export const ONE_PLOT: Readonly<WorkArea> = { shape: 'one', axis: 'u' }

/** What a tap of an area would do now: the plots it works (centre out), its energy, or why it does nothing. */
export interface AreaPlan {
  cells: AreaCell[]
  energy: number
  refusal: FarmRefusal | null
}

/** Offsets of each shape from its centre plot, centre first, then nearest first (the can runs out from the centre). */
const ORTHOGONAL: readonly AreaCell[] = [
  { u: 0, v: -1 },
  { u: 1, v: 0 },
  { u: 0, v: 1 },
  { u: -1, v: 0 },
]
const DIAGONAL: readonly AreaCell[] = [
  { u: -1, v: -1 },
  { u: 1, v: -1 },
  { u: 1, v: 1 },
  { u: -1, v: 1 },
]
/** The ring that makes a 3x3 a 5x5, nearest to the centre first. */
const OUTER_RING: readonly AreaCell[] = [-2, -1, 0, 1, 2]
  .flatMap((v) => [-2, -1, 0, 1, 2].map((u) => ({ u, v })))
  .filter(({ u, v }) => Math.max(Math.abs(u), Math.abs(v)) === 2)
  .sort((a, b) => Math.hypot(a.u, a.v) - Math.hypot(b.u, b.v))

function offsetsOf(shape: WorkAreaShape, axis: AreaAxis): readonly AreaCell[] {
  const centre = { u: 0, v: 0 }
  switch (shape) {
    case 'one':
      return [centre]
    case 'line':
      return axis === 'u' ? [centre, { u: -1, v: 0 }, { u: 1, v: 0 }] : [centre, { u: 0, v: -1 }, { u: 0, v: 1 }]
    case 'cross':
      return [centre, ...ORTHOGONAL]
    case 'square':
      return [centre, ...ORTHOGONAL, ...DIAGONAL]
    case 'block':
      return [centre, ...ORTHOGONAL, ...DIAGONAL, ...OUTER_RING]
  }
}

/** The plots of a shape around (u, v), the centre first and then nearest first. */
export function workArea(u: number, v: number, area: WorkArea): AreaCell[] {
  return offsetsOf(area.shape, area.axis).map((o) => ({ u: u + o.u, v: v + o.v }))
}

/** The shapes a tool's tier unlocks, smallest first (ferro: only one plot). */
export function shapesForTier(tier: number): readonly WorkAreaShape[] {
  return WORK_AREA_SHAPES.slice(0, Math.max(0, Math.min(tier, WORK_AREA_SHAPES.length - 1)) + 1)
}

/** The tool tier a shape needs. */
export function tierForShape(shape: WorkAreaShape): number {
  return WORK_AREA_SHAPES.indexOf(shape)
}

/** Energy one tap costs for the plots it actually works: never more than one by one, nothing when it works none. */
export function areaCost(tool: AreaTool, shape: WorkAreaShape, worked: number): number {
  if (worked <= 0) return 0
  const table = WORK_AREA_ENERGY[tool]
  return Math.min(table[tierForShape(shape)]!, table[0]! * worked)
}

/** Plans a tap of the hoe on (u, v): the plots it would till, and the energy. */
export function planTill(ctx: FarmContext, u: number, v: number, area: WorkArea): AreaPlan {
  return plan(ctx, u, v, area, 'enxada', (cu, cv) => tillRefusal(ctx, cu, cv), Number.POSITIVE_INFINITY)
}

/** Plans a tap of the can on (u, v): the plots it would water (as many as it holds charges, centre out). */
export function planWater(ctx: FarmContext, u: number, v: number, area: WorkArea): AreaPlan {
  return plan(ctx, u, v, area, 'regador', (cu, cv) => waterRefusal(ctx, cu, cv), ctx.doc.tools.canCharges)
}

function plan(
  ctx: FarmContext,
  u: number,
  v: number,
  area: WorkArea,
  tool: AreaTool,
  refusalAt: (u: number, v: number) => FarmRefusal | null,
  most: number,
): AreaPlan {
  if (!shapesForTier(ctx.doc.tools.tiers[tool]).includes(area.shape)) {
    return { cells: [], energy: 0, refusal: FARM_REFUSAL.toolTooWeak }
  }
  const cells: AreaCell[] = []
  let firstRefusal: FarmRefusal | null = null
  let ranOut = false
  for (const cell of workArea(u, v, area)) {
    const refusal = refusalAt(cell.u, cell.v)
    if (refusal) firstRefusal ??= refusal
    else if (cells.length < most) cells.push(cell)
    else ranOut = true
  }
  // An area that works no plot does nothing and costs nothing: the can is dry where a plot would take water, else it
  // says why its centre (or the first plot) can't be worked.
  if (cells.length === 0) {
    return { cells, energy: 0, refusal: ranOut ? FARM_REFUSAL.canEmpty : (firstRefusal ?? FARM_REFUSAL.cannotTill) }
  }
  const energy = areaCost(tool, area.shape, cells.length)
  if (!hasEnergy(ctx.doc.energy, energy, ctx.now)) return { cells, energy, refusal: FARM_REFUSAL.noEnergy }
  return { cells, energy, refusal: null }
}

/** Tills an area: every plot its plan allows, for one cost. Returns the plots tilled, or why none. */
export function tillArea(ctx: FarmContext, u: number, v: number, area: WorkArea): AreaCell[] | FarmRefusal {
  const planned = planTill(ctx, u, v, area)
  if (planned.refusal) return planned.refusal
  spendEnergy(ctx.doc.energy, planned.energy, ctx.now)
  for (const cell of planned.cells) tillCell(ctx, cell.u, cell.v)
  return planned.cells
}

/** Waters an area: one charge per plot watered, centre out while the can holds water, for one cost. */
export function waterArea(ctx: FarmContext, u: number, v: number, area: WorkArea): AreaCell[] | FarmRefusal {
  const planned = planWater(ctx, u, v, area)
  if (planned.refusal) return planned.refusal
  spendEnergy(ctx.doc.energy, planned.energy, ctx.now)
  for (const cell of planned.cells) waterCell(ctx, cell.u, cell.v)
  return planned.cells
}
