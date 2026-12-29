import {
  brazilMinuteOfDay,
  isVillageOpen,
  checkTravel,
  brejoTideAt,
  riverOpen,
  isRiverOpen,
  doorRefusal,
  enterMineByMouth,
  farmOfGateDoor,
  gateSpawnOf,
  finishTheftVisit,
  MAP_ID,
  type GameMap,
  type PlayerDoc,
  type TravelReply,
  type Vec2,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import { isRecord } from './walking'
import type { WorldMaps } from './worldMaps'

/**
 * A player asks to go through a door of the map they are on. Allowed when they stand at it: their doc now says
 * they are on the other map, at the spawn the door names (the room then lets them go without saving where they
 * stood). A door may have a rule of its own: the mine's mouth stays boarded until the mine letter is read (#184), and
 * through it the player starts on the first floor. Returns the reply to send, or undefined for a malformed request.
 */
export function travelThroughDoor(
  doc: PlayerDoc,
  from: GameMap,
  request: unknown,
  at: Vec2,
  maps: WorldMaps,
  isFriendFarm: (farm: string) => boolean = () => false,
  now = Date.now(),
): TravelReply | undefined {
  if (!isRecord(request) || typeof request.door !== 'string') return undefined
  if (doc.rescue?.pending) return { door: request.door, mapId: null }
  const gateFarm = farmOfGateDoor(request.door)
  // One's own gate is a plain door home; any other farm's is a visit.
  if (gateFarm !== null && gateFarm !== doc.farm.name) {
    if (!isFriendFarm(gateFarm)) return { door: request.door, mapId: null, notFriend: true }
    return travelToFriend(doc, from, request.door, gateFarm, at, maps)
  }
  const target = checkTravel(from, request.door, at, maps.spawnOf)
  if (typeof target === 'string' || target.door.interior || doorRefusal(doc, request.door))
    return { door: request.door, mapId: null }
  // Rescues bypass the front door. Only walk-in visits follow village hours.
  if (target.mapId === MAP_ID.clinic && !isVillageOpen(brazilMinuteOfDay(now)))
    return { door: request.door, mapId: null }
  if (target.mapId === MAP_ID.brejo) {
    if (!isRiverOpen(doc) || !riverOpen(brejoTideAt(now))) return { door: request.door, mapId: null }
    doc.brejoEnteredAt = now
  }
  // On the way back the same flood can still catch the walker. RiverRoom ends
  // the visit on reaching the bank, even if the connection drops on the stones.
  if (doc.location.mapId === MAP_ID.clinic) delete doc.rescue
  if (doc.location.mapId === MAP_ID.river || doc.location.mapId === MAP_ID.brejo) doc.fishing.cast = null
  if (target.mapId === MAP_ID.mine) enterMineByMouth(doc)
  doc.location = { mapId: target.mapId, x: target.position.x, y: target.position.y }
  if (target.mapId === MAP_ID.trail) doc.location.spawn = target.door.targetSpawn
  return { door: request.door, mapId: target.mapId }
}

/**
 * A friend's gate on the trail (#337): checked like any door (they must stand at it). The farmer stays on the trail,
 * in front of the gate, until the visit's own seat route lets them in; a visit that fails leaves them there.
 */
function travelToFriend(
  doc: PlayerDoc,
  from: GameMap,
  door: string,
  farm: string,
  at: Vec2,
  maps: WorldMaps,
): TravelReply {
  const target = checkTravel(from, door, at, maps.spawnOf)
  const front = from.spawns.get(gateSpawnOf(farm))
  if (typeof target === 'string' || !front) return { door, mapId: null }
  doc.location = { mapId: MAP_ID.trail, x: front.x, y: front.y, spawn: gateSpawnOf(farm) }
  return { door, mapId: MAP_ID.farm, visit: farm }
}

/**
 * A visitor at a friend's gate goes out (#168): the same door, checked the same way (they must stand at it), but it
 * leads back to the trail in front of that friend's gate (#337), where they came in. Undefined for a malformed request.
 */
export function travelOutOfVisit(
  doc: PlayerDoc,
  from: GameMap,
  request: unknown,
  at: Vec2,
  maps: WorldMaps,
  visitedFarm: string,
  now: number,
): TravelReply | undefined {
  if (!isRecord(request) || typeof request.door !== 'string') return undefined
  const gate = checkTravel(from, request.door, at, maps.spawnOf)
  if (typeof gate === 'string' || gate.door.interior) return { door: request.door, mapId: null }
  finishTheftVisit(doc, now)
  doc.location = { mapId: MAP_ID.trail, x: 0, y: 0, spawn: gateSpawnOf(visitedFarm) }
  return { door: request.door, mapId: MAP_ID.trail }
}

/** What a room keeps per connection for doors. */
export interface TravelerSession {
  auth: { playerId: string }
  traveled: boolean
}

/** How a room's doors treat this traveller. */
export interface TravelOptions {
  now?: number
  /** A visitor on this friend's farm: its gate takes them back to the trail in front of it. */
  visiting?: { farm: string; now: number }
  /** The trail: whether a neighbour's gate lets them in (friends only, Lucas 2026-12-18). */
  isFriendFarm?: (farm: string) => boolean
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
  options: TravelOptions = {},
): TravelReply | undefined {
  if (!session || !at || session.traveled) return undefined
  const doc = store.getPlayer(session.auth.playerId)
  if (!doc) return undefined
  const reply =
    options.visiting === undefined
      ? travelThroughDoor(doc, from, request, at, maps, options.isFriendFarm, options.now)
      : travelOutOfVisit(doc, from, request, at, maps, options.visiting.farm, options.visiting.now)
  if (reply?.mapId) {
    session.traveled = true
    store.markPlayerDirty(session.auth.playerId)
  }
  return reply
}
