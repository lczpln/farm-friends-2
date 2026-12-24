import { seededRandom } from '@ff2/shared'

/** Side of the noise tile (px); a power of two, so the GPU repeats it. */
export const NOISE_SIDE = 256
const NOISE_SEED = 11
/** Soft shapes this many to the tile's side, with a finer layer over them. */
const BLOBS_ACROSS = 16
const BLOB_LAYERS = 2

let tile: Uint8Array | undefined

/**
 * One repeating tile the shader reads all its shapes from (a phone reads one cheaper than it works noise out):
 * RG two layers of soft blobs, BA two dice rolls for each px. Made once and kept: it never changes.
 */
export function waterNoise(): Uint8Array {
  if (tile) return tile
  const px = NOISE_SIDE * NOISE_SIDE
  const roll = seededRandom(NOISE_SEED)
  const layers = [softLayer(roll), softLayer(roll)] as const
  tile = new Uint8Array(px * 4)
  for (let i = 0; i < px; i++) {
    tile[i * 4] = layers[0][i]! * 255
    tile[i * 4 + 1] = layers[1][i]! * 255
    tile[i * 4 + 2] = roll() * 255
    tile[i * 4 + 3] = roll() * 255
  }
  return tile
}

/** Soft blobs spread evenly over 0..1: a threshold then covers just the share of the water it names. */
function softLayer(roll: () => number): Float32Array {
  const out = new Float32Array(NOISE_SIDE * NOISE_SIDE)
  for (let layer = 0; layer < BLOB_LAYERS; layer++) addBlobs(out, BLOBS_ACROSS << layer, 1 / (1 << layer), roll)
  const order = Uint32Array.from(out.keys()).sort((a, b) => out[a]! - out[b]!)
  order.forEach((at, rank) => (out[at] = rank / order.length))
  return out
}

const smooth = (t: number): number => t * t * (3 - 2 * t)

/** Adds random values on a grid of `cells` to the side, eased between its corners. */
function addBlobs(out: Float32Array, cells: number, weight: number, roll: () => number): void {
  const grid = Float32Array.from({ length: cells * cells }, roll)
  const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)]!
  for (let y = 0; y < NOISE_SIDE; y++) {
    const gridY = (y / NOISE_SIDE) * cells
    const j = Math.floor(gridY)
    const down = smooth(gridY - j)
    for (let x = 0; x < NOISE_SIDE; x++) {
      const gridX = (x / NOISE_SIDE) * cells
      const i = Math.floor(gridX)
      const across = smooth(gridX - i)
      const above = at(i, j) * (1 - across) + at(i + 1, j) * across
      const below = at(i, j + 1) * (1 - across) + at(i + 1, j + 1) * across
      out[y * NOISE_SIDE + x]! += (above * (1 - down) + below * down) * weight
    }
  }
}
