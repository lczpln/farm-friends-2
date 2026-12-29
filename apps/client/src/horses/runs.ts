import { findPath, HORSE_HALF_SIZE_TILES, type CollisionGrid, type Vec2 } from '@ff2/shared'
import { RUN_OFF, RUN_UP } from '../constants/horses'

/** A way over the ground (tiles): where it starts and the points after that. */
export interface HorseRun {
  start: Vec2
  way: Vec2[]
}

const distance = (a: Vec2, b: Vec2): number => Math.hypot(b.x - a.x, b.y - a.y)

export function lengthOf({ start, way }: HorseRun): number {
  return way.reduce((sum, point, index) => sum + distance(way[index - 1] ?? start, point), 0)
}

/** The way from one place to another a horse fits through; undefined when there is none. */
export function horseRun(grid: CollisionGrid, start: Vec2, to: Vec2): HorseRun | undefined {
  const way = findPath(grid, start, to, HORSE_HALF_SIZE_TILES)
  const last = way.at(-1)
  return last && distance(last, to) < HORSE_HALF_SIZE_TILES ? { start, way } : undefined
}

/**
 * The end of a way, as much of it as is worth seeing: from where it comes into view, and never so long that whoever
 * called waits for it.
 */
export function seenStretch({ start, way }: HorseRun, isInView: (at: Vec2) => boolean): HorseRun {
  let run = 0
  for (let index = way.length - 1; index >= 0; index--) {
    const end = way[index]!
    const before = way[index - 1] ?? start
    const leg = distance(before, end)
    for (let back = RUN_UP.lookEvery; back < leg; back += RUN_UP.lookEvery) {
      const share = back / leg
      const at = { x: end.x + (before.x - end.x) * share, y: end.y + (before.y - end.y) * share }
      if (run + back >= RUN_UP.maxTiles || !isInView(at)) return { start: at, way: way.slice(index) }
    }
    run += leg
  }
  return { start, way }
}

/** The start of a way: as far as one sees a horse go before it is gone. */
export function firstStretch({ start, way }: HorseRun): HorseRun {
  const kept: Vec2[] = []
  let left: number = RUN_OFF.tiles
  let from = start
  for (const point of way) {
    const leg = distance(from, point)
    if (leg >= left) {
      const share = left / leg
      kept.push({ x: from.x + (point.x - from.x) * share, y: from.y + (point.y - from.y) * share })
      break
    }
    kept.push(point)
    left -= leg
    from = point
  }
  return { start, way: kept }
}
