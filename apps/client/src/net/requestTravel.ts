import { TRAVEL_MSG, type MapId, type TravelReply, type TravelRequest } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { TRAVEL_ANSWER_TIMEOUT_MS } from '../constants/net'

/**
 * Asks the room to let the player through a door (the server checks they stand at it and moves them in their doc).
 * Resolves with the map they are now on, or null when refused or unanswered.
 */
export function requestTravel(room: Room, door: string): Promise<MapId | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => finish(null), TRAVEL_ANSWER_TIMEOUT_MS)
    const stop = room.onMessage(TRAVEL_MSG.traveled, (reply: TravelReply) => {
      if (reply.door === door) finish(reply.mapId)
    })
    function finish(mapId: MapId | null): void {
      window.clearTimeout(timer)
      stop()
      resolve(mapId)
    }
    room.send(TRAVEL_MSG.travel, { door } satisfies TravelRequest)
  })
}
