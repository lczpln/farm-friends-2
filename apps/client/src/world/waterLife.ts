/**
 * Where the stream's life plays (beauty pass step 2, critic 2026-12-10): which water cells carry a looping glint and
 * where a fish may ring the surface. Pure, so the layout is tested without Phaser.
 */

/** The ground as waterLife reads it: a cell's terrain when its four corners agree. */
export interface WaterGround {
  width: number
  height: number
  terrainOf(u: number, v: number): string | undefined
}

/** A glint's place in tiles (the cell's middle, nudged) and its loop's phase in [0, 1). */
export interface WaterGlint {
  u: number
  v: number
  phase: number
}

export interface WaterLifeLayout {
  glints: WaterGlint[]
  /** Water cells deep in the stream (all eight neighbours water): the backwater, where fish ring the surface. */
  deep: { u: number; v: number }[]
}

/** Glint chances per water cell: the open stream, the bank on the light side, and the deep backwater (two each). */
export const WATER_GLINT = {
  openChance: 0.4,
  lightBankChance: 0.8,
  deepCount: 2,
  /** How far a glint moves from its cell's middle (tiles), so the glints never line up on the grid. */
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

/** A steady number in [0, 1) for a cell and a salt: the same stream always sparkles the same way. */
export function cellNoise(u: number, v: number, salt: number): number {
  let hash = Math.imul(u + 0x7f4a, 0x9e3779b1) ^ Math.imul(v + 0x3c6e, 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35)
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d)
  hash ^= hash >>> 13
  return (hash >>> 0) / 0x1_0000_0000
}

/** The glints and deep cells of every cell of `water` terrain. */
export function layoutWaterLife(ground: WaterGround, water: string): WaterLifeLayout {
  const isWater = (u: number, v: number) => ground.terrainOf(u, v) === water
  const glints: WaterGlint[] = []
  const deep: { u: number; v: number }[] = []
  for (let v = 0; v < ground.height; v++) {
    for (let u = 0; u < ground.width; u++) {
      if (!isWater(u, v)) continue
      const isDeep = NEIGHBOURS.every(([du, dv]) => isWater(u + du, v + dv))
      // The sun is up-left: the bank facing it (the cell up-left or up-right on screen is not water) catches the light.
      const lightBank = !isWater(u - 1, v) || !isWater(u, v - 1)
      if (isDeep) deep.push({ u, v })
      const count = isDeep
        ? WATER_GLINT.deepCount
        : cellNoise(u, v, 0) < (lightBank ? WATER_GLINT.lightBankChance : WATER_GLINT.openChance)
          ? 1
          : 0
      for (let k = 0; k < count; k++) {
        const jitter = (salt: number) => (cellNoise(u, v, salt) * 2 - 1) * WATER_GLINT.jitterTiles
        glints.push({
          u: u + 0.5 + jitter(3 * k + 1),
          v: v + 0.5 + jitter(3 * k + 2),
          phase: cellNoise(u, v, 3 * k + 3),
        })
      }
    }
  }
  return { glints, deep }
}
