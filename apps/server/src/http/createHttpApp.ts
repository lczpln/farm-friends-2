import Fastify, { type FastifyInstance } from 'fastify'
import type { AccountService } from '../account/AccountService'
import type { Auth } from '../auth/createAuth'
import { registerAccountRoutes } from './accountRoutes'
import type { FriendService } from '../social/FriendService'
import { registerAuthRoute } from './authRoute'
import { registerFriendRoutes } from './friendRoutes'
import { registerFrontEnds, type FrontEndDirs } from './staticFiles'
import { errorCodeForStatus, HTTP_ERROR_CODE, HTTP_STATUS, MAX_JSON_BODY_BYTES } from './httpErrors'

export const HEALTH_PATH = '/health'

export interface HttpDeps {
  auth: Auth
  accounts: AccountService
  /** Friendship by name; tests that do not need it leave it out. */
  friends?: FriendService
  onError: (error: unknown) => void
  /** Where the built site and game are; defaults to apps/site/dist and apps/client/dist. */
  frontEnds?: FrontEndDirs
}

/**
 * The HTTP layer (Fastify, decided 2026-12-07): Better Auth under /api/auth, the onboarding routes, a health
 * check, and the built landing site (/) and game (/jogar/), so one deploy serves everything. Game traffic goes through Colyseus rooms (M3), which attach to this same Node server (`app.server`).
 */
export function createHttpApp({ auth, accounts, friends, onError, frontEnds }: HttpDeps): FastifyInstance {
  const app = Fastify({ bodyLimit: MAX_JSON_BODY_BYTES })

  app.get(HEALTH_PATH, async () => ({ ok: true }))
  registerAuthRoute(app, auth)
  registerAccountRoutes(app, auth, accounts)
  if (friends) registerFriendRoutes(app, auth, friends)
  registerFrontEnds(app, frontEnds)

  app.setNotFoundHandler((_request, reply) =>
    reply.status(HTTP_STATUS.notFound).send({ error: HTTP_ERROR_CODE.notFound }),
  )
  app.setErrorHandler((error: { statusCode?: number }, _request, reply) => {
    const code = errorCodeForStatus(error.statusCode)
    if (code && error.statusCode) return reply.status(error.statusCode).send({ error: code })
    onError(error)
    return reply.status(HTTP_STATUS.internalError).send({ error: HTTP_ERROR_CODE.internal })
  })
  return app
}
