import { CollisionGrid } from '../collision/CollisionGrid'
import { polygonAt, type GroundPolygon } from '../collision/polygon'
import { isBuildingFrame } from '../constants/construction'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import { FARM_PIECE } from '../constants/reach'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { MAP_ID } from '../maps/mapIds'
import type { FarmGroundSource } from './layoutGround'

/** Live positions only. A player inside the house does not stand on the ground outside. */
export type SiteOccupant = Vec2 & { area?: string }

/** The farm a placement is checked on: its doc, ground and wild things, and the map as drawn (`wilds.map`). */
export type PlacementFarm = FarmGroundSource & { interior?: GameMap; occupants?: Iterable<SiteOccupant> }

/** Tells whether any of some farmers stands on a piece of ground out on the farm. */
export type GroundWatch = (farmers: Iterable<SiteOccupant>) => boolean

/** Watches some ground, rasterised once in the same squares as walking, including the player's outer edges. */
export function watchGround(map: GameMap, ground: GroundPolygon): GroundWatch {
  const grid = new CollisionGrid(map.widthTiles, map.heightTiles)
  grid.blockPolygon(ground)
  return (farmers) => {
    for (const farmer of farmers) {
      if (farmer.area !== undefined && farmer.area !== MAP_ID.farm) continue
      if (grid.isSquareBlocked(farmer.x, farmer.y, FOOTPRINT_HALF_SIZE_TILES)) return true
    }
    return false
  }
}

/** Nobody is pushed by a building: whoever stands where one goes holds it back. Undefined for the other pieces. */
export function buildingSite(map: GameMap, piece: MapPiece, position: Vec2): GroundWatch | undefined {
  if (piece.piece !== FARM_PIECE.house && !isBuildingFrame(piece.piece)) return undefined
  const moved = { x: position.x - piece.position.x, y: position.y - piece.position.y }
  return watchGround(map, polygonAt(piece.footprint, moved))
}
