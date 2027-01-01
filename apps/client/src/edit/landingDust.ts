import { PLACE_STEP_TILES, vec2, type MapPiece, type Vec2 } from '@ff2/shared'
import { LANDING_DUST } from '../constants/edit'
import { EFFECT } from '../constants/effects'
import type { WorkEffects } from '../farm/WorkEffects'
import { GROUND_CELLS_PER_SQUARE, groundCellsOf } from './moveCells'

/** Where the dust comes out from under what lands: along the front edges of its ground, one side to the other. */
export function landingPuffs(piece: MapPiece): Vec2[] {
  const cells = groundCellsOf(piece)
  const covered = new Set(cells.map(({ column, row }) => `${column},${row}`))
  const edges = cells.flatMap(({ column, row }) => [
    ...(covered.has(`${column},${row + 1}`) ? [] : [vec2(column + 0.5, row + 1)]),
    ...(covered.has(`${column + 1},${row}`) ? [] : [vec2(column + 1, row + 0.5)]),
  ])
  const apart = Math.max(GROUND_CELLS_PER_SQUARE, Math.ceil(edges.length / LANDING_DUST.most))
  return edges
    .sort((a, b) => a.x - a.y - (b.x - b.y))
    .filter((_, i) => i % apart === Math.floor(Math.min(apart, edges.length) / 2))
    .map(({ x, y }) => vec2(x * PLACE_STEP_TILES, y * PLACE_STEP_TILES))
}

/** Small puffs of earth, never one stretched to the size of what lands (critic 2026-12-31). */
export function raiseLandingDust(effects: WorkEffects, piece: MapPiece): void {
  for (const { x, y } of landingPuffs(piece)) effects.playAtPoint(EFFECT.dust, x, y)
}
