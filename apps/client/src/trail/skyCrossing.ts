import type { Biome, SkyReading, TrailStretch } from '@ff2/shared'
import { TRAIL_SKY } from '../constants/trail'
import { cloudDimOf, stormShadeOf, type SkyShade } from '../world/weatherLook'

/** The sky over a biome's stretch, undefined until the server has told it. */
export type SkyOf = (biome: Biome) => SkyReading | undefined

/** A point between two stretches: its sky is `share` (0..1) of the way from the north one's to the south one's. */
export interface SkyCrossing {
  north: TrailStretch
  south: TrailStretch
  share: number
  /** How far south of their border it is (tiles; negative: north of it). */
  past: number
  /** How far from the border the two skies may meet at most: the middle of the shorter stretch. */
  room: number
}

/** Skies never meet past the middle of the shorter stretch, so even the smallest one has its own sky somewhere. */
const roomBetween = (one: TrailStretch, other: TrailStretch): number =>
  Math.min(one.to - one.from, other.to - other.from) / 2

/** How far a stretch's sky reaches into its neighbour and gives way to it. */
const reachOf = (room: number): number => Math.min(TRAIL_SKY.crossingTiles / 2, room)

/** Where a point `u` tiles along the trail stands between its stretch and the nearest other one; undefined on a map with none. */
export function crossingAt(stretches: readonly TrailStretch[], u: number): SkyCrossing | undefined {
  const inside = stretches.findIndex(({ to }) => u < to)
  const index = inside < 0 ? stretches.length - 1 : inside
  const here = stretches[index]
  if (!here) return undefined
  const northern = u - here.from < here.to - u
  const other = stretches[northern ? index - 1 : index + 1]
  if (!other) return { north: here, south: here, share: 0, past: 0, room: roomBetween(here, here) }
  const past = u - (northern ? here.from : here.to)
  const room = roomBetween(here, other)
  const share = clampShare(0.5 + past / (2 * reachOf(room)))
  return { north: northern ? other : here, south: northern ? here : other, share, past, room }
}

/** The sky `u` tiles along the trail: a stretch's own (the very object told), or a new one between two of them. */
export function skyAlong(stretches: readonly TrailStretch[], skyOf: SkyOf, u: number): SkyReading | undefined {
  const crossing = crossingAt(stretches, u)
  if (!crossing) return undefined
  const north = skyOf(crossing.north.biome)
  const south = skyOf(crossing.south.biome)
  if (!north || !south) return north ?? south
  return blendSkies(north, south, crossing.share)
}

/** A sky `share` of the way from one to another. Clouds, wind, fog and frost go evenly; rain and storms wait for the clouds. */
export function blendSkies(from: SkyReading, to: SkyReading, share: number): SkyReading {
  if (share <= 0) return from
  if (share >= 1) return to
  const evenly = (one: number, other: number) => one + (other - one) * share
  return {
    rainMm: afterTheClouds(from.rainMm, to.rainMm, share),
    storm: afterTheClouds(from.storm, to.storm, share),
    cloud: evenly(from.cloud, to.cloud),
    temperature: evenly(from.temperature, to.temperature),
    humidity: evenly(from.humidity, to.humidity),
    windU: evenly(from.windU, to.windU),
    windV: evenly(from.windV, to.windV),
    fog: evenly(from.fog, to.fog),
    dew: evenly(from.dew, to.dew),
    frost: evenly(from.frost, to.frost),
  }
}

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

/** The drier side's rain holds for TRAIL_SKY.rainAfter of the way toward the wetter one, whichever way one walks. */
function afterTheClouds(from: number, to: number, share: number): number {
  const wetward = to > from ? share : 1 - share
  const risen = clampShare((wetward - TRAIL_SKY.rainAfter) / (1 - TRAIL_SKY.rainAfter))
  return Math.min(from, to) + Math.abs(to - from) * risen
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
    const from = north ? stretch.from + reachOf(roomBetween(stretch, north)) : Number.NEGATIVE_INFINITY
    const to = south ? stretch.to - reachOf(roomBetween(stretch, south)) : Number.POSITIVE_INFINITY
    nearest = Math.min(nearest, Math.max(0, from - u, u - to))
  }
  return nearest < TRAIL_SKY.thunderTiles ? nearest / TRAIL_SKY.thunderTiles : undefined
}

const clampShare = (share: number): number => Math.min(1, Math.max(0, share))
