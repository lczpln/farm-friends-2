import type { Biome, WorldPoint } from '@ff2/shared'

/**
 * PROVISIONAL until the world map is drawn (design 6a, weather grid): each biome is a rectangular region of the
 * simulated world, in world km, and a new farm gets a random point inside its biome's region. The village is the
 * hub in the middle, the same distance from every region. Farms keep their point forever, so changing these
 * regions later only affects new farms.
 */
export interface WorldRegion {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

const REGION_SIZE_KM = 40
const VILLAGE_GAP_KM = 5

export const BIOME_REGIONS: Readonly<Record<Biome, WorldRegion>> = {
  rio: square(-1, -1),
  mata: square(1, -1),
  serra: square(-1, 1),
  campo: square(1, 1),
}

/** A random point inside the biome's region. `random01` returns numbers in [0, 1), such as Math.random. */
export function placeFarm(biome: Biome, random01: () => number): WorldPoint {
  const region = BIOME_REGIONS[biome]
  return {
    x: region.minX + random01() * (region.maxX - region.minX),
    y: region.minY + random01() * (region.maxY - region.minY),
  }
}

/** A region on one side of the village (signX, signY are -1 or 1), with a gap around the village. */
function square(signX: -1 | 1, signY: -1 | 1): WorldRegion {
  const near = VILLAGE_GAP_KM
  const far = VILLAGE_GAP_KM + REGION_SIZE_KM
  return {
    minX: signX > 0 ? near : -far,
    maxX: signX > 0 ? far : -near,
    minY: signY > 0 ? near : -far,
    maxY: signY > 0 ? far : -near,
  }
}
