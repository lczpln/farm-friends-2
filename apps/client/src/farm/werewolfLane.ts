import { atDensity, isLineClear, vec2, worldToTile, type CollisionGrid, type Vec2 } from '@ff2/shared'

type View = Vec2 & { width: number; height: number }
export type Crossing<T extends Vec2> = { left: T; right: T; east: boolean }

const EDGE = atDensity(21)
const MIN_RUN = atDensity(91)
const MAX_RUN = atDensity(175)
const STEM = atDensity(22)
const HUD = atDensity(48)
const CLEARANCE = atDensity(14)

/** The departure canopy must fit inside the playable view. The destination may be offscreen. */
export function inView(view: View, point: Vec2) {
  return (
    point.x >= view.x + EDGE &&
    point.x <= view.x + view.width - EDGE &&
    point.y >= view.y + HUD &&
    point.y <= view.y + view.height - HUD
  )
}

/** The stems themselves are solid. Sweep the farmer's footprint between their inner edges.
 * Measure along the actual diagonal, including when checking nearby people. */
function openLane(grid: CollisionGrid, left: Vec2, right: Vec2, feet: readonly Vec2[]) {
  const dx = right.x - left.x
  const dy = right.y - left.y
  const distance = Math.hypot(dx, dy)
  if (distance < MIN_RUN || distance > MAX_RUN) return false
  for (const foot of feet) {
    const x = foot.x - left.x
    const y = foot.y - left.y
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (distance * distance)))
    if (Math.hypot(x - t * dx, y - t * dy) < CLEARANCE) return false
  }
  const at = (t: number) => worldToTile(left.x + t * dx, left.y + t * dy, vec2())
  return isLineClear(grid, at(STEM / distance), at(1 - STEM / distance))
}

/** Prefer a fully visible pass, then proximity. The nightly direction breaks ties only when both ends fit. */
export function chooseLane<T extends Vec2>(
  bushes: readonly T[],
  grid: CollisionGrid,
  view: View,
  feet: readonly Vec2[],
  preferEast: boolean,
  clear: (left: T, right: T) => boolean,
): Crossing<T> | undefined {
  const player = feet[0]
  if (!player || !inView(view, player)) return
  let best: Crossing<T> | undefined
  let bothVisible = false
  let nearest = Infinity
  for (const left of bushes) {
    const fromLeft = inView(view, left)
    for (const right of bushes) {
      if (left.x >= right.x) continue
      const fromRight = inView(view, right)
      if (!fromLeft && !fromRight) continue
      const both = fromLeft && fromRight
      if (bothVisible && !both) continue
      const distance = Math.hypot(player.x - (left.x + right.x) / 2, player.y - (left.y + right.y) / 2)
      if (bothVisible === both && distance >= nearest) continue
      if (!openLane(grid, left, right, feet) || !clear(left, right)) continue
      best = { left, right, east: both ? preferEast : fromLeft }
      bothVisible = both
      nearest = distance
    }
  }
  return best
}
