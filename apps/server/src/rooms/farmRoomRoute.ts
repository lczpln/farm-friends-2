import {
<<<<<<< HEAD
  AREA_TOOLS,
  FORGE_UPGRADES,
=======
  isUnlockId,
  queueLetter,
  VILLAGE_NPC,
>>>>>>> origin/main
  farmMapFileOf,
  FOOTPRINT_HALF_SIZE_TILES,
  FARM_ROOM_JOIN_PATH,
  isMapId,
  MAP_ID,
  nameKey,
  skipTour,
  type AreaTool,
  type FarmSeatReply,
  type JoinFarmRequest,
  type OnOtherMapReply,
  type PlayerDoc,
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
import { refuseStaleClient } from '../http/protocolVersion'
import type { FriendService } from '../social/FriendService'
import type { GameStore } from '../store/GameStore'
import type { GameRooms } from './attachGameRooms'
import type { FarmWorlds } from './farmWorld'

export interface FarmRoomRouteDeps {
  auth: Auth
  accounts: AccountService
  db: Database
  store: GameStore
  rooms: GameRooms
  friends: FriendService
  /** Dev builds only: visit any farm by its name, friends or not (`?debug&visitar=`). */
  allowVisits: boolean
  /** Starting the owner where a scripted check asks (`startAt`): dev-login servers only, never in production. */
  allowDevStart: boolean
  worlds: FarmWorlds
}

export const FARM_ROOM_ERROR = {
  noFarm: 'sem-fazenda',
  farmNotFound: 'fazenda-nao-encontrada',
  startBlocked: 'inicio-bloqueado',
  /** Visiting needs an accepted friendship with the farm's owner (#167). */
  notFriends: 'nao-e-amigo',
} as const

/**
 * Hands out a seat in a farm room. The session says who the player is and the server says which farm: one's own,
 * or a friend's by its name (any farm in dev builds). The client then connects to the room with the seat.
 */
export function registerFarmRoomRoute(app: FastifyInstance, deps: FarmRoomRouteDeps): void {
  app.post<{ Body: JoinFarmRequest | undefined }>(FARM_ROOM_JOIN_PATH, async (request, reply) => {
    if (refuseStaleClient(request, reply)) return reply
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
    const startAt = request.body?.startAt
    if (!visit && startAt && deps.allowDevStart) {
      if (!placeAt(doc, startAt, deps.worlds)) {
        return reply.status(HTTP_STATUS.badRequest).send({ error: FARM_ROOM_ERROR.startBlocked })
      }
    }
    const startAs = request.body?.startAs
    if (!visit && startAs && deps.allowDevStart) {
      if (!startAsPlayer(doc, startAs)) {
        return reply.status(HTTP_STATUS.badRequest).send({ error: FARM_ROOM_ERROR.startBlocked })
      }
    }
    if (!visit && request.body?.skipTour === true && deps.allowDevStart) skipTour(doc)
    let owner = doc
    let ownerId: PlayerId = playerId
    if (visit) {
      const found = await farmOwnerByName(deps.db, visit)
      const foundDoc = found ? deps.store.getPlayer(found) : undefined
      if (!found || !foundDoc) {
        return reply.status(HTTP_STATUS.notFound).send({ error: FARM_ROOM_ERROR.farmNotFound })
      }
      // A visit is for friends (#167); dev builds may visit anyone, and one's own farm is always theirs.
      const allowed = deps.allowVisits || found === playerId || (await deps.friends.areFriends(playerId, found))
      if (!allowed) return reply.status(HTTP_STATUS.forbidden).send({ error: FARM_ROOM_ERROR.notFriends })
      ownerId = found
      owner = foundDoc
    }

    const profile = await deps.accounts.getProfile(playerId)
    const seat = await deps.rooms.seatIn(ownerId, { playerId, name: profile.characterName ?? '' })
    return { seat, farmMap: farmMapFileOf(owner.farm.biome) } satisfies FarmSeatReply
  })
}

/** Puts the owner on a free ground point of their farm (dev start); false when the farmer cannot stand there. */
function placeAt(doc: PlayerDoc, at: { x: number; y: number }, worlds: FarmWorlds): boolean {
  const { x, y } = at
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  if (worlds.of(doc.farm.biome).map.collision.isSquareBlocked(x, y, FOOTPRINT_HALF_SIZE_TILES)) return false
  doc.location = { mapId: MAP_ID.farm, x, y }
  return true
}

/**
<<<<<<< HEAD
 * Sets the dev player's Nível (no XP into it), réis and the hoe's and can's tiers (#401); false when a number is not a
 * whole, non-negative one, or a tier the forge does not have.
 */
function startAsPlayer(doc: PlayerDoc, as: NonNullable<JoinFarmRequest['startAs']>): boolean {
  const { level, reis, tiers } = as
  if (level !== undefined && !(Number.isInteger(level) && level >= 1)) return false
  if (reis !== undefined && !(Number.isInteger(reis) && reis >= 0)) return false
  const asked = Object.entries(tiers ?? {})
  const isTier = (tool: string, tier: unknown) =>
    (AREA_TOOLS as readonly string[]).includes(tool) &&
    Number.isInteger(tier) &&
    (tier as number) >= 0 &&
    (tier as number) <= FORGE_UPGRADES[tool as AreaTool].length
  if (!asked.every(([tool, tier]) => isTier(tool, tier))) return false
  for (const [tool, tier] of asked) doc.tools.tiers[tool as AreaTool] = tier as number
=======
 * Sets the dev player's Nível (no XP into it) and réis, and queues a letter about an unlock (#289); false when a
 * number is not a whole, non-negative one or the unlock is unknown.
 */
function startAsPlayer(doc: PlayerDoc, as: NonNullable<JoinFarmRequest['startAs']>): boolean {
  const { level, reis, letter } = as
  if (level !== undefined && !(Number.isInteger(level) && level >= 1)) return false
  if (reis !== undefined && !(Number.isInteger(reis) && reis >= 0)) return false
  if (letter !== undefined && !isUnlockId(letter)) return false
  // Queued at the epoch's start, so it is long past a midnight: the round of the seat's first tick delivers it.
  if (letter !== undefined) queueLetter(doc, VILLAGE_NPC.cedinho, letter, 0)
>>>>>>> origin/main
  if (level !== undefined) doc.progress = { ...doc.progress, level, xp: 0 }
  if (reis !== undefined) doc.wallet.reis = reis
  return true
}

async function farmOwnerByName(db: Database, name: string): Promise<PlayerId | undefined> {
  const [row] = await db
    .select({ ownerId: farms.ownerId })
    .from(farms)
    .where(eq(farms.nameKey, nameKey(name)))
  return row?.ownerId
}
