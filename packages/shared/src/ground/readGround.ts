import { MAP_LAYER, TILED_GID_MASK } from '../maps/mapSchema'
import type { TiledMap, TiledTileLayer } from '../maps/tiled'
import { Ground } from './Ground'
import type { GroundTileset } from './GroundTileset'

const NO_TILE = -1

/**
 * Reads a map's ground layer as terrain corners of atelier's ground tileset (embedded in the map under the
 * tileset's name). Painting in Tiled picks any tile with the right corners; the game re-lays each cell by its place
 * in the period block (Ground.tileAt), so only the corners count. Problems are appended, not thrown.
 */
export function readGround(tiled: TiledMap, tileset: GroundTileset, problems: string[]): Ground {
  const embedded = tiled.tilesets?.find((candidate) => candidate.name === tileset.name)
  const layer = tiled.layers.find(
    (candidate): candidate is TiledTileLayer => candidate.type === 'tilelayer' && candidate.name === MAP_LAYER.ground,
  )
  if (!embedded || !layer) {
    problems.push(`no "${MAP_LAYER.ground}" layer laid with tileset "${tileset.name}"`)
    return new Ground(tileset, tiled.width, tiled.height)
  }
  const indices = layer.data.map((gid) => {
    const bare = gid & TILED_GID_MASK
    return bare >= embedded.firstgid ? bare - embedded.firstgid : NO_TILE
  })
  return Ground.fromTiles(tileset, tiled.width, tiled.height, indices, problems)
}
