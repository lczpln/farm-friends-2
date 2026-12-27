import { MAP_LAYER } from '../maps/mapSchema'
import type { TiledLayer, TiledMap, TiledObject } from '../maps/tiled'
import { bandOfFloor, MINE_FLOORS } from './constants'

/**
 * The floors of A Lavra are drawn as one Tiled map per band (#180): floors 1-5 share `mina-1`, 6-10 `mina-2`
 * and so on to 26-30, `mina-6` (file names in maps/ without .tmj). The game's map id stays `mina` (the doc says the player is in the
 * mine); the floor picks the file, as a farm's biome picks its farm map.
 */
export const MINE_MAP_FILES = ['mina-1', 'mina-2', 'mina-3', 'mina-4', 'mina-5', 'mina-6'] as const
export type MineMapFile = (typeof MINE_MAP_FILES)[number]

/** The map file a floor (1 to 30) is played on. */
export function mineMapFileOfFloor(floor: number): MineMapFile {
  if (!Number.isInteger(floor) || floor < 1 || floor > MINE_FLOORS) throw new Error(`no mine floor ${floor}`)
  return MINE_MAP_FILES[bandOfFloor(floor)]!
}

/**
 * A band's Tiled map as every floor but MINE_ENTRANCE_FLOOR plays it. The file has the stone ledge to the forest in its
 * last row, and only the entrance floor keeps it (Lucas 2026-12-27: from below one goes back up by the cart). Here that
 * row is gone and the bank closes along the whole front edge, blocked where the ledge began like the rest of the edge.
 */
export function withoutWayOut(band: TiledMap): TiledMap {
  const height = band.height - 1
  const doors = band.layers.flatMap((layer) =>
    layer.type === 'objectgroup' && layer.name === MAP_LAYER.doors ? layer.objects : [],
  )
  const closed = doors.map((door) => edgeBlockerBefore(door, band.tileheight))
  return { ...band, height, layers: band.layers.map((layer) => withoutLedge(layer, height, closed)) }
}

function withoutLedge(layer: TiledLayer, height: number, closed: TiledObject[]): TiledLayer {
  if (layer.type === 'tilelayer') return { ...layer, height, data: layer.data.slice(0, layer.width * height) }
  if (layer.type !== 'objectgroup') return layer
  if (layer.name === MAP_LAYER.doors) return { ...layer, objects: [] }
  if (layer.name === MAP_LAYER.collision) return { ...layer, objects: [...layer.objects, ...closed] }
  return layer
}

/** Blocks the row of the front edge a door on the ledge opened (an object's axes are both in tile heights). */
function edgeBlockerBefore({ id, x, y, width, height }: TiledObject, tile: number): TiledObject {
  return { id, name: '', x, y: y - tile, width, height }
}

/** Zone kinds of a mine floor map: where the day's rocks may stand and where the stair down may open. */
export const MINE_ZONE = {
  /** Rocks are drawn inside these zones every mine day (#181). */
  rocks: 'rochas',
  /** The stair down opens inside these zones (#183), never under an ore rock. */
  stair: 'escada',
} as const
export type MineZoneKind = (typeof MINE_ZONE)[keyof typeof MINE_ZONE]
