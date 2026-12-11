import { SUN_RAYS } from '../../constants/levelUp'

const FULL_TURN = Math.PI * 2
/** A 4x4 ordered dither: the threshold each pixel of a block adds before a light is cut to its level. */
const BAYER_4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const
const BAYER_CELLS = 16
const BAYER_SIDE = 4

export type RayShape = Pick<
  typeof SUN_RAYS,
  'radius' | 'inner' | 'glowRadius' | 'glowLight' | 'count' | 'halfWidth' | 'soft' | 'roundness' | 'tipLight'
>

/**
 * The light (0..1) of the sunflower at a point `distance` art px from its middle, `angle` radians round it, with the
 * petals turned by `turn`: rounded petals wider in the middle than at the tip, their edges fading over `soft` px, and
 * a soft glow round the middle.
 */
export function rayLight(distance: number, angle: number, turn: number, shape: RayShape = SUN_RAYS): number {
  if (distance >= shape.radius) return 0
  const glow = Math.max(0, 1 - distance / shape.glowRadius) * shape.glowLight
  const along = (distance - shape.inner) / (shape.radius - shape.inner)
  if (along <= 0) return glow
  const period = FULL_TURN / shape.count
  const offset = wrap(angle - turn, period) - period / 2
  const across = Math.abs(offset) * distance
  const width = shape.halfWidth * Math.pow(Math.sin(Math.PI * along), shape.roundness)
  const edge = clamp01((width - across) / shape.soft + 0.5)
  const fade = 1 - (1 - shape.tipLight) * along
  return Math.max(glow, edge * fade)
}

/** Which of the two tones the petal at `angle` is in (they alternate round the flower). */
export function rayTone(angle: number, turn: number, count: number = SUN_RAYS.count): 0 | 1 {
  const period = FULL_TURN / count
  return Math.floor(wrap(angle - turn, FULL_TURN) / period) % 2 === 0 ? 0 : 1
}

/** A light cut to one of `levels` steps (0 = none), dithered by the pixel's place so the steps blend. */
export function ditherLevel(light: number, x: number, y: number, levels: number = SUN_RAYS.levels): number {
  const threshold = (BAYER_4[(y % BAYER_SIDE) * BAYER_SIDE + (x % BAYER_SIDE)]! + 0.5) / BAYER_CELLS
  return Math.min(levels, Math.floor(light * levels + threshold))
}

function wrap(value: number, period: number): number {
  return ((value % period) + period) % period
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}
