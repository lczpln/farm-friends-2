import { LIGHT_DITHER_SHARE } from '../constants/lighting'
import { bandedShare } from './banding'

/**
 * The pure shapes of the air (beauty pass step 3): how dark the vignette is at a screen pixel, how thick a cloud's
 * shadow is at a pixel of its texture, and where a drifting cloud is after some seconds. Kept free of Phaser so tests
 * can read them.
 */

/** The vignette's pull (0..1) at screen pixel (x, y) of a `width` x `height` view. */
export function vignetteAt(
  x: number,
  y: number,
  width: number,
  height: number,
  clearShare: number,
  bands: number,
): number {
  const nx = (x + 0.5 - width / 2) / (width / 2)
  const ny = (y + 0.5 - height / 2) / (height / 2)
  const toCorner = Math.hypot(nx, ny) / Math.SQRT2
  const past = Math.max(0, (toCorner - clearShare) / (1 - clearShare))
  return bandedShare(Math.min(1, past) ** 1.5, x, y, bands, LIGHT_DITHER_SHARE)
}

/** One puff of a cloud's shadow: an ellipse on the ground, from the texture's middle (px). */
export interface CloudPuff {
  x: number
  y: number
  radiusX: number
  radiusY: number
}

/** The shadow's thickness (0..1) at pixel (x, y) from the cloud's middle: the thickest of its puffs there. */
export function cloudAt(x: number, y: number, puffs: readonly CloudPuff[], bands: number): number {
  let thickest = 0
  for (const puff of puffs) {
    const distance = Math.hypot((x - puff.x) / puff.radiusX, (y - puff.y) / puff.radiusY)
    if (distance < 1) thickest = Math.max(thickest, Math.sqrt(1 - distance))
  }
  return bandedShare(thickest, x, y, bands, LIGHT_DITHER_SHARE)
}

/**
 * The puffs of a cloud `width` px across lying on the iso ground (half as tall), laid out by a seed in [0, 1): a big
 * middle puff and three smaller ones round it, so no two clouds share a silhouette.
 */
export function cloudPuffs(width: number, seed: number): CloudPuff[] {
  const half = width / 2
  const at = (turn: number, reach: number, size: number): CloudPuff => {
    const angle = (seed + turn) * Math.PI * 2
    return {
      x: Math.cos(angle) * half * reach,
      y: (Math.sin(angle) * half * reach) / 2,
      radiusX: half * size,
      radiusY: (half * size) / 2,
    }
  }
  return [
    { x: 0, y: 0, radiusX: half * 0.6, radiusY: half * 0.3 },
    at(0, 0.4, 0.45),
    at(0.37, 0.45, 0.4),
    at(0.71, 0.35, 0.5),
  ]
}

/** A coordinate drifting from `start` at `velocity` px/s, wrapped into [low, low + span) so a cloud comes round again. */
export function driftAt(start: number, velocity: number, seconds: number, low: number, span: number): number {
  const offset = (((start - low + velocity * seconds) % span) + span) % span
  return low + offset
}
