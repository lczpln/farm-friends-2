import type { FarmerView } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import { JOIN_DOC_TIMEOUT_MS } from '../constants/net'
import { raceRoomLoad } from './roomLoad'

/**
 * The player's own entry in a room's state (farm or village), once the room has sent it. Rejects if the room leaves
 * or does not send the entry within `timeoutMs`.
 */
export function ownFarmer(room: Room, timeoutMs = JOIN_DOC_TIMEOUT_MS): Promise<FarmerView> {
  const mine = (state: unknown) => (state as { farmers?: Map<string, FarmerView> }).farmers?.get(room.sessionId)
  const now = mine(room.state)
  if (now) return Promise.resolve(now)
  return raceRoomLoad<FarmerView>(
    room,
    (resolve) => {
      const wait = (state: unknown) => {
        const view = mine(state)
        if (!view) return
        resolve(view)
      }
      room.onStateChange(wait)
      return () => room.onStateChange.remove(wait)
    },
    timeoutMs,
  )
}
