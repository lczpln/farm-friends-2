import { checkTravel, type GameMap, type PlayerDoc, type TravelReply, type Vec2 } from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import { isRecord } from './walking'
import type { WorldMaps } from './worldMaps'

/**
 * A player asks to go through a door of the map they are on. Allowed when they stand at it: their doc now says
 * they are on the other map, at the spawn the door names (the room then lets them go without saving where they
 * stood). Returns the reply to send, or undefined for a malformed request.
 */
export function travelThroughDoor(
  doc: PlayerDoc,
  from: GameMap,
  request: unknown,
  at: Vec2,
  maps: WorldMaps,
): TravelReply | undefined {
  if (!isRecord(request) || typeof request.door !== 'string') return undefined
  const target = checkTravel(from, request.door, at, maps.spawnOf)
  if (typeof target === 'string') return { door: request.door, mapId: null }
  doc.location = { mapId: target.mapId, x: target.position.x, y: target.position.y }
  return { door: request.door, mapId: target.mapId }
}

/** What a room keeps per connection for doors. */
export interface TravelerSession {
  auth: { playerId: string }
  traveled: boolean
}

/**
 * A room's answer to a travel request from one of its players: moves their doc when allowed and marks the
 * connection as gone through (its leaving must not save where it stood). Undefined: nothing to answer.
 */
export function answerTravel(
  store: GameStore,
  maps: WorldMaps,
  from: GameMap,
  session: TravelerSession | undefined,
  at: Vec2 | undefined,
  request: unknown,
): TravelReply | undefined {
  if (!session || !at || session.traveled) return undefined
  const doc = store.getPlayer(session.auth.playerId)
  if (!doc) return undefined
  const reply = travelThroughDoor(doc, from, request, at, maps)
  if (reply?.mapId) {
    session.traveled = true
    store.markPlayerDirty(session.auth.playerId)
  }
  return reply
}
