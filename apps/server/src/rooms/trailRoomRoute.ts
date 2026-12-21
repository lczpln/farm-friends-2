import { MAP_ID, TRAIL_ROOM_JOIN_PATH, isMapId, type OnOtherMapReply, type TrailSeatReply } from '@ff2/shared'
import { fromNodeHeaders } from 'better-auth/node'
import type { FastifyInstance } from 'fastify'
import type { AccountService } from '../account/AccountService'
import type { Auth } from '../auth/createAuth'
import { HTTP_ERROR_CODE, HTTP_STATUS } from '../http/httpErrors'
import { refuseStaleClient } from '../http/protocolVersion'
import type { TrailService } from '../social/TrailService'
import type { GameStore } from '../store/GameStore'
import type { GameRooms, SeatReservation } from './attachGameRooms'
import { FARM_ROOM_ERROR } from './farmRoomRoute'

export interface TrailRoomRouteDeps {
  auth: Auth
  accounts: AccountService
  store: GameStore
  rooms: GameRooms
  trails: TrailService
}

/**
 * Hands out a seat on the player's trail (#337) with the gates its map is built from. Only for a player whose doc says
 * they are on the trail; anyone else is told which map they are on.
 */
export function registerTrailRoomRoute(app: FastifyInstance, deps: TrailRoomRouteDeps): void {
  app.post(TRAIL_ROOM_JOIN_PATH, async (request, reply) => {
    if (refuseStaleClient(request, reply)) return reply
    const session = await deps.auth.api.getSession({ headers: fromNodeHeaders(request.headers) })
    if (!session) return reply.status(HTTP_STATUS.unauthorized).send({ error: HTTP_ERROR_CODE.unauthenticated })
    const playerId = session.user.id
    const doc = deps.store.getPlayer(playerId)
    const trail = await deps.trails.trailOf(playerId)
    if (!doc || !trail) return reply.status(HTTP_STATUS.conflict).send({ error: FARM_ROOM_ERROR.noFarm })
    if (doc.steal.visit) return { onMap: MAP_ID.farm } satisfies OnOtherMapReply
    if (doc.location.mapId !== MAP_ID.trail) {
      const onMap = isMapId(doc.location.mapId) ? doc.location.mapId : MAP_ID.farm
      return { onMap } satisfies OnOtherMapReply
    }
    const profile = await deps.accounts.getProfile(playerId)
    const seat = await deps.rooms.seatOnTrail({ playerId, name: profile.characterName ?? '' }, trail.gates)
    return { seat, gates: trail.gates } satisfies TrailSeatReply<SeatReservation>
  })
}
