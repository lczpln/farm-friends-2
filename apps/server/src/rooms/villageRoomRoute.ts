import {
  CLINIC_ROOM_JOIN_PATH,
  BREJO_ROOM_JOIN_PATH,
  CLINIC_ROOM_NAME,
  BREJO_ROOM_NAME,
  settleFlood,
  FOREST_ROOM_JOIN_PATH,
  MAP_ID,
  RIVER_ROOM_JOIN_PATH,
  VILLAGE_ROOM_JOIN_PATH,
  isMapId,
  type OnOtherMapReply,
} from '@ff2/shared'
import { fromNodeHeaders } from 'better-auth/node'
import type { FastifyInstance } from 'fastify'
import type { AccountService } from '../account/AccountService'
import type { Auth } from '../auth/createAuth'
import { HTTP_ERROR_CODE, HTTP_STATUS } from '../http/httpErrors'
import { refuseStaleClient } from '../http/protocolVersion'
import type { GameStore } from '../store/GameStore'
import type { GameRooms } from './attachGameRooms'
import { FARM_ROOM_ERROR } from './farmRoomRoute'

export interface VillageRoomRouteDeps {
  auth: Auth
  accounts: AccountService
  store: GameStore
  rooms: GameRooms
  now: () => number
}

/**
 * Hands out a seat in a copy of Vila do Sino, the Morro or the Rio da estrada (#275). Only for a player whose doc says they are in the village (they came
 * through the farm gate, or left the game there); anyone else is told which map they are on.
 */
export function registerVillageRoomRoute(app: FastifyInstance, deps: VillageRoomRouteDeps): void {
  for (const [path, target] of [
    [VILLAGE_ROOM_JOIN_PATH, MAP_ID.village],
    [FOREST_ROOM_JOIN_PATH, MAP_ID.morro],
    [RIVER_ROOM_JOIN_PATH, MAP_ID.river],
    [BREJO_ROOM_JOIN_PATH, MAP_ID.brejo],
    [CLINIC_ROOM_JOIN_PATH, MAP_ID.clinic],
  ] as const)
    app.post(path, async (request, reply) => {
      if (refuseStaleClient(request, reply)) return reply
      const session = await deps.auth.api.getSession({ headers: fromNodeHeaders(request.headers) })
      if (!session) return reply.status(HTTP_STATUS.unauthorized).send({ error: HTTP_ERROR_CODE.unauthenticated })
      const playerId = session.user.id
      const doc = deps.store.getPlayer(playerId)
      if (!doc) return reply.status(HTTP_STATUS.conflict).send({ error: FARM_ROOM_ERROR.noFarm })
      if (settleFlood(doc, deps.now())) deps.store.markPlayerDirty(playerId)
      if (doc.location.mapId !== target) {
        const onMap = isMapId(doc.location.mapId) ? doc.location.mapId : MAP_ID.farm
        return { onMap } satisfies OnOtherMapReply
      }
      const profile = await deps.accounts.getProfile(playerId)
      const auth = { playerId, name: profile.characterName ?? '' }
      if (target === MAP_ID.brejo) return deps.rooms.seatOnRiver(auth, BREJO_ROOM_NAME)
      if (target === MAP_ID.clinic) return deps.rooms.seatOnRiver(auth, CLINIC_ROOM_NAME)
      if (target === MAP_ID.river) return deps.rooms.seatOnRiver(auth)
      return target === MAP_ID.village ? deps.rooms.seatInVillage(auth) : deps.rooms.seatInForest(auth)
    })
}
