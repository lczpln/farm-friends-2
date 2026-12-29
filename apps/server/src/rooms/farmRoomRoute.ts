import {
  settleFlood,
  addItem,
  DECORATION,
  countOf,
  fitsInBag,
  INVENTORY,
  isRodItem,
  ownsRod,
  rodItemId,
  roomFor,
  itemInfo,
  isDecorationId,
  isTiedToGate,
  FORGE_TOOLS,
  FORGE_UPGRADES,
  ROD_TOOL,
  RODS,
  isHorseId,
  isUnlockId,
  JAR_MAX_HOURS,
  queueLetter,
  VILLAGE_NPC,
  gateSpawnOf,
  finishTheftVisit,
  farmMapFileOf,
  FOOTPRINT_HALF_SIZE_TILES,
  FARM_ROOM_JOIN_PATH,
  UNLOCK_LETTERS,
  isMapId,
  MAP_ID,
  isInteriorMap,
  nameKey,
  skipTour,
  type ForgeTool,
  type FarmSeatReply,
  type JoinFarmRequest,
  type OnOtherMapReply,
  type PlayerDoc,
  type PlayerId,
  type ToolId,
  type Vec2,
  REPAIRS,
  type RepairId,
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
  now: () => number
  /** Where a player put in the mine by a dev start lands (the first floor's foot of the way down). */
  mineArrival: Vec2
}

