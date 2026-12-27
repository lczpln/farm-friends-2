import type { ForestRankingTab, Vec2 } from '@ff2/shared'
import { BUTTON_TAP_MAX_TRAVEL_ART_PX } from '../../constants/input'
import { SKETCH, type SKETCH_WORDS } from '../../constants/rainSketch'

export type SketchPage = keyof typeof SKETCH_WORDS

export function openingSketch(seen: boolean, planted: ForestRankingTab): SketchPage {
  if (seen) return 'bloom'
  return planted.pinned?.own || planted.rows.some((row) => row.own) ? 'can' : 'seed'
}

export const SKETCH_TARGET = { seed: SKETCH.hole, can: SKETCH.sprout, drop: SKETCH.planet } as const
export const SKETCH_NEXT = { seed: 'can', can: 'drop', drop: 'bloom' } as const

export function nearSketch(point: Vec2, target: Vec2, radius: number): boolean {
  return Math.hypot(point.x - target.x, point.y - target.y) <= radius
}

export function holdsDrawing(page: SketchPage, point: Vec2): boolean {
  if (page !== 'bloom') return nearSketch(point, SKETCH.item, SKETCH.reach)
  return (
    Math.abs(point.x - SKETCH.replay.x) <= SKETCH.replayWidth && Math.abs(point.y - SKETCH.replay.y) <= SKETCH.reach
  )
}

/** A tap does the same as dragging to the drawing. A missed drag just puts the picture back. */
export function fitsDrawing(page: SketchPage, start: Vec2, end: Vec2): boolean {
  if (!holdsDrawing(page, start)) return false
  if (nearSketch(start, end, BUTTON_TAP_MAX_TRAVEL_ART_PX)) return true
  return page !== 'bloom' && nearSketch(end, SKETCH_TARGET[page], SKETCH.reach)
}
