import type { Vec2 } from '@ff2/shared'
import { RIDE_UP } from '../constants/horses'

/**
 * Where a rider on their way along `path` (from `from`, in tiles) gets off to do something at `target`: as near as a
 * horse may be left without standing over it. Undefined: where they are, for want of a better place.
 */
export function stopOnTheWay(
  from: Vec2,
  path: readonly Vec2[],
  target: Vec2,
  mayWait: (at: Vec2) => boolean,
): Vec2 | undefined {
  const { clearTiles, nearTiles, lookEvery } = RIDE_UP
  const distance = (at: Vec2) => Math.hypot(at.x - target.x, at.y - target.y)
  if (distance(from) <= nearTiles) return undefined
  const way = [from, ...path]
  for (let leg = way.length - 1; leg > 0; leg--) {
    const start = way[leg - 1]!
    const end = way[leg]!
    const looks = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.y - start.y) / lookEvery))
    for (let look = looks; look > 0; look--) {
      const share = look / looks
      const at = { x: start.x + (end.x - start.x) * share, y: start.y + (end.y - start.y) * share }
      if (distance(at) >= clearTiles && mayWait(at)) return at
    }
  }
  return undefined
}
