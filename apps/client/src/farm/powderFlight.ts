import { vec2, type Vec2 } from '@ff2/shared'
import { LUCK_POWDER } from '../constants/luck'

/** One grain of the good luck powder on its way from the hands to the plant (world px and ms from the throw). */
export interface PowderGrain {
  leavesMs: number
  /** How far to one side of the straight way it swings, at its middle. */
  aside: number
  /** Where it comes to rest, from the middle of the plant. */
  rests: Vec2
  goneMs: number
}

/** Two steps that never fall into rows together: the grains lie evenly, with no die rolled at every throw. */
const ACROSS_STEP = 0.7549
const DOWN_STEP = 0.5698

/** From -1 to 1, another for every grain. */
const scattered = (i: number, step: number): number => 2 * ((i * step) % 1) - 1

/** The grains of one throw, in the order they leave the hands: they open into a fan and rest all over the plant. */
export function powderGrains(): PowderGrain[] {
  const { count, leavesOverMs, flightMs, lies, fan, over } = LUCK_POWDER
  return Array.from({ length: count }, (_, i) => {
    const side = scattered(i, ACROSS_STEP)
    const leavesMs = (i / (count - 1)) * leavesOverMs
    const [shortest, longest] = lies
    return {
      leavesMs,
      aside: side * fan,
      rests: vec2(side * over.x, scattered(i, DOWN_STEP) * over.y),
      goneMs: leavesMs + flightMs + shortest + ((i * DOWN_STEP) % 1) * (longest - shortest),
    }
  })
}

/** Where a grain is `ms` after the throw, from the hands at `from` to the plant's middle at `to`; undefined out of the air. */
export function grainAt(grain: PowderGrain, from: Vec2, to: Vec2, ms: number): Vec2 | undefined {
  if (ms < grain.leavesMs || ms >= grain.goneMs) return undefined
  const { flightMs, lift } = LUCK_POWDER
  const t = Math.min(1, (ms - grain.leavesMs) / flightMs)
  const swing = Math.sin(Math.PI * t) * grain.aside
  const way = vec2(to.x + grain.rests.x - from.x, to.y + grain.rests.y - from.y)
  const length = Math.hypot(way.x, way.y) || 1
  return vec2(
    Math.round(from.x + way.x * t - (way.y / length) * swing),
    Math.round(from.y + way.y * t + (way.x / length) * swing - lift * 4 * t * (1 - t)),
  )
}
