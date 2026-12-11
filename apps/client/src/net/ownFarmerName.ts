import type { FarmerView } from '@ff2/shared'
import type { Room } from '@colyseus/sdk'

/** The rooms' render state as far as names go: farmers by session id (farm and village rooms alike). */
interface FarmersState {
  farmers?: { get(sessionId: string): Pick<FarmerView, 'name'> | undefined }
}

/** This player's character name, as the room shows it over their farmer ('' before the room has synced). */
export function ownFarmerName(room: Room | undefined): string {
  if (!room) return ''
  return (room.state as FarmersState | undefined)?.farmers?.get(room.sessionId)?.name ?? ''
}
