import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'

/**
 * Whether a foot at (dx, dy) world px from a tuft's foot is close enough to bend it: inside an ellipse lying on the iso
 * ground, `reachTiles` of a tile across and half that up and down (a 2:1 tile).
 */
export function footReaches(dx: number, dy: number, reachTiles: number): boolean {
  const rx = (TILE_WIDTH / 2) * reachTiles * 2
  const ry = (TILE_HEIGHT / 2) * reachTiles * 2
  return (dx / rx) ** 2 + (dy / ry) ** 2 <= 1
}

/** A tuft leans away from the foot: right when the foot is on its left (or right on it), left otherwise. */
export function leansRight(tuftX: number, footX: number): boolean {
  return tuftX >= footX
}
