import type { Server as HttpServer } from 'node:http'
import { matchMaker } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import {
  BREJO_ROOM_NAME,
  CLINIC_ROOM_NAME,
  MAP_ID,
  FARM_ROOM_NAME,
  FOREST_ROOM_NAME,
  MINE_ROOM_NAME,
  RIVER_ROOM_NAME,
  ROOMS_WS_PATH,
  TRAIL_ROOM_NAME,
  VILLAGE_ROOM_NAME,
  type PlayerId,
} from '@ff2/shared'
import { MAX_MESSAGE_BYTES } from './constants'
import { farmRoomWith, type FarmRoomDeps, type FarmRoomOptions } from './FarmRoom'
import { forestRoomWith } from './ForestRoom'
import { FarmNews } from './FarmNews'
import type { SeatAuth } from './MapRoom'
import { mineRoomWith, type MineRoomOptions } from './MineRoom'
import { riverRoomWith } from './RiverRoom'
import type { NewTrailGate, OwnedTrailFarm } from '../social/TrailService'
import type { TrailMapBuilder } from './trailMaps'
import { trailRoomWith, type TrailRoom, type TrailRoomOptions } from './TrailRoom'
import { villageRoomWith } from './VillageRoom'

/** A seat in a room, handed to the client to connect with (Colyseus' seat reservation). */
export type SeatReservation = Awaited<ReturnType<typeof matchMaker.reserveSeatFor>>
type RoomListing = Awaited<ReturnType<typeof matchMaker.createRoom>>

interface OpenTrail {
  listing: RoomListing
  room: TrailRoom
}

export interface GameRooms {
  /** Reserves a seat for a player in a farm's room, creating the room when nobody is there yet. */
  seatIn: (ownerId: PlayerId, auth: SeatAuth) => Promise<SeatReservation>
  /** Reserves a seat in a copy of the village with room, opening a new copy when all are full. */
  seatInForest: (auth: SeatAuth) => Promise<SeatReservation>
  seatInVillage: (auth: SeatAuth) => Promise<SeatReservation>
  /** Reserves a seat in a copy of the Rio da estrada with room (#275), opening a new copy when all are full. */
  seatOnRiver: (
    auth: SeatAuth,
    roomName?: typeof BREJO_ROOM_NAME | typeof CLINIC_ROOM_NAME | typeof RIVER_ROOM_NAME,
  ) => Promise<SeatReservation>
  /** Reserves a seat on a floor of the mine (a copy with room, a new one when all are full). */
  seatInMine: (auth: SeatAuth, floor: number) => Promise<SeatReservation>
  /**
   * Reserves a seat on the trail everyone walks (#671), with the farms its map has. A player whose farm found no
   * free lot on any open trail opens the next one, built from every farm there is by then.
   */
  seatOnTrail: (
    auth: SeatAuth,
    allFarms: () => OwnedTrailFarm[],
  ) => Promise<{ seat: SeatReservation; farms: readonly OwnedTrailFarm[] }>
  /** Raises a new farm's gate on every open trail with a lot for it. */
  raiseGate: (gate: NewTrailGate) => Promise<void>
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
  serverDeps: Omit<FarmRoomDeps, 'gateNews' | 'layoutNews'> & { buildTrailMap: TrailMapBuilder },
): Promise<GameRooms> {
  const deps = { ...serverDeps, gateNews: new FarmNews(), layoutNews: new FarmNews() }
  await matchMaker.setup()
  matchMaker.defineRoomType(FARM_ROOM_NAME, farmRoomWith(deps)).filterBy(['ownerId'])
  matchMaker.defineRoomType(FOREST_ROOM_NAME, forestRoomWith(deps))
  matchMaker.defineRoomType(VILLAGE_ROOM_NAME, villageRoomWith(deps))
  matchMaker.defineRoomType(BREJO_ROOM_NAME, riverRoomWith(deps, MAP_ID.brejo))
  matchMaker.defineRoomType(CLINIC_ROOM_NAME, riverRoomWith(deps, MAP_ID.clinic))
  matchMaker.defineRoomType(RIVER_ROOM_NAME, riverRoomWith(deps))
  matchMaker.defineRoomType(MINE_ROOM_NAME, mineRoomWith(deps)).filterBy(['floor'])
  matchMaker.defineRoomType(TRAIL_ROOM_NAME, trailRoomWith(deps))
  await matchMaker.accept()
  const transport = new WebSocketTransport({ maxPayload: MAX_MESSAGE_BYTES }).attachToServer(server, {
    filter: (request) => request.url?.startsWith(`${ROOMS_WS_PATH}/`) ?? false,
  })

  // Players arriving together where no room is open must land in one room: creation is shared per key.
  const creating = new Map<string, Promise<RoomListing>>()
  const createOnce = (name: string, key: string, options: () => object): Promise<RoomListing> => {
    let pending = creating.get(key)
    if (!pending) {
      pending = matchMaker.createRoom(name, options()).finally(() => creating.delete(key))
      creating.set(key, pending)
    }
    return pending
  }
  const openOrCreate = async (name: string, key: string, options: object): Promise<RoomListing> =>
    (await matchMaker.findOneRoomAvailable(name, options)) ?? createOnce(name, key, () => options)

  const openTrails = async (which: { locked?: boolean } = {}): Promise<OpenTrail[]> =>
    (await matchMaker.query({ name: TRAIL_ROOM_NAME, ...which }))
      .map((listing) => ({ listing, room: matchMaker.getLocalRoomById(listing.roomId) as TrailRoom | undefined }))
      .filter((trail): trail is OpenTrail => trail.room !== undefined)

  /** The open trail for a player: where their farmer still stands, else the newest one that has their gate. */
  const openTrailOf = async (playerId: PlayerId): Promise<OpenTrail | undefined> => {
    const trails = (await openTrails({ locked: false }))
      .filter(({ room }) => room.hasGateOf(playerId))
      .sort((one, other) => other.room.openedAt - one.room.openedAt)
    return trails.find(({ room }) => room.hasFarmerOf(playerId)) ?? trails[0]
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
    seatOnRiver: async (auth, roomName = RIVER_ROOM_NAME) =>
      matchMaker.reserveSeatFor(await openOrCreate(roomName, roomName, {}), {}, auth),
    seatInMine: async (auth, floor) => {
      const options: MineRoomOptions = { floor }
      return matchMaker.reserveSeatFor(await openOrCreate(MINE_ROOM_NAME, `mine:${floor}`, options), {}, auth)
    },
    seatOnTrail: async (auth, allFarms) => {
      let trail = await openTrailOf(auth.playerId)
      while (!trail) {
        const options = (): TrailRoomOptions => ({ farms: allFarms() })
        await createOnce(TRAIL_ROOM_NAME, TRAIL_ROOM_NAME, options)
        // The one being opened may have been started by someone else, before this player's farm existed.
        trail = await openTrailOf(auth.playerId)
      }
      return { seat: await matchMaker.reserveSeatFor(trail.listing, {}, auth), farms: trail.room.farms }
    },
    raiseGate: async (gate) => {
      for (const { room } of await openTrails()) room.raiseGate(gate)
    },
    close: async () => {
      await matchMaker.gracefullyShutdown()
      transport.shutdown()
    },
  }
}
