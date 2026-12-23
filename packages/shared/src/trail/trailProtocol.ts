import type { TrailGate } from './trailGates'

/** The trail's room (#671): one trail for everyone, as Vila do Sino is. */
export const TRAIL_ROOM_NAME = 'trail'
/** Hands out a seat on the trail, with the gates of the room's map as this player sees them. */
export const TRAIL_ROOM_JOIN_PATH = '/api/rooms/trail'

/** A seat on the trail and the gates of its room's map (`buildTrailMap`), so the client builds the same map. */
export interface TrailSeatReply<Seat = unknown> {
  seat: Seat
  gates: TrailGate[]
}

/** A new farm's gate (`TRAIL_MSG.gate`): a neighbour's to everyone, as a farm this new has no friends yet. */
export interface TrailGateMessage {
  gate: TrailGate
}

export function isTrailSeatReply(value: unknown): value is TrailSeatReply {
  if (!value || typeof value !== 'object') return false
  const reply = value as Partial<TrailSeatReply>
  return reply.seat !== undefined && Array.isArray(reply.gates)
}
