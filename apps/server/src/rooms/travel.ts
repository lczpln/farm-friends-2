import {
  checkTravel,
  doorRefusal,
  enterMineFromVillage,
  farmOfGateDoor,
  gateSpawnOf,
  MAP_ID,
  MAP_SPAWN,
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
): TravelReply | undefined {
  if (!isRecord(request) || typeof request.door !== 'string') return undefined
  const gateFarm = farmOfGateDoor(request.door)
  if (gateFarm !== null) {
    if (!isFriendFarm(gateFarm)) return { door: request.door, mapId: null, notFriend: true }
    return travelToFriend(doc, from, request.door, gateFarm, at, maps)
  }
  const target = checkTravel(from, request.door, at, maps.spawnOf)
  if (typeof target === 'string' || doorRefusal(doc, request.door)) return { door: request.door, mapId: null }
  if (target.mapId === MAP_ID.mine) enterMineFromVillage(doc)
  doc.location = { mapId: target.mapId, x: target.position.x, y: target.position.y }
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
  doc.location = { mapId: MAP_ID.trail, x: front.x, y: front.y }
  return { door, mapId: MAP_ID.farm, visit: farm }
}

/**
 * A visitor at a friend's gate goes home (#168): the same door, checked the same way (they must stand at it), but it
 * leads to their own farm's entrance, where a farmer back from the village comes in. Undefined for a malformed request.
 */
export function travelHome(
  doc: PlayerDoc,
  from: GameMap,
  request: unknown,
  at: Vec2,
  maps: WorldMaps,
): TravelReply | undefined {
  if (!isRecord(request) || typeof request.door !== 'string') return undefined
  const gate = checkTravel(from, request.door, at, maps.spawnOf)
  const home = maps.spawnOf(MAP_ID.farm, MAP_SPAWN.farmFromVillage)
  if (typeof gate === 'string' || !home) return { door: request.door, mapId: null }
  doc.location = { mapId: MAP_ID.farm, x: home.x, y: home.y }
  return { door: request.door, mapId: MAP_ID.farm }
}

/** What a room keeps per connection for doors. */
export interface TravelerSession {
  auth: { playerId: string }
  traveled: boolean
}

/**
 * A room's answer to a travel request from one of its players: moves their doc when allowed and marks the
 * connection as gone through (its leaving must not save where it stood). `home`: the door takes them to their own
 * farm instead (a visitor leaving a friend's farm). Undefined: nothing to answer.
 */
export function answerTravel(
  store: GameStore,
  maps: WorldMaps,
  from: GameMap,
  session: TravelerSession | undefined,
  at: Vec2 | undefined,
  request: unknown,
  home = false,
  isFriendFarm?: (farm: string) => boolean,
): TravelReply | undefined {
  if (!session || !at || session.traveled) return undefined
  const doc = store.getPlayer(session.auth.playerId)
  if (!doc) return undefined
  const reply = home
    ? travelHome(doc, from, request, at, maps)
    : travelThroughDoor(doc, from, request, at, maps, isFriendFarm)
  if (reply?.mapId) {
    session.traveled = true
    store.markPlayerDirty(session.auth.playerId)
  }
  return reply
}
