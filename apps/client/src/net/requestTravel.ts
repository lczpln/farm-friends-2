import {
  MINE_CART_DOOR,
  MINE_MSG,
  MINE_STAIR_DOOR,
  TRAVEL_MSG,
  type MapId,
  type MineCartRequest,
  type TravelReply,
  type TravelRequest,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { TRAVEL_ANSWER_TIMEOUT_MS } from '../constants/net'
import { onRoomMessage } from './onRoomMessage'
import { sendIfOpen } from './sendIfOpen'

/**
 * Asks the room to let the player through a door (the server checks they stand at it and moves them in their doc).
 * Resolves with the map they are now on, or null when refused or unanswered.
 */
export function requestTravel(room: Room, door: string): Promise<MapId | null> {
  return travelAnswer(room, door, () => sendIfOpen(room, TRAVEL_MSG.travel, { door } satisfies TravelRequest))
}

/** Asks the mine room to take the player down the floor's open stair (#183): the mine, or null when refused. */
export function requestDescend(room: Room): Promise<MapId | null> {
  return travelAnswer(room, MINE_STAIR_DOOR, () => sendIfOpen(room, MINE_MSG.descend, {}))
}

/** Asks the mine room for a cart ride to a floor (#184): the mine, or null when refused. */
export function requestCartRide(room: Room, to: number): Promise<MapId | null> {
  return travelAnswer(room, MINE_CART_DOOR, () => sendIfOpen(room, MINE_MSG.cart, { to } satisfies MineCartRequest))
}

/** Sends the ask, then waits for the room's answer about `door` (or gives up after a while). */
function travelAnswer(room: Room, door: string, ask: () => boolean): Promise<MapId | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => finish(null), TRAVEL_ANSWER_TIMEOUT_MS)
    const stop = onRoomMessage<TravelReply>(room, TRAVEL_MSG.traveled, (reply) => {
      if (reply.door === door) finish(reply.mapId)
    })
    function finish(mapId: MapId | null): void {
      window.clearTimeout(timer)
      stop()
      resolve(mapId)
    }
    if (!ask()) finish(null)
  })
}
