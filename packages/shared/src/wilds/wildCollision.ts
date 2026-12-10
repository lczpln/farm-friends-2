import type { CollisionGrid } from '../collision/CollisionGrid'
import type { GameMap, MapPiece } from '../maps/GameMap'

/**
 * A farm's own collision is the map's minus the footprints of wild pieces the player cleared away (a pulled stump).
 * A cut tree's stump keeps the tree's footprint and weeds block nothing, so only clearing changes it.
 *
 * Blocks `grid` again from the map, leaving out the pieces `isCleared` names: call on loading a farm and after a cut
 * leaves clear ground (the server from the doc, a visitor's screen from the room).
 */
export function blockFarmGround(grid: CollisionGrid, map: GameMap, isCleared: (piece: MapPiece) => boolean): void {
  grid.clear()
  for (const area of map.blockers) grid.blockPolygon(area)
  for (const piece of map.pieces) {
    if (piece.footprint.length > 0 && !isCleared(piece)) grid.blockPolygon(piece.footprint)
  }
}
