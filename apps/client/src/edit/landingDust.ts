import { cellsOfPiece, vec2, type MapPiece, type Vec2 } from '@ff2/shared'
import { LANDING_DUST } from '../constants/edit'
import { EFFECT } from '../constants/effects'
import type { WorkEffects } from '../farm/WorkEffects'

/** Where the dust comes out from under what lands: along the front edges of its ground, one side to the other. */
export function landingPuffs(piece: MapPiece): Vec2[] {
  const cells = cellsOfPiece(piece)
  const isCovered = (u: number, v: number) => cells.some((cell) => cell.u === u && cell.v === v)
  const { alongCell, most } = LANDING_DUST
  const puffs = cells.flatMap(({ u, v }) => [
    ...(isCovered(u, v + 1) ? [] : [vec2(u + alongCell, v + 1)]),
    ...(isCovered(u + 1, v) ? [] : [vec2(u + 1, v + alongCell)]),
  ])
  const step = Math.ceil(puffs.length / most)
  return puffs.sort((a, b) => a.x - a.y - (b.x - b.y)).filter((_, i) => i % step === 0)
}

/** Small puffs of earth, never one stretched to the size of what lands (critic 2026-12-31). */
export function raiseLandingDust(effects: WorkEffects, piece: MapPiece): void {
  for (const { x, y } of landingPuffs(piece)) effects.playAtPoint(EFFECT.dust, x, y)
}
