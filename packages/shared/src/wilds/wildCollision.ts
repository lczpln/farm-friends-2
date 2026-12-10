import type { CollisionGrid } from '../collision/CollisionGrid'
import type { Ground } from '../ground/Ground'
import type { GameMap } from '../maps/GameMap'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { wildNow, type WildSpots } from './wildSpots'

/**
 * A farm's own collision is the map's minus the footprints of wild pieces the player cleared away (a pulled stump).
 * A cut tree's stump keeps the tree's footprint and weeds block nothing, so only clearing changes it.
 *
 * Blocks `grid` again from the map and the doc: call on loading a doc and after a cut leaves clear ground.
 */
export function blockFarmGround(
  grid: CollisionGrid,
  map: GameMap,
  doc: PlayerDoc,
  ground: Ground,
  wilds: WildSpots,
  now: EpochMs,
): void {
  grid.clear()
  for (const area of map.blockers) grid.blockPolygon(area)
  for (const piece of map.pieces) {
    if (piece.footprint.length === 0) continue
    const spot = wilds.get(piece.id)
    if (spot && wildNow(doc, ground, spot, now).stage === null) continue
    grid.blockPolygon(piece.footprint)
  }
}
