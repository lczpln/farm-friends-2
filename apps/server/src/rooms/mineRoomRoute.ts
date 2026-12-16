import { MAP_ID, MINE_ROOM_JOIN_PATH, isMapId, type OnOtherMapReply } from '@ff2/shared'
import { fromNodeHeaders } from 'better-auth/node'
import type { FastifyInstance } from 'fastify'
import type { AccountService } from '../account/AccountService'
import type { Auth } from '../auth/createAuth'
import { HTTP_ERROR_CODE, HTTP_STATUS } from '../http/httpErrors'
import { refuseStaleClient } from '../http/protocolVersion'
import type { GameStore } from '../store/GameStore'
import type { GameRooms } from './attachGameRooms'
import { FARM_ROOM_ERROR } from './farmRoomRoute'

export interface MineRoomRouteDeps {
  auth: Auth
  accounts: AccountService
  store: GameStore
  rooms: GameRooms
}

/** The floor every miner is on until the stairs exist (#183): the first. */
const FIRST_FLOOR = 1

/**
 * Hands out a seat on a floor of the mine. Only for a player whose doc says they are in the mine; anyone else is told
 * which map they are on.
 */
export function registerMineRoomRoute(app: FastifyInstance, deps: MineRoomRouteDeps): void {
  app.post(MINE_ROOM_JOIN_PATH, async (request, reply) => {
    if (refuseStaleClient(request, reply)) return reply
    const session = await deps.auth.api.getSession({ headers: fromNodeHeaders(request.headers) })
    if (!session) return reply.status(HTTP_STATUS.unauthorized).send({ error: HTTP_ERROR_CODE.unauthenticated })
    const playerId = session.user.id
    const doc = deps.store.getPlayer(playerId)
    if (!doc) return reply.status(HTTP_STATUS.conflict).send({ error: FARM_ROOM_ERROR.noFarm })
    if (doc.location.mapId !== MAP_ID.mine) {
      const onMap = isMapId(doc.location.mapId) ? doc.location.mapId : MAP_ID.farm
      return { onMap } satisfies OnOtherMapReply
    }
    const profile = await deps.accounts.getProfile(playerId)
    return deps.rooms.seatInMine({ playerId, name: profile.characterName ?? '' }, FIRST_FLOOR)
  })
}
