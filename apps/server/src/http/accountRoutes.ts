import { fromNodeHeaders } from 'better-auth/node'
import type { FastifyInstance, FastifyReply } from 'fastify'
import type { AccountRefusal, AccountService } from '../account/AccountService'
import type { Auth } from '../auth/createAuth'
import { HTTP_ERROR_CODE, HTTP_STATUS } from './httpErrors'

export const ACCOUNT_ROUTES = {
  profile: '/api/profile',
  character: '/api/profile/character',
  farm: '/api/farm',
} as const

const REFUSAL_STATUS: Record<AccountRefusal['refused'], number> = {
  'personagem-invalido': HTTP_STATUS.badRequest,
  'nome-em-uso': HTTP_STATUS.conflict,
  'nome-invalido': HTTP_STATUS.badRequest,
  'sem-personagem': HTTP_STATUS.conflict,
  'fazenda-existe': HTTP_STATUS.conflict,
}

interface FarmBody {
  name?: unknown
}

interface CharacterBody {
  name?: unknown
  look?: unknown
}

declare module 'fastify' {
  interface FastifyRequest {
    /** The signed-in user, set by the session hook of the account routes. */
    userId: string
  }
}

/** Onboarding routes. All need a Better Auth session; without one they answer 401. */
export function registerAccountRoutes(app: FastifyInstance, auth: Auth, accounts: AccountService): void {
  app.decorateRequest('userId', '')

  void app.register(async (scope) => {
    scope.addHook('preHandler', async (request, reply) => {
      const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) })
      if (!session) return reply.status(HTTP_STATUS.unauthorized).send({ error: HTTP_ERROR_CODE.unauthenticated })
      request.userId = session.user.id
    })

    scope.get(ACCOUNT_ROUTES.profile, async (request) => accounts.getProfile(request.userId))

    scope.put<{ Body: CharacterBody | undefined }>(ACCOUNT_ROUTES.character, async (request, reply) => {
      const result = await accounts.saveCharacter(request.userId, request.body?.name, request.body?.look)
      return result.ok ? reply.status(HTTP_STATUS.noContent).send() : sendRefusal(reply, result.refusal)
    })

    scope.post<{ Body: FarmBody | undefined }>(ACCOUNT_ROUTES.farm, async (request, reply) => {
      const result = await accounts.createFarm(request.userId, request.body?.name)
      return result.ok ? reply.status(HTTP_STATUS.created).send(result.value) : sendRefusal(reply, result.refusal)
    })
  })
}

function sendRefusal(reply: FastifyReply, refusal: AccountRefusal): FastifyReply {
  const { refused, ...details } = refusal
  return reply.status(REFUSAL_STATUS[refused]).send({ error: refused, ...details })
}
