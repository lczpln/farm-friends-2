import type { TrailGate } from './trailGates'

/** The trail's room (#337, part 3): one per seat, for one player; nobody else walks their trail. */
export const TRAIL_ROOM_NAME = 'trail'
/** Hands out a seat on the player's trail, with the gates the room built its map from. */
export const TRAIL_ROOM_JOIN_PATH = '/api/rooms/trail'

/** A seat on the trail and the gates its map was built from (`buildTrailMap`), so the client builds the same map. */
export interface TrailSeatReply<Seat = unknown> {
  seat: Seat
  gates: TrailGate[]
}

export function isTrailSeatReply(value: unknown): value is TrailSeatReply {
  if (!value || typeof value !== 'object') return false
  const reply = value as Partial<TrailSeatReply>
  return reply.seat !== undefined && Array.isArray(reply.gates)
}
