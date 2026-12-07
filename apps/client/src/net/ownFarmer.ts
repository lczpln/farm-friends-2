import type { FarmerView } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'

/** The player's own entry in a room's state (farm or village), once the room has sent it. */
export function ownFarmer(room: Room): Promise<FarmerView> {
  const mine = (state: unknown) => (state as { farmers?: Map<string, FarmerView> }).farmers?.get(room.sessionId)
  const now = mine(room.state)
  if (now) return Promise.resolve(now)
  return new Promise((resolve) => {
    const wait = (state: unknown) => {
      const view = mine(state)
      if (!view) return
      room.onStateChange.remove(wait)
      resolve(view)
    }
    room.onStateChange(wait)
  })
}
