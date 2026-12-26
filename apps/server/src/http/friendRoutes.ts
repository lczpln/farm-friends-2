import {
  FRIEND_REFUSAL,
  FRIEND_ROUTES,
  GIFT_REFUSAL,
  type FriendRefusal,
  type FriendRefusalReply,
  type GiftRefusal,
} from '@ff2/shared'
import type { FastifyInstance, FastifyReply } from 'fastify'
import type { Auth } from '../auth/createAuth'
import type { FriendResult, FriendService } from '../social/FriendService'
import type { GiftService } from '../social/GiftService'
import { HTTP_STATUS } from './httpErrors'
import { registerWithSession } from './sessionScope'

const REFUSAL_STATUS: Record<FriendRefusal, number> = {
  [FRIEND_REFUSAL.unknownName]: HTTP_STATUS.notFound,
  [FRIEND_REFUSAL.self]: HTTP_STATUS.badRequest,
  [FRIEND_REFUSAL.noRequest]: HTTP_STATUS.notFound,
  [FRIEND_REFUSAL.noCharacter]: HTTP_STATUS.conflict,
  [FRIEND_REFUSAL.listFull]: HTTP_STATUS.conflict,
  [FRIEND_REFUSAL.theirListFull]: HTTP_STATUS.conflict,
  [FRIEND_REFUSAL.notFriends]: HTTP_STATUS.notFound,
}

interface NameBody {
  name?: unknown
}

const GIFT_REFUSAL_STATUS: Record<GiftRefusal, number> = {
  [GIFT_REFUSAL.notFriend]: HTTP_STATUS.notFound,
  [GIFT_REFUSAL.badQty]: HTTP_STATUS.badRequest,
  [GIFT_REFUSAL.notInBag]: HTTP_STATUS.conflict,
  [GIFT_REFUSAL.dailyLimit]: HTTP_STATUS.conflict,
  [GIFT_REFUSAL.decoration]: HTTP_STATUS.conflict,
  [GIFT_REFUSAL.friendHasRod]: HTTP_STATUS.conflict,
}

interface GiftBody extends NameBody {
  itemId?: unknown
  quality?: unknown
  qty?: unknown
}

/** Friendship by character name (issue #165): list, ask, accept, refuse, unfriend. All need a session. */
export function registerFriendRoutes(app: FastifyInstance, auth: Auth, friends: FriendService): void {
  registerWithSession(app, auth, (scope) => {
    scope.get(FRIEND_ROUTES.list, async (request) => friends.list(request.userId))

    scope.post<{ Body: NameBody | undefined }>(FRIEND_ROUTES.request, async (request, reply) =>
      send(reply, await friends.request(request.userId, request.body?.name)),
    )
    scope.post<{ Body: NameBody | undefined }>(FRIEND_ROUTES.accept, async (request, reply) =>
      send(reply, await friends.accept(request.userId, request.body?.name)),
    )
    scope.post<{ Body: NameBody | undefined }>(FRIEND_ROUTES.refuse, async (request, reply) =>
      send(reply, await friends.refuse(request.userId, request.body?.name)),
    )
    scope.post<{ Body: NameBody | undefined }>(FRIEND_ROUTES.unfriend, async (request, reply) =>
      send(reply, await friends.unfriend(request.userId, request.body?.name)),
    )
  })
}

function send<T>(reply: FastifyReply, result: FriendResult<T>): FastifyReply {
  if (result.ok) return reply.status(HTTP_STATUS.ok).send(result.value)
  const body: FriendRefusalReply = { error: result.refusal, name: result.name }
  return reply.status(REFUSAL_STATUS[result.refusal]).send(body)
}

/** Gifts to a friend (#195): one Bolsa stack, up to all of it. Needs a session. */
export function registerGiftRoute(app: FastifyInstance, auth: Auth, gifts: GiftService): void {
  registerWithSession(app, auth, (scope) => {
    scope.post<{ Body: GiftBody | undefined }>(FRIEND_ROUTES.gift, async (request, reply) => {
      const { name, itemId, quality, qty } = request.body ?? {}
      if (typeof itemId !== 'string' || typeof quality !== 'number' || typeof qty !== 'number')
        return reply.status(HTTP_STATUS.badRequest).send({ error: GIFT_REFUSAL.badQty })
      const result = await gifts.give(request.userId, name, { itemId, quality, qty })
      return result.ok
        ? reply.status(HTTP_STATUS.ok).send(result.value)
        : reply.status(GIFT_REFUSAL_STATUS[result.refusal]).send({ error: result.refusal })
    })
  })
}
