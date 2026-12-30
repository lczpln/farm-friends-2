import { randomUUID } from 'node:crypto'
import type { Client, Room } from '@colyseus/core'
import { setVoiceMute, VOICE_MSG, VOICE_PAIRING, type FarmerView, type VoiceMutesMessage } from '@ff2/shared'
import type { SeatAuth } from '../rooms/MapRoom'
import { isRecord } from '../rooms/walking'
import type { GameStore } from '../store/GameStore'
import { VoicePairs } from './VoicePairs'

/** What voice reads of a room's seat. */
interface VoiceSeat {
  auth: SeatAuth
  /** Gone through a door: still connected, no longer here. */
  traveled: boolean
  /** Another tab took this seat over. */
  replaced?: boolean
}

type Farmers = Map<string, Pick<FarmerView, 'playerId' | 'area' | 'x' | 'y'>>

/**
 * Proximity voice for a room where players meet (#660): set `voice` to it in `onCreate`, and `MapRoom` ends a seat's
 * voice as it drops or leaves. Who hears whom follows the room's own positions, never what a client says.
 */
export function openRoomVoice(room: Room, farmers: Farmers, deps: { store: GameStore; now: () => number }): VoicePairs {
  const clientOf = (sessionId: string) => room.clients.getById(sessionId)
  const docOf = (client: Client) => {
    const seat = client.userData as VoiceSeat | undefined
    return seat && !seat.replaced ? deps.store.getPlayer(seat.auth.playerId) : undefined
  }
  const sendMutes = (client: Client) => {
    const doc = docOf(client)
    if (doc) client.send(VOICE_MSG.mutes, { players: doc.voiceMutes } satisfies VoiceMutesMessage)
  }
  const voice = new VoicePairs({
    placeOf: (sessionId) => {
      const seat = clientOf(sessionId)?.userData as VoiceSeat | undefined
      const farmer = farmers.get(sessionId)
      if (!seat || !farmer || seat.traveled || seat.replaced) return undefined
      return { playerId: seat.auth.playerId, area: farmer.area ?? '', x: farmer.x, y: farmer.y }
    },
    send: (sessionId, type, message) => clientOf(sessionId)?.send(type, message),
    now: () => deps.now(),
    newPairId: randomUUID,
  })
  room.onMessage(VOICE_MSG.set, (client, message: unknown) => {
    if (isRecord(message) && typeof message.on === 'boolean')
      voice.set(client.sessionId, message.on, message.area === true)
    if (isRecord(message) && message.on === true) sendMutes(client)
  })
  room.onMessage(VOICE_MSG.retry, (client, message: unknown) => {
    if (isRecord(message) && typeof message.pair === 'string') voice.retry(client.sessionId, message.pair)
  })
  room.onMessage(VOICE_MSG.mute, (client, message: unknown) => {
    const doc = docOf(client)
    if (!doc || !isRecord(message) || typeof message.sessionId !== 'string' || typeof message.muted !== 'boolean')
      return
    const other = farmers.get(message.sessionId)
    if (other && setVoiceMute(doc, other.playerId, message.muted)) deps.store.markPlayerDirty(doc.id)
    sendMutes(client)
  })
  room.onMessage(VOICE_MSG.signal, (client, message: unknown) => voice.signal(client.sessionId, message))
  room.clock.setInterval(() => voice.update(), VOICE_PAIRING.checkMs)
  return voice
}
