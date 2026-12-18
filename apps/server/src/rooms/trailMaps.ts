import { readFile } from 'node:fs/promises'
import {
  buildTrailMap,
  GroundTileset,
  loadTiledMap,
  type GameMap,
  type GroundTilesetData,
  type MapTilesets,
  type TilesetFile,
  type TrailGate,
} from '@ff2/shared'
import { SERVER_PATHS } from '../paths'

/** Builds a player's trail map from their gates (#337): the same map their client builds from the seat reply. */
export type TrailMapBuilder = (gates: readonly TrailGate[]) => GameMap

/** Reads atelier's tilesets once at boot; every trail map is built from them. */
export async function loadTrailMapBuilder(): Promise<TrailMapBuilder> {
  const readJson = async <T>(url: URL) => JSON.parse(await readFile(url, 'utf8')) as T
  const tilesets: MapTilesets = {
    ground: await readJson<TilesetFile>(SERVER_PATHS.mapTileset('chao')),
    pieces: await readJson<TilesetFile>(SERVER_PATHS.mapTileset('pecas')),
  }
  const groundTileset = new GroundTileset(await readJson<GroundTilesetData>(SERVER_PATHS.groundTileset))
  return (gates) => loadTiledMap(buildTrailMap(gates, tilesets, groundTileset))
}
