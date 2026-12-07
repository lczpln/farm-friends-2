import type { Server as HttpServer } from 'node:http'
import { matchMaker } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { FARM_ROOM_NAME, ROOMS_WS_PATH, type PlayerId } from '@ff2/shared'
import { farmRoomWith, type FarmRoomDeps, type FarmRoomOptions, type SeatAuth } from './FarmRoom'

/** A seat in a room, handed to the client to connect with (Colyseus' seat reservation). */
export type SeatReservation = Awaited<ReturnType<typeof matchMaker.reserveSeatFor>>

export interface FarmRooms {
  /** Reserves a seat for a player in a farm's room, creating the room when nobody is there yet. */
  seatIn: (ownerId: PlayerId, auth: SeatAuth) => Promise<SeatReservation>
  /** Closes every room and connection (the store is flushed by the caller afterwards). */
  close: () => Promise<void>
}

/**
 * Colyseus on the game server's own Node server (decided 2026-12-07: same port as Fastify). Only the WebSocket side
 * of Colyseus is used: seats are handed out by our HTTP route (which knows the session), so Colyseus' own HTTP
 * matchmaking routes are never bound and Fastify keeps every request.
 */
export async function attachFarmRooms(server: HttpServer, deps: FarmRoomDeps): Promise<FarmRooms> {
  await matchMaker.setup()
  matchMaker.defineRoomType(FARM_ROOM_NAME, farmRoomWith(deps)).filterBy(['ownerId'])
  await matchMaker.accept()
  const transport = new WebSocketTransport().attachToServer(server, {
    filter: (request) => request.url?.startsWith(`${ROOMS_WS_PATH}/`) ?? false,
  })

  // Two players arriving at an empty farm together must land in one room: creation is shared per farm.
  const creating = new Map<PlayerId, Promise<Awaited<ReturnType<typeof matchMaker.createRoom>>>>()
  const roomOf = async (ownerId: PlayerId) => {
    const options: FarmRoomOptions = { ownerId }
    const open = await matchMaker.findOneRoomAvailable(FARM_ROOM_NAME, options)
    if (open) return open
    let pending = creating.get(ownerId)
    if (!pending) {
      pending = matchMaker.createRoom(FARM_ROOM_NAME, options).finally(() => creating.delete(ownerId))
      creating.set(ownerId, pending)
    }
    return pending
  }

  return {
    seatIn: async (ownerId, auth) => matchMaker.reserveSeatFor(await roomOf(ownerId), {}, auth),
    close: async () => {
      await matchMaker.gracefullyShutdown()
      transport.shutdown()
    },
  }
}
