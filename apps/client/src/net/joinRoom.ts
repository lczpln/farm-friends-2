import { Client, type Room, type SeatReservation } from '@colyseus/sdk'
import {
  FARM_ROOM_JOIN_PATH,
  isFarmSeatReply,
  isOnOtherMapReply,
  isTrailSeatReply,
  TRAIL_ROOM_JOIN_PATH,
  type TrailGate,
  PROTOCOL_HEADER,
  PROTOCOL_VERSION,
  ROOMS_WS_PATH,
  VILLAGE_ROOM_JOIN_PATH,
  MINE_ROOM_JOIN_PATH,
  FOREST_ROOM_JOIN_PATH,
  RIVER_ROOM_JOIN_PATH,
  BREJO_ROOM_JOIN_PATH,
  CLINIC_ROOM_JOIN_PATH,
  type FarmMapFile,
  type JoinFarmRequest,
  type JoinMineRequest,
  type MapId,
} from '@ff2/shared'
import { bufferGifts } from './FriendNotices'
import { QUEUED_WHILE_DROPPED } from '../constants/net'

export class JoinRoomError extends Error {
  override name = 'JoinRoomError'
  constructor(readonly status: number) {
    super(`could not join the room (${status})`)
  }
}

/** A seat taken, or the server saying the player is on another map (the game opens that map instead). */
export type JoinedRoom =
  | { room: Room; resumeVisit?: string; onMap?: undefined; farmMap?: FarmMapFile; gates?: TrailGate[] }
  | { room?: undefined; onMap: MapId; farmMap?: undefined; gates?: undefined }

/**
 * Takes a seat in a room: the game server's route reads the session cookie and picks the room, then the room's
 * WebSocket opens on the same origin.
 */
async function joinRoomAt(path: string, request: object): Promise<JoinedRoom> {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', [PROTOCOL_HEADER]: String(PROTOCOL_VERSION) },
    body: JSON.stringify(request),
  })
  if (!response.ok) throw new JoinRoomError(response.status)
  const answer: unknown = await response.json()
  if (isOnOtherMapReply(answer)) return { onMap: answer.onMap }
  // A farm seat comes with the map the farm is played on, a trail seat with the gates its map is built from (#337);
  // the village's is the seat alone.
  const farmMap = isFarmSeatReply(answer) ? answer.farmMap : undefined
  const gates = isTrailSeatReply(answer) ? answer.gates : undefined
  const wrapped = isFarmSeatReply(answer) || isTrailSeatReply(answer)
  const seat = (wrapped ? answer.seat : answer) as SeatReservation
  const room = await new Client(`${window.location.origin}${ROOMS_WS_PATH}`).consumeSeatReservation(seat)
  // A dropped connection reconnects on its own to the same seat (Colyseus); the farm session sends again what the
  // server missed, so nothing is queued meanwhile.
  bufferGifts(room)
  room.reconnection.maxEnqueuedMessages = QUEUED_WHILE_DROPPED
  return { room, farmMap, gates, resumeVisit: isFarmSeatReply(answer) ? answer.resumeVisit : undefined }
}

/** One's own farm room, or in dev builds a farm by name. */
export function joinFarmRoom(request: JoinFarmRequest = {}): Promise<JoinedRoom> {
  return joinRoomAt(FARM_ROOM_JOIN_PATH, request)
}

/** A copy of a mine floor with room: the first floor, or in dev builds the one asked for (`?mina=`). */
export function joinMineRoom(request: JoinMineRequest = {}): Promise<JoinedRoom> {
  return joinRoomAt(MINE_ROOM_JOIN_PATH, request)
}

/** The trail everyone walks (#337, #671), with the gates its map is built from as they are to this player. */
export function joinTrailRoom(): Promise<JoinedRoom> {
  return joinRoomAt(TRAIL_ROOM_JOIN_PATH, {})
}

/** A copy of Vila do Sino with room. */
export function joinVillageRoom(): Promise<JoinedRoom> {
  return joinRoomAt(VILLAGE_ROOM_JOIN_PATH, {})
}

export function joinForestRoom(): Promise<JoinedRoom> {
  return joinRoomAt(FOREST_ROOM_JOIN_PATH, {})
}

/** A seat in a copy of the Rio da estrada (#275). */
export function joinRiverRoom(place: 'rio' | 'brejo' | 'clinica' = 'rio'): Promise<JoinedRoom> {
  const paths = { rio: RIVER_ROOM_JOIN_PATH, brejo: BREJO_ROOM_JOIN_PATH, clinica: CLINIC_ROOM_JOIN_PATH }
  return joinRoomAt(paths[place], {})
}
