import { isNearWater, type GameMap, type Vec2 } from '@ff2/shared'
import { FISHING_STAND_RINGS_TILES } from '../constants/fishing'
import type { Player } from '../entities/Player'
import { fishingStand } from './fishingStand'
import type { FishingSpot } from './FishingSpot'

/** What walking to the water and casting needs: the farm's and the river's alike (#275). */
export interface FishingTrip {
  map: GameMap
  player: Player
  fishing: FishingSpot
  denied: () => void
  /** Walks the farmer to a ground point (tiles), then calls back. */
  walkTo: (u: number, v: number, onArrival?: () => void) => void
  /** Runs what is done on foot at a place (tiles), off the horse first (`horses/SceneHorses`). */
  onFoot: (place: Vec2, run: () => void) => void
}

/** Walks to the bank by the tapped water (tiles), or casts at once when already standing within reach of it. */
export function goFishing(trip: FishingTrip, tapped: Vec2): void {
  trip.onFoot(fishingStand(trip.map, tapped, trip.player.position) ?? tapped, () => fishFrom(trip, tapped))
}

function fishFrom({ map, player, fishing, denied, walkTo }: FishingTrip, tapped: Vec2): void {
  const cast = () => {
    if (!isNearWater(map, player.position)) return
    player.face(tapped.x, tapped.y)
    if (!fishing.cast(player.position, tapped)) denied()
  }
  const distance = Math.hypot(tapped.x - player.position.x, tapped.y - player.position.y)
  if (
    !player.isWalkingPath &&
    distance <= Math.max(...FISHING_STAND_RINGS_TILES) &&
    isNearWater(map, player.position)
  ) {
    cast()
    return
  }
  const stand = fishingStand(map, tapped, player.position)
  if (stand) walkTo(stand.x, stand.y, cast)
}
