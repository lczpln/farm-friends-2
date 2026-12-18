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
export async function requestTravel(room: Room, door: string): Promise<MapId | null> {
  return (await requestTravelReply(room, door))?.mapId ?? null
}

/** The same ask, answered with the room's whole reply (a friend's gate on the trail names the farm to visit, #337). */
export function requestTravelReply(room: Room, door: string): Promise<TravelReply | null> {
  return travelAnswer(room, door, () => sendIfOpen(room, TRAVEL_MSG.travel, { door } satisfies TravelRequest))
}

/** Asks the mine room to take the player down the floor's open stair (#183): the mine, or null when refused. */
export async function requestDescend(room: Room): Promise<MapId | null> {
  return (await travelAnswer(room, MINE_STAIR_DOOR, () => sendIfOpen(room, MINE_MSG.descend, {})))?.mapId ?? null
}

/** Asks the mine room for a cart ride to a floor (#184): the mine, or null when refused. */
export async function requestCartRide(room: Room, to: number): Promise<MapId | null> {
  const ask = () => sendIfOpen(room, MINE_MSG.cart, { to } satisfies MineCartRequest)
  return (await travelAnswer(room, MINE_CART_DOOR, ask))?.mapId ?? null
}

/** Sends the ask, then waits for the room's answer about `door` (or gives up after a while). */
function travelAnswer(room: Room, door: string, ask: () => boolean): Promise<TravelReply | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => finish(null), TRAVEL_ANSWER_TIMEOUT_MS)
    const stop = onRoomMessage<TravelReply>(room, TRAVEL_MSG.traveled, (reply) => {
      if (reply.door === door) finish(reply)
    })
    function finish(reply: TravelReply | null): void {
      window.clearTimeout(timer)
      stop()
      resolve(reply)
    }
    if (!ask()) finish(null)
  })
}
