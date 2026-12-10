import {
  farmMapFileOf,
  FARM_ROOM_JOIN_PATH,
  isMapId,
  MAP_ID,
  nameKey,
  type FarmSeatReply,
  type JoinFarmRequest,
  type OnOtherMapReply,
  type PlayerId,
} from '@ff2/shared'
import { fromNodeHeaders } from 'better-auth/node'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { AccountService } from '../account/AccountService'
import type { Auth } from '../auth/createAuth'
import type { Database } from '../db/database'
import { farms } from '../db/schema'
import { HTTP_ERROR_CODE, HTTP_STATUS } from '../http/httpErrors'
import type { GameStore } from '../store/GameStore'
import type { GameRooms } from './attachGameRooms'

export interface FarmRoomRouteDeps {
  auth: Auth
  accounts: AccountService
  db: Database
  store: GameStore
  rooms: GameRooms
  /** Visiting another farm is for dev builds only in M3 (Lucas, 2026-12-07); friends and invites come in M5. */
  allowVisits: boolean
}

export const FARM_ROOM_ERROR = { noFarm: 'sem-fazenda', farmNotFound: 'fazenda-nao-encontrada' } as const

/**
 * Hands out a seat in a farm room. The session says who the player is and the server says which farm: one's own,
 * or (dev only) a farm by its name. The client then connects to the room with the seat.
 */
export function registerFarmRoomRoute(app: FastifyInstance, deps: FarmRoomRouteDeps): void {
  app.post<{ Body: JoinFarmRequest | undefined }>(FARM_ROOM_JOIN_PATH, async (request, reply) => {
    const session = await deps.auth.api.getSession({ headers: fromNodeHeaders(request.headers) })
    if (!session) return reply.status(HTTP_STATUS.unauthorized).send({ error: HTTP_ERROR_CODE.unauthenticated })
    const playerId = session.user.id
    const doc = deps.store.getPlayer(playerId)
    if (!doc) return reply.status(HTTP_STATUS.conflict).send({ error: FARM_ROOM_ERROR.noFarm })

    const visit = typeof request.body?.visit === 'string' ? request.body.visit : ''
    // Back home only through the village gate: the doc says where the player is.
    if (!visit && doc.location.mapId !== MAP_ID.farm) {
      const onMap = isMapId(doc.location.mapId) ? doc.location.mapId : MAP_ID.village
      return { onMap } satisfies OnOtherMapReply
    }
    let owner = doc
    let ownerId: PlayerId = playerId
    if (visit && deps.allowVisits) {
      const found = await farmOwnerByName(deps.db, visit)
      const foundDoc = found ? deps.store.getPlayer(found) : undefined
      if (!found || !foundDoc) {
        return reply.status(HTTP_STATUS.notFound).send({ error: FARM_ROOM_ERROR.farmNotFound })
      }
      ownerId = found
      owner = foundDoc
    }

    const profile = await deps.accounts.getProfile(playerId)
    const seat = await deps.rooms.seatIn(ownerId, { playerId, name: profile.characterName ?? '' })
    return { seat, farmMap: farmMapFileOf(owner.farm.biome) } satisfies FarmSeatReply
  })
}

async function farmOwnerByName(db: Database, name: string): Promise<PlayerId | undefined> {
  const [row] = await db
    .select({ ownerId: farms.ownerId })
    .from(farms)
    .where(eq(farms.nameKey, nameKey(name)))
  return row?.ownerId
}