export const FARM_ROOM_ERROR = {
  noFarm: 'sem-fazenda',
  farmNotFound: 'fazenda-nao-encontrada',
  startBlocked: 'inicio-bloqueado',
  /** Visiting needs an accepted friendship with the farm's owner (#167). */
  notFriends: 'nao-e-amigo',
  notAtGate: 'fora-da-porteira',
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

    if (settleFlood(doc, deps.now())) deps.store.markPlayerDirty(playerId)
    if (doc.rescue?.pending) return { onMap: MAP_ID.clinic } satisfies OnOtherMapReply
    const pending = doc.steal.visit
    // Closing the browser must not cash out a theft. Rejoin the same visit unless access was revoked.
    if (
      pending &&
      (!deps.store.getPlayer(pending.ownerId) ||
        (!deps.allowVisits && !(await deps.friends.areFriends(playerId, pending.ownerId))))
    ) {
      finishTheftVisit(doc, deps.now())
      deps.store.markPlayerDirty(playerId)
    }
    // Dev builds may ask for another farm by name while a visit is open: that visit ends, as through its gate.
    const asked = request.body?.visit
    const open = doc.steal.visit
    if (deps.allowVisits && open && typeof asked === 'string' && asked && nameKey(asked) !== nameKey(open.farm)) {
      finishTheftVisit(doc, deps.now())
    }
    const visit = doc.steal.visit?.farm ?? (typeof request.body?.visit === 'string' ? request.body.visit : '')
    // Dev starts (Nível, purse, tools) apply before the mine start, so `?mina&nivel=22` mines as Nível 22 (#181).
    const startAs = request.body?.startAs
    if (!visit && startAs && deps.allowDevStart) {
      if (!startAsPlayer(doc, startAs)) {
        return reply.status(HTTP_STATUS.badRequest).send({ error: FARM_ROOM_ERROR.startBlocked })
      }
    }
    if (!visit && request.body?.startInMine === true && deps.allowDevStart) {
      const arrival = deps.mineArrival
      doc.location = { mapId: MAP_ID.mine, x: arrival.x, y: arrival.y }
      deps.store.markPlayerDirty(playerId)
    }
    // Back home only through the village gate: the doc says where the player is.
    if (!visit && doc.location.mapId !== MAP_ID.farm && !isInteriorMap(doc.location.mapId)) {
      const onMap = isMapId(doc.location.mapId) ? doc.location.mapId : MAP_ID.village
      return { onMap } satisfies OnOtherMapReply
    }
    const startAt = request.body?.startAt
    if (!visit && startAt && deps.allowDevStart) {
      if (!placeAt(doc, startAt, deps.worlds)) {
        return reply.status(HTTP_STATUS.badRequest).send({ error: FARM_ROOM_ERROR.startBlocked })
      }
    }
    if (
      !visit &&
      deps.allowDevStart &&
      typeof request.body?.decorations === 'string' &&
      doc.layout.placed.length === 0
    ) {
      const list = request.body.decorations
      const animated = DECORATION.filter(
        (d) => d.effects.some((e) => e === 'mexe') && d.id !== 'ipe-amarelo' && !isTiedToGate(d.id),
      )
      const frames =
        list === '30'
          ? Array.from({ length: 30 }, (_, i) => animated[i % animated.length]!.id)
          : list.split(',').slice(0, 30).filter(isDecorationId)
      frames.forEach((frame, i) => {
        const position =
          list === '30'
            ? { x: 5.5 + (i % 10) * 2.5, y: 8.5 + Math.floor(i / 10) * 7 }
            : { x: 21.5 + [0, -1, 1, -2, 2][i % 5]! * 3, y: 13.5 + Math.floor(i / 5) * 3 }
        doc.layout.placed.push({ frame, position, id: doc.layout.nextPlacedId++, map: MAP_ID.farm })
      })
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
      if (!deps.allowVisits && found !== playerId) {
        if (!(await deps.friends.areFriends(playerId, found))) {
          return reply.status(HTTP_STATUS.forbidden).send({ error: FARM_ROOM_ERROR.notFriends })
        }
        // The trail sets this only after checking the walker's position. Use the canonical spelling of the farm.
        if (doc.location.mapId !== MAP_ID.trail || doc.location.spawn !== gateSpawnOf(foundDoc.farm.name)) {
          return reply.status(HTTP_STATUS.forbidden).send({ error: FARM_ROOM_ERROR.notAtGate })
        }
      }
      ownerId = found
      owner = foundDoc
    }

    const profile = await deps.accounts.getProfile(playerId)
    const seat = await deps.rooms.seatIn(ownerId, { playerId, name: profile.characterName ?? '' })
    return {
      seat,
      farmMap: farmMapFileOf(owner.farm.biome),
      resumeVisit: doc.steal.visit?.farm,
    } satisfies FarmSeatReply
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
 * Sets the dev player's Nível (no XP into it), réis, Bolsa items (#273), repairs done (#275), tool tiers (the forge's
 * tools and the rod: #401, #420) and hours in the porch jar (#206), queues a letter about an unlock (#289) and gets them
 * on a horse of their own (#888); false when a number is not a whole, non-negative one, a tier the forge does not have,
 * more hours than the jar holds, or the unlock or the horse is unknown.
 */
function startAsPlayer(doc: PlayerDoc, as: NonNullable<JoinFarmRequest['startAs']>): boolean {
  const { level, reis, letter, tiers, items, repairs, jarHours, horse } = as
  const isRepairLevel = (id: string, at: unknown) =>
    id in REPAIRS && Number.isInteger(at) && (at as number) >= 0 && (at as number) <= REPAIRS[id as RepairId].length
  if (!Object.entries(repairs ?? {}).every(([id, at]) => isRepairLevel(id, at))) return false
  if (level !== undefined && !(Number.isInteger(level) && level >= 1)) return false
  if (reis !== undefined && !(Number.isInteger(reis) && reis >= 0)) return false
  if (jarHours !== undefined && !(Number.isInteger(jarHours) && jarHours >= 0 && jarHours <= JAR_MAX_HOURS))
    return false
  if (letter !== undefined && !isUnlockId(letter)) return false
  if (horse !== undefined && !isHorseId(horse)) return false
  const asked = Object.entries(tiers ?? {})
  const isTier = (tool: string, tier: unknown) => {
    const top = topTierOf(tool)
    return top !== undefined && Number.isInteger(tier) && (tier as number) >= 0 && (tier as number) <= top
  }
  if (!asked.every(([tool, tier]) => isTier(tool, tier))) return false
  // A tier override equips the actual rod. Replaying a debug URL must never clone one or pull it from storage.
  const stacks = new Map(Object.entries(items ?? {}))
  const tier = tiers?.[ROD_TOOL]
  if (tier !== undefined) {
    const rod = rodItemId(RODS[tier]!)
    if (!stacks.has(rod)) stacks.set(rod, 1)
  }
  const grants = []
  for (const [itemId, qty] of stacks) {
    if ((!itemInfo(itemId) && !isDecorationId(itemId)) || !Number.isSafeInteger(qty) || qty < 1) return false
    if (isRodItem(itemId)) {
      if (qty !== 1) return false
      if (countOf(doc.inventory, itemId)) continue
      if (ownsRod(doc, itemId)) return false
    }
    if (qty > roomFor(doc.inventory, INVENTORY.bagSlots, itemId)) return false
    grants.push({ itemId, qty })
  }
  if (!fitsInBag(doc, grants)) return false
  for (const { itemId, qty } of grants) addItem(doc.inventory, itemId, qty)
  for (const [tool, tier] of asked) doc.tools.tiers[tool as ToolId] = tier as number
  // Queued at the epoch's start, so it is long past a midnight: the round of the seat's first tick delivers it.
  if (letter !== undefined) {
    const sender = UNLOCK_LETTERS.find(({ unlock }) => unlock === letter)?.from ?? VILLAGE_NPC.cedinho
    queueLetter(doc, sender, letter, 0)
  }
  if (level !== undefined) doc.progress = { ...doc.progress, level, xp: 0 }
  if (jarHours !== undefined) {
    doc.progress = { ...doc.progress, restedXp: 0, jar: { ...doc.progress.jar, hours: jarHours } }
  }
  if (reis !== undefined) doc.wallet.reis = reis
  Object.assign(doc.repairs, repairs)
  if (horse !== undefined) {
    if (!doc.horses.owned.includes(horse)) doc.horses.owned.push(horse)
    doc.horses.out = { horse, at: null }
  }
  return true
}

/** The last tier of a tool the forge (#170) or Ana's shop (the rod, #328) sells; undefined for a tool without tiers. */
function topTierOf(tool: string): number | undefined {
  if (tool === ROD_TOOL) return RODS.length - 1
  return (FORGE_TOOLS as readonly string[]).includes(tool) ? FORGE_UPGRADES[tool as ForgeTool].length : undefined
}

async function farmOwnerByName(db: Database, name: string): Promise<PlayerId | undefined> {
  const [row] = await db
    .select({ ownerId: farms.ownerId })
    .from(farms)
    .where(eq(farms.nameKey, nameKey(name)))
  return row?.ownerId
}
