import { atDensity, isLineClear, tileToWorld, vec2, worldToTile, type CollisionGrid, type Vec2 } from '@ff2/shared'

export type View = Vec2 & { width: number; height: number }
export interface Thicket extends Vec2 {
  scenery?: boolean
}

export type Crossing<T extends Thicket> = { left: T; right: T }

const EDGE = atDensity(21)
const MIN_RUN = atDensity(91)
const MAX_RUN = atDensity(175)
const MAX_SLOPE = 0.16
const STEM = atDensity(22)
const HUD = atDensity(48)

/** Camera coordinates are world pixels. Keep both canopies and the airborne leaves in the playable part. */
function inView(view: View, point: Vec2) {
  return (
    point.x >= view.x + EDGE &&
    point.x <= view.x + view.width - EDGE &&
    point.y >= view.y + HUD &&
    point.y <= view.y + view.height - HUD
  )
}

/** Horizontal gallop. Only a real bush's own solid stem lies under its leaves.
 * The lane between the inner edges must clear the same swept footprint as the farmer. */
export function openLane(grid: CollisionGrid, left: Thicket, right: Thicket) {
  const dx = right.x - left.x
  const dy = right.y - left.y
  if (dx < MIN_RUN || dx > MAX_RUN || Math.abs(dy) > dx * MAX_SLOPE) return false
  const at = (offset: number) => worldToTile(left.x + offset, left.y + (offset * dy) / dx, vec2())
  return isLineClear(grid, at(left.scenery ? 0 : STEM), at(right.scenery ? dx : dx - STEM))
}

/** Only visual undergrowth. Never add it to map pieces, the collision grid or an interaction layer. */
export function porchThickets(spawn: Vec2): Thicket[] {
  const porch = tileToWorld(spawn.x, spawn.y, vec2())
  return [-1, 1].map((side) => ({ x: porch.x + side * atDensity(57), y: porch.y + atDensity(23), scenery: true }))
}

/** Keep both the leafy crowns and their shadows offscreen when changing the scenery. */
export function thicketsOffCamera(points: readonly Vec2[], view: View): boolean {
  const pad = atDensity(34)
  return points.every(
    ({ x, y }) =>
      x < view.x - pad || x > view.x + view.width + pad || y < view.y - pad || y > view.y + view.height + pad,
  )
}

/** Prefer two existing plants, then one, then scenery. Break ties by distance to the player. */
export function chooseLane<T extends Thicket>(
  bushes: readonly T[],
  grid: CollisionGrid,
  view: View,
  feet: readonly Vec2[],
  clear: (left: T, right: T) => boolean,
): Crossing<T> | undefined {
  const player = feet[0]
  if (!player || !inView(view, player)) return
  const visible = bushes.filter((bush) => inView(view, bush))
  let best: Crossing<T> | undefined
  let score = Infinity
  for (const left of visible)
    for (const right of visible) {
      if (!openLane(grid, left, right)) continue
      const inset = atDensity(12)
      const slope = (right.y - left.y) / (right.x - left.x)
      if (
        feet.some(
          ({ x, y }) =>
            x >= left.x - inset && x <= right.x + inset && Math.abs(y - left.y - (x - left.x) * slope) < inset,
        )
      )
        continue
      const distance = Math.hypot(player.x - (left.x + right.x) / 2, player.y - (left.y + right.y) / 2)
      const cost = distance + (Number(!!left.scenery) + Number(!!right.scenery)) * view.height
      if (cost < score && clear(left, right)) {
        score = cost
        best = { left, right }
      }
    }
  return best
}
