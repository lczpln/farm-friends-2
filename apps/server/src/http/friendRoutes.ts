import { FRIEND_REFUSAL, FRIEND_ROUTES, type FriendRefusal } from '@ff2/shared'
import type { FastifyInstance, FastifyReply } from 'fastify'
import type { Auth } from '../auth/createAuth'
import type { FriendResult, FriendService } from '../social/FriendService'
import { HTTP_STATUS } from './httpErrors'
import { registerWithSession } from './sessionScope'

const REFUSAL_STATUS: Record<FriendRefusal, number> = {
  [FRIEND_REFUSAL.unknownName]: HTTP_STATUS.notFound,
  [FRIEND_REFUSAL.self]: HTTP_STATUS.badRequest,
  [FRIEND_REFUSAL.noRequest]: HTTP_STATUS.notFound,
  [FRIEND_REFUSAL.noCharacter]: HTTP_STATUS.conflict,
}

interface NameBody {
  name?: unknown
}

/** Friendship by character name (issue #165): list, ask, accept, refuse. All need a session. */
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
  })
}

function send<T>(reply: FastifyReply, result: FriendResult<T>): FastifyReply {
  return result.ok
    ? reply.status(HTTP_STATUS.ok).send(result.value)
    : reply.status(REFUSAL_STATUS[result.refusal]).send({ error: result.refusal })
}
