import { crossingAt, crossingReach, type Biome, type TrailStretch, type SkyCrossing, type SkyOf } from '@ff2/shared'
export { blendSkies, crossingAt, skyAlong, type SkyOf } from '@ff2/shared'
import { TRAIL_SKY } from '../constants/trail'
import { cloudDimOf, stormShadeOf, type SkyShade } from '../world/weatherLook'

/** How the skies shade the light `u` tiles along the trail; undefined until the server has told them. */
export function shadeAlong(stretches: readonly TrailStretch[], skyOf: SkyOf, u: number): SkyShade | undefined {
  const crossing = crossingAt(stretches, u)
  const north = crossing && skyOf(crossing.north.biome)
  const south = crossing && skyOf(crossing.south.biome)
  if (!north || !south) return undefined
  return {
    cloud: aheadOfTheRain(cloudDimOf(north), cloudDimOf(south), crossing),
    storm: aheadOfTheRain(stormShadeOf(north), stormShadeOf(south), crossing) * TRAIL_SKY.stormLight,
  }
}

/** The darker side's shade reaches out over the lighter one (TRAIL_SKY.shade), whichever way one walks. */
function aheadOfTheRain(north: number, south: number, { past, room }: SkyCrossing): number {
  const darkward = south > north ? past : -past
  const ahead = Math.min(TRAIL_SKY.shade.ahead, room)
  const within = Math.min(TRAIL_SKY.shade.within, room)
  const fallen = clampShare((darkward + ahead) / (ahead + within))
  return Math.min(north, south) + Math.abs(south - north) * fallen
}

/**
 * How far off the nearest storm is from a point along the trail, 0 where one is overhead to 1 at TRAIL_SKY.thunderTiles
 * from there; undefined: too far to hear, or none.
 */
export function stormAwayAt(
  stretches: readonly TrailStretch[],
  isStormy: (biome: Biome) => boolean,
  u: number,
): number | undefined {
  let nearest = Number.POSITIVE_INFINITY
  for (const [index, stretch] of stretches.entries()) {
    if (!isStormy(stretch.biome)) continue
    const [north, south] = [stretches[index - 1], stretches[index + 1]]
    const from = north ? stretch.from + crossingReach(stretch, north) : Number.NEGATIVE_INFINITY
    const to = south ? stretch.to - crossingReach(stretch, south) : Number.POSITIVE_INFINITY
    nearest = Math.min(nearest, Math.max(0, from - u, u - to))
  }
  return nearest < TRAIL_SKY.thunderTiles ? nearest / TRAIL_SKY.thunderTiles : undefined
}

const clampShare = (share: number): number => Math.min(1, Math.max(0, share))
