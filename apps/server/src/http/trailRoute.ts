import { TRAIL_ROUTE } from '@ff2/shared'
import type { FastifyInstance } from 'fastify'
import type { Auth } from '../auth/createAuth'
import type { TrailService } from '../social/TrailService'
import { HTTP_STATUS } from './httpErrors'
import { registerWithSession } from './sessionScope'

/** No farm yet: no trail. */
export const TRAIL_ERROR = { noFarm: 'sem-fazenda' } as const

/** The gates on the player's trail (#337): own farm, friends and the day's suggested neighbours. Needs a session. */
export function registerTrailRoute(app: FastifyInstance, auth: Auth, trail: TrailService): void {
  registerWithSession(app, auth, (scope) => {
    scope.get(TRAIL_ROUTE, async (request, reply) => {
      const gates = await trail.trailOf(request.userId)
      return gates ?? reply.status(HTTP_STATUS.conflict).send({ error: TRAIL_ERROR.noFarm })
    })
  })
}
