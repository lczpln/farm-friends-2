import type { Server as HttpServer } from 'node:http'
import { matchMaker } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import {
  FARM_ROOM_NAME,
  FOREST_ROOM_NAME,
  MINE_ROOM_NAME,
  RIVER_ROOM_NAME,
  ROOMS_WS_PATH,
  TRAIL_ROOM_NAME,
  VILLAGE_ROOM_NAME,
  type PlayerId,
  type TrailGate,
} from '@ff2/shared'
import { MAX_MESSAGE_BYTES } from './constants'
import { farmRoomWith, type FarmRoomDeps, type FarmRoomOptions } from './FarmRoom'
import { forestRoomWith } from './ForestRoom'
import type { SeatAuth } from './MapRoom'
import { mineRoomWith, type MineRoomOptions } from './MineRoom'
import { riverRoomWith } from './RiverRoom'
import type { TrailMapBuilder } from './trailMaps'
import { trailRoomWith, type TrailRoomOptions } from './TrailRoom'
import { villageRoomWith } from './VillageRoom'

/** A seat in a room, handed to the client to connect with (Colyseus' seat reservation). */
export type SeatReservation = Awaited<ReturnType<typeof matchMaker.reserveSeatFor>>
type RoomListing = Awaited<ReturnType<typeof matchMaker.createRoom>>

export interface GameRooms {
  /** Reserves a seat for a player in a farm's room, creating the room when nobody is there yet. */
  seatIn: (ownerId: PlayerId, auth: SeatAuth) => Promise<SeatReservation>
  /** Reserves a seat in a copy of the village with room, opening a new copy when all are full. */
  seatInForest: (auth: SeatAuth) => Promise<SeatReservation>
  seatInVillage: (auth: SeatAuth) => Promise<SeatReservation>
  /** Reserves a seat in a copy of the Rio da estrada with room (#275), opening a new copy when all are full. */
  seatOnRiver: (auth: SeatAuth) => Promise<SeatReservation>
  /** Reserves a seat on a floor of the mine (a copy with room, a new one when all are full). */
  seatInMine: (auth: SeatAuth, floor: number) => Promise<SeatReservation>
  /** Opens the player's trail built from these gates and reserves its one seat (a new room every time, #337). */
  seatOnTrail: (auth: SeatAuth, gates: TrailGate[]) => Promise<SeatReservation>
  /** Closes every room and connection (the store is flushed by the caller afterwards). */
  close: () => Promise<void>
}

/**
 * Colyseus on the game server's own Node server (decided 2026-12-07: same port as Fastify). Only the WebSocket side
 * of Colyseus is used: seats are handed out by our HTTP routes (which know the session), so Colyseus' own HTTP
 * matchmaking routes are never bound and Fastify keeps every request.
 */
export async function attachGameRooms(
  server: HttpServer,
  deps: FarmRoomDeps & { buildTrailMap: TrailMapBuilder },
): Promise<GameRooms> {
  await matchMaker.setup()
  matchMaker.defineRoomType(FARM_ROOM_NAME, farmRoomWith(deps)).filterBy(['ownerId'])
  matchMaker.defineRoomType(FOREST_ROOM_NAME, forestRoomWith(deps))
  matchMaker.defineRoomType(VILLAGE_ROOM_NAME, villageRoomWith(deps))
  matchMaker.defineRoomType(RIVER_ROOM_NAME, riverRoomWith(deps))
  matchMaker.defineRoomType(MINE_ROOM_NAME, mineRoomWith(deps)).filterBy(['floor'])
  matchMaker.defineRoomType(TRAIL_ROOM_NAME, trailRoomWith(deps))
  await matchMaker.accept()
  const transport = new WebSocketTransport({ maxPayload: MAX_MESSAGE_BYTES }).attachToServer(server, {
    filter: (request) => request.url?.startsWith(`${ROOMS_WS_PATH}/`) ?? false,
  })

  // Players arriving together where no room is open must land in one room: creation is shared per key.
  const creating = new Map<string, Promise<RoomListing>>()
  const openOrCreate = async (name: string, key: string, options: object): Promise<RoomListing> => {
    const open = await matchMaker.findOneRoomAvailable(name, options)
    if (open) return open
    let pending = creating.get(key)
    if (!pending) {
      pending = matchMaker.createRoom(name, options).finally(() => creating.delete(key))
      creating.set(key, pending)
    }
    return pending
  }

  return {
    seatIn: async (ownerId, auth) => {
      const options: FarmRoomOptions = { ownerId }
      return matchMaker.reserveSeatFor(await openOrCreate(FARM_ROOM_NAME, `farm:${ownerId}`, options), {}, auth)
    },
    seatInForest: async (auth) =>
      matchMaker.reserveSeatFor(await openOrCreate(FOREST_ROOM_NAME, FOREST_ROOM_NAME, {}), {}, auth),
    seatInVillage: async (auth) =>
      matchMaker.reserveSeatFor(await openOrCreate(VILLAGE_ROOM_NAME, VILLAGE_ROOM_NAME, {}), {}, auth),
    seatOnRiver: async (auth) =>
      matchMaker.reserveSeatFor(await openOrCreate(RIVER_ROOM_NAME, RIVER_ROOM_NAME, {}), {}, auth),
    seatInMine: async (auth, floor) => {
      const options: MineRoomOptions = { floor }
      return matchMaker.reserveSeatFor(await openOrCreate(MINE_ROOM_NAME, `mine:${floor}`, options), {}, auth)
    },
    seatOnTrail: async (auth, gates) => {
      const options: TrailRoomOptions = { gates }
      return matchMaker.reserveSeatFor(await matchMaker.createRoom(TRAIL_ROOM_NAME, options), {}, auth)
    },
    close: async () => {
      await matchMaker.gracefullyShutdown()
      transport.shutdown()
    },
  }
}
