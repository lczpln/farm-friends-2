import type { Room } from '@colyseus/sdk'
import { reportClientError, type ErrorReporter } from '../debug/errorReporter'

/** The slice of a Colyseus room needed to listen for messages. */
export type ListenableRoom = Pick<Room, 'onMessage'>

/**
 * Registers a room message handler inside a safety net: any error thrown by `handler` is sent to ErrorReporter
 * without propagating out of Colyseus' message dispatch. Returns the unsubscribe function.
 */
export function onRoomMessage<Payload = unknown>(
  room: ListenableRoom,
  type: string,
  handler: (payload: Payload) => void,
  reporter?: ErrorReporter,
): () => void {
  return room.onMessage(type, (payload: Payload) => {
    try {
      handler(payload)
    } catch (error) {
      reportClientError(error, reporter)
    }
  })
}
