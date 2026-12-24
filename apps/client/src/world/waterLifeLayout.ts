/**
 * Where the stream's life plays (beauty pass step 2, critic 2026-12-10): the bank facing the sun, where fireflies
 * gather, and where a fish may ring the surface. Pure, so the layout is tested without Phaser.
 */

/** The ground as waterLife reads it: a cell's terrain when its four corners agree. */
export interface WaterGround {
  width: number
  height: number
  terrainOf(u: number, v: number): string | undefined
}

/** A place in tiles. */
interface Spot {
  u: number
  v: number
}

export interface WaterLifeLayout {
  /** Points on the bank facing the sun, each near its cell's middle. */
  bank: Spot[]
  /** Water cells deep in the stream (all eight neighbours water): the backwater, where fish ring the surface. */
  deep: Spot[]
}

export const SUNLIT_BANK = {
  /** Share of the bank's cells with a point. */
  chance: 0.7,
  /** How far a point moves from its cell's middle (tiles), so they never line up on the grid. */
  jitterTiles: 0.25,
} as const

const NEIGHBOURS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
] as const

/** A steady number in [0, 1) for a cell and a salt: the same stream is always laid the same way. */
export function cellNoise(u: number, v: number, salt: number): number {
  let hash = Math.imul(u + 0x7f4a, 0x9e3779b1) ^ Math.imul(v + 0x3c6e, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35)
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d)
  hash ^= hash >>> 13
  return (hash >>> 0) / 0x1_0000_0000
}

/** The sunlit bank and the deep cells of every cell of `water` terrain. */
export function layoutWaterLife(ground: WaterGround, water: string): WaterLifeLayout {
  const isWater = (u: number, v: number) => ground.terrainOf(u, v) === water
  const bank: Spot[] = []
  const deep: Spot[] = []
  for (let v = 0; v < ground.height; v++) {
    for (let u = 0; u < ground.width; u++) {
      if (!isWater(u, v)) continue
      if (NEIGHBOURS.every(([du, dv]) => isWater(u + du, v + dv))) deep.push({ u, v })
      // The sun is up-left: the bank facing it (the cell up-left or up-right on screen is not water) catches the light.
      const sunlit = !isWater(u - 1, v) || !isWater(u, v - 1)
      if (!sunlit || cellNoise(u, v, 0) >= SUNLIT_BANK.chance) continue
      const jitter = (salt: number) => (cellNoise(u, v, salt) * 2 - 1) * SUNLIT_BANK.jitterTiles
      bank.push({ u: u + 0.5 + jitter(1), v: v + 0.5 + jitter(2) })
    }
  }
  return { bank, deep }
}
