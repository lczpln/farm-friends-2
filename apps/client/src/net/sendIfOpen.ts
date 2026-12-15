import type { Room } from '@colyseus/sdk'

/** The slice of a Colyseus room needed to check its socket and send a message. */
export type SendableRoom = Pick<Room, 'send'> & { connection?: { isOpen: boolean } }

/**
 * Sends a message to a room only while its socket is open, dropping it while disconnected or reconnecting
 * (WebSocket.send throws InvalidStateError on a closed socket). Returns true when sent.
 */
export function sendIfOpen(room: SendableRoom, type: string, payload?: unknown): boolean {
  if (!room.connection?.isOpen) return false
  room.send(type, payload)
  return true
}
