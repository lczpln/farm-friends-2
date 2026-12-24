import type { Biome } from '../account/biomes'
import { isPointInPolygon } from '../collision/polygon'
import type { GameMap } from '../maps/GameMap'
import type { WorldPoint } from '../player/PlayerDoc'
import type { SkyReading } from '../weather/weatherAt'
import { BLOCKS_RECT, LAYOUT_ORIGIN_DX, WORLD_CELL_KM } from '../world/worldConstants'
import { blockCentroid } from '../world/farmPlacement'
import { TRAIL_MAP } from './trailConstants'

/** What the trail's room tells its walker beyond walking (#337). */
export const TRAIL_MSG = {
  /** The sky over each biome stretch, on joining and every new game hour (`TrailSkiesMessage`). */
  skies: 'trail-skies',
  /**
   * A farm made while the trail is open: its gate is raised on a reserved lot (`TrailGateMessage`). Told again on every
   * seat and return, for whoever joined between the seat reply and the raising.
   */
  gate: 'trail-gate',
} as const

/** The sky over each biome stretch the trail has, read at the corridor's point for it (`trailSkyPoint`). */
export interface TrailSkiesMessage {
  hour: number
  skies: Partial<Record<Biome, SkyReading>>
}

/**
 * Where the corridor runs through a biome on the world map (#337, "Weather along the trail"): the east edge of the
 * farm blocks, at the middle latitude of that biome's block. A world cell's centre in km is (dx + origin) cells.
 */
export function trailSkyPoint(biome: Biome): WorldPoint {
  return { x: (BLOCKS_RECT.maxDx + LAYOUT_ORIGIN_DX) * WORLD_CELL_KM, y: blockCentroid(biome).y }
}

/** The biome stretch of the trail a ground point stands in (its `bioma` zones), none off them. */
export function trailBiomeAt(map: GameMap, point: { x: number; y: number }): Biome | undefined {
  const zone = map.zones.find(
    (candidate) => candidate.kind === TRAIL_MAP.biomeZoneKind && isPointInPolygon(point.x, point.y, candidate.area),
  )
  return zone?.name as Biome | undefined
}

/** A biome's stretch of the built trail: from `from` up to `to` along it (u, in tiles), over its whole width. */
export interface TrailStretch {
  biome: Biome
  from: number
  to: number
}

/** The biome stretches of a trail map (its `bioma` zones), north first. */
export function trailStretchesOf(map: Pick<GameMap, 'zones'>): TrailStretch[] {
  return map.zones
    .filter(({ kind }) => kind === TRAIL_MAP.biomeZoneKind)
    .map(({ name, area }) => {
      const along = area.map(({ x }) => x)
      return { biome: name as Biome, from: Math.min(...along), to: Math.max(...along) }
    })
    .sort((one, other) => one.from - other.from)
}
