import { randomUUID } from 'node:crypto'
import type { Room } from '@colyseus/core'
import { VOICE_MSG, VOICE_PAIRING, type FarmerView } from '@ff2/shared'
import type { SeatAuth } from '../rooms/FarmRoom'
import { isRecord } from '../rooms/walking'
import { VoicePairs } from './VoicePairs'

/** What voice reads of a room's seat. */
interface VoiceSeat {
  auth: SeatAuth
  /** Gone through a door: still connected, no longer here. */
  traveled: boolean
  /** Another tab took this seat over. */
  replaced?: boolean
}

type Farmers = Map<string, Pick<FarmerView, 'area' | 'x' | 'y'>>

/**
 * Proximity voice for a room where players meet (#660): call it in `onCreate`, and `left` on the answer when a seat
 * drops or leaves. Who hears whom follows the room's own positions, never what a client says.
 */
export function openRoomVoice(room: Room, farmers: Farmers, now: () => number): VoicePairs {
  const clientOf = (sessionId: string) => room.clients.getById(sessionId)
  const voice = new VoicePairs({
    placeOf: (sessionId) => {
      const seat = clientOf(sessionId)?.userData as VoiceSeat | undefined
      const farmer = farmers.get(sessionId)
      if (!seat || !farmer || seat.traveled || seat.replaced) return undefined
      return { playerId: seat.auth.playerId, area: farmer.area ?? '', x: farmer.x, y: farmer.y }
    },
    send: (sessionId, type, message) => clientOf(sessionId)?.send(type, message),
    now,
    newPairId: randomUUID,
  })
  room.onMessage(VOICE_MSG.set, (client, message: unknown) => {
    if (isRecord(message) && typeof message.on === 'boolean') voice.set(client.sessionId, message.on)
  })
  room.onMessage(VOICE_MSG.signal, (client, message: unknown) => voice.signal(client.sessionId, message))
  room.clock.setInterval(() => voice.update(), VOICE_PAIRING.checkMs)
  return voice
}
