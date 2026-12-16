import { fromNodeHeaders } from 'better-auth/node'
import type { FastifyInstance } from 'fastify'
import type { Auth } from '../auth/createAuth'
import { HTTP_ERROR_CODE, HTTP_STATUS } from './httpErrors'

declare module 'fastify' {
  interface FastifyRequest {
    /** The signed-in user, set by the session hook of `registerWithSession`. */
    userId: string
  }
}

/**
 * Registers routes that need a Better Auth session: without one they answer 401, with one `request.userId` says who
 * is asking.
 */
export function registerWithSession(
  app: FastifyInstance,
  auth: Auth,
  register: (scope: FastifyInstance) => void,
): void {
  if (!app.hasRequestDecorator('userId')) app.decorateRequest('userId', '')
  void app.register(async (scope) => {
    scope.addHook('preHandler', async (request, reply) => {
      const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) })
      if (!session) return reply.status(HTTP_STATUS.unauthorized).send({ error: HTTP_ERROR_CODE.unauthenticated })
      request.userId = session.user.id
    })
    register(scope)
  })
}
