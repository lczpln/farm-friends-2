import { Client, type Room, type SeatReservation } from '@colyseus/sdk'
import { FARM_ROOM_JOIN_PATH, ROOMS_WS_PATH, type JoinFarmRequest } from '@ff2/shared'

export class JoinFarmError extends Error {
  override name = 'JoinFarmError'
  constructor(readonly status: number) {
    super(`could not join the farm room (${status})`)
  }
}

/**
 * Takes a seat in a farm room: the game server's route reads the session cookie and picks the farm (one's own, or
 * in dev builds a farm by name), then the room's WebSocket opens on the same origin.
 */
export async function joinFarmRoom(request: JoinFarmRequest = {}): Promise<Room> {
  const response = await fetch(FARM_ROOM_JOIN_PATH, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
  if (!response.ok) throw new JoinFarmError(response.status)
  const seat = (await response.json()) as SeatReservation
  return new Client(`${window.location.origin}${ROOMS_WS_PATH}`).consumeSeatReservation(seat)
}
