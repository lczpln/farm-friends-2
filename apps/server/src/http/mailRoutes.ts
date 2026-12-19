import { MAIL_ROUTES } from '@ff2/shared'
import type { FastifyInstance } from 'fastify'
import type { Auth } from '../auth/createAuth'
import type { GameStore } from '../store/GameStore'
import { HTTP_STATUS } from './httpErrors'
import { registerWithSession } from './sessionScope'

export function registerMailRoutes(app: FastifyInstance, auth: Auth, store: GameStore): void {
  registerWithSession(app, auth, (scope) => {
    scope.get<{ Querystring: { before?: string } }>(MAIL_ROUTES.read, async (request, reply) => {
      const { before } = request.query
      if (!before) return store.readMail(request.userId)
      const match = typeof before === 'string' && /^(\d{1,15}):(.+)$/.exec(before)
      if (!match) return reply.status(HTTP_STATUS.badRequest).send({ error: 'cursor' })
      return store.readMail(request.userId, { readAt: Number(match[1]), id: match[2]! })
    })
  })
}
