import type { GroundPolygon } from '../collision/polygon'
import { PIECE_GROUND } from '../constants/pieceGround'
import { worldToTile } from '../iso/projection'
import { vec2, type Vec2 } from '../iso/vector'
import { MAP_PROPERTY, TILED_GID_MASK } from './mapSchema'
import type { TiledMap, TiledObject, TiledTile, TiledTileset } from './tiled'

/** A tile of atelier's pieces tileset, as the game needs it: its frame and its footprint around the foot (tiles). */
export interface PieceTile {
  frame: string
  /** The footprint polygon relative to the foot, in tiles (empty when the piece has none). */
  footprint: GroundPolygon
}

const ALIGNMENT_CENTRE = 'center'

/**
 * Reads the pieces tilesets embedded in a map: for every gid, the atlas frame and the footprint polygon from the
 * tile's collision shapes, or the one written by hand where that is wrong (`PIECE_GROUND`). Atelier writes a tile's shapes in the image's pixels; the foot is where the tile object's
 * point sits on the image (objectalignment), so subtracting it gives screen offsets from the foot, then ground.
 */
export function readPieceTiles(tiled: TiledMap): Map<number, PieceTile> {
  const tiles = new Map<number, PieceTile>()
  for (const tileset of tiled.tilesets ?? []) {
    for (const tile of tileset.tiles ?? []) {
      const frame = tile.properties?.find((property) => property.name === MAP_PROPERTY.frame)?.value
      if (typeof frame !== 'string') continue
      tiles.set(tileset.firstgid + tile.id, { frame, footprint: PIECE_GROUND[frame] ?? footprintOf(tile, tileset) })
    }
  }
  return tiles
}

/** The gid of a tile object without Tiled's flip flags. */
export function gidOf(object: TiledObject): number | undefined {
  return object.gid === undefined ? undefined : object.gid & TILED_GID_MASK
}

function footprintOf(tile: TiledTile, tileset: TiledTileset): GroundPolygon {
  const shape = tile.objectgroup?.objects.find((object) => object.polygon && object.polygon.length >= 3)
  if (!shape?.polygon) return []
  const foot = footInImage(tile, tileset)
  return shape.polygon.map((point) => worldToTile(shape.x + point.x - foot.x, shape.y + point.y - foot.y, vec2()))
}

function footInImage(tile: TiledTile, tileset: TiledTileset): Vec2 {
  const width = tile.imagewidth ?? 0
  const height = tile.imageheight ?? 0
  return tileset.objectalignment === ALIGNMENT_CENTRE ? vec2(width / 2, height / 2) : vec2(width / 2, height)
}
