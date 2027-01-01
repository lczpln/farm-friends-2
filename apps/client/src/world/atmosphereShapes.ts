import { LIGHT_DITHER_SHARE } from '../constants/lighting'
import { bandedShare } from './banding'
import { FilledBlocks, type BlockSize } from './filledBlocks'
import type { WorldBounds } from './worldBounds'

/**
 * The pure shapes of the air (beauty pass step 3): how dark the vignette is at a screen pixel, how thick a cloud's
 * shadow is at a pixel of its texture, and where a drifting cloud is after some seconds. Kept free of Phaser so tests
 * can read them.
 */

/** How far past the clear middle of a `width` x `height` view screen pixel (x, y) is: 0 in it, 1 in the corner. */
function pastClear(x: number, y: number, width: number, height: number, clearShare: number): number {
  const nx = (x + 0.5 - width / 2) / (width / 2)
  const ny = (y + 0.5 - height / 2) / (height / 2)
  const toCorner = Math.hypot(nx, ny) / Math.SQRT2
  return Math.max(0, (toCorner - clearShare) / (1 - clearShare))
}

/** The vignette's pull (0..1) at screen pixel (x, y) of a `width` x `height` view. */
export function vignetteAt(
  x: number,
  y: number,
  width: number,
  height: number,
  clearShare: number,
  bands: number,
): number {
  const past = pastClear(x, y, width, height, clearShare)
  return bandedShare(Math.min(1, past) ** 1.5, x, y, bands, LIGHT_DITHER_SHARE)
}

/** The parts of a `width` x `height` view the vignette reaches: its clear middle is most of the screen. */
export function vignetteParts(width: number, height: number, clearShare: number, block: BlockSize): WorldBounds[] {
  const view = { x: 0, y: 0, width, height }
  const filled = new FilledBlocks(view, block)
  for (let y = 0; y < height; y += block.height)
    for (let x = 0; x < width; x += block.width) {
      // The clear middle is an oval: it holds a block when it holds its four corners.
      const right = Math.min(width, x + block.width) - 1
      const bottom = Math.min(height, y + block.height) - 1
      const isReached = [x, right].some((cx) =>
        [y, bottom].some((cy) => pastClear(cx, cy, width, height, clearShare) > 0),
      )
      if (isReached) filled.fill(x, y, 1, 1)
    }
  return filled.within(view)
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

/** Puffs strung along a cloud, besides its heart: enough to break the outline into an irregular blob, not an oval. */
const CLOUD_SIDE_PUFFS = 6

/** A small seeded random in [0, 1) (mulberry32), so each cloud keeps its silhouette from one boot to the next. */
function seededRandom(seed: number): () => number {
  let state = Math.floor(seed * 0x7fffffff) | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * The puffs of a cloud `width` px long lying on the iso ground (each puff 2:1, half as tall as wide), laid out by a
 * seed in [0, 1): a heart puff and smaller ones strung along its length at uneven heights and sizes (critic step 3
 * round 1: irregular blobs, not ovals), all inside the `width` x `width / 2` texture.
 */
export function cloudPuffs(width: number, seed: number): CloudPuff[] {
  const half = width / 2
  const random = seededRandom(seed)
  const puff = (x: number, y: number, radiusX: number): CloudPuff => ({ x, y, radiusX, radiusY: radiusX / 2 })
  const puffs = [puff(0, 0, half * 0.4)]
  for (let n = 0; n < CLOUD_SIDE_PUFFS; n++) {
    const along = (n / (CLOUD_SIDE_PUFFS - 1)) * 2 - 1
    puffs.push(
      puff(half * along * (0.5 + random() * 0.08), half * (random() - 0.5) * 0.22, half * (0.22 + random() * 0.2)),
    )
  }
  return puffs
}

/** A coordinate drifting from `start` at `velocity` px/s, wrapped into [low, low + span) so a cloud comes round again. */
export function driftAt(start: number, velocity: number, seconds: number, low: number, span: number): number {
  const offset = (((start - low + velocity * seconds) % span) + span) % span
  return low + offset
}
