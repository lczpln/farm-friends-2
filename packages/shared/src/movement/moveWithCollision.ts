import type { CollisionGrid } from '../collision/CollisionGrid'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import type { Vec2 } from '../iso/vector'

/**
 * Moves a footprint by (du, dv) on the ground, one axis at a time so it slides along walls.
 * Mutates and returns `position`. Steps larger than the footprint are split so nothing is tunnelled through.
 */
export function moveWithCollision(
  grid: CollisionGrid,
  position: Vec2,
  du: number,
  dv: number,
  halfSize: number = FOOTPRINT_HALF_SIZE_TILES,
): Vec2 {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(du), Math.abs(dv)) / halfSize))
  const stepU = du / steps
  const stepV = dv / steps
  for (let i = 0; i < steps; i++) {
    if (stepU !== 0 && !grid.isSquareBlocked(position.x + stepU, position.y, halfSize)) {
      position.x += stepU
    }
    if (stepV !== 0 && !grid.isSquareBlocked(position.x, position.y + stepV, halfSize)) {
      position.y += stepV
    }
  }
  return position
}
