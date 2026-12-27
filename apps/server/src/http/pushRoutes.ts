import { isPushSignUp, isPushEndpoint, PUSH_ROUTES, type PushKeyReply } from '@ff2/shared'
import type { FastifyInstance } from 'fastify'
import type { Auth } from '../auth/createAuth'
import type { PushDevices } from '../push/PushDevices'
import type { GameStore } from '../store/GameStore'
import { HTTP_ERROR_CODE, HTTP_STATUS } from './httpErrors'
import { registerWithSession } from './sessionScope'

export interface PushRouteDeps {
  auth: Auth
  store: GameStore
  devices: PushDevices
  /** The public VAPID key, or null while this server sends no notifications. */
  key: string | null
}

/** A device turns the game's notifications on (again at each launch, so a lost row comes back) or off. */
export function registerPushRoutes(app: FastifyInstance, { auth, store, devices, key }: PushRouteDeps): void {
  app.get(PUSH_ROUTES.key, async () => ({ key }) satisfies PushKeyReply)
  registerWithSession(app, auth, (scope) => {
    scope.put(PUSH_ROUTES.devices, async (request, reply) => {
      if (!isPushSignUp(request.body))
        return reply.status(HTTP_STATUS.badRequest).send({ error: HTTP_ERROR_CODE.invalidDevice })
      if (!store.getPlayer(request.userId))
        return reply.status(HTTP_STATUS.notFound).send({ error: HTTP_ERROR_CODE.notFound })
      await devices.add(request.userId, request.body)
      return reply.status(HTTP_STATUS.noContent).send()
    })
    scope.delete<{ Body: { endpoint?: unknown } | undefined }>(PUSH_ROUTES.devices, async (request, reply) => {
      const endpoint = request.body?.endpoint
      if (!isPushEndpoint(endpoint))
        return reply.status(HTTP_STATUS.badRequest).send({ error: HTTP_ERROR_CODE.invalidDevice })
      await devices.remove(request.userId, endpoint)
      return reply.status(HTTP_STATUS.noContent).send()
    })
  })
}
