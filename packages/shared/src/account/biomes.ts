/**
 * Biomes a new farm can get. Drawn at random once when the farm is created, kept forever, and free to repeat
 * between players (family included). The server draws it; a client never picks its own biome.
 */
export const BIOMES = ['rio', 'mata', 'serra', 'campo'] as const
export type Biome = (typeof BIOMES)[number]

export function isBiome(value: unknown): value is Biome {
  return typeof value === 'string' && (BIOMES as readonly string[]).includes(value)
}

/** Every biome is equally likely. `random01` is a number in [0, 1), such as Math.random(). */
export function rollBiome(random01: number): Biome {
  const clamped = Math.min(Math.max(random01, 0), 1 - Number.EPSILON)
  const index = Math.floor(clamped * BIOMES.length)
  return BIOMES[index] ?? BIOMES[0]
}
