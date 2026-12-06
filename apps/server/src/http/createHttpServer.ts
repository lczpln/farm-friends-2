import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node'
import type { AccountService } from '../account/AccountService'
import type { Auth } from '../auth/createAuth'
import { AUTH_BASE_PATH } from '../config/constants'
import { accountRoutes } from './accountRoutes'
import { HTTP_STATUS, HttpError, sendJson } from './json'

export const HEALTH_PATH = '/health'

export interface HttpDeps {
  auth: Auth
  accounts: AccountService
  onError: (error: unknown) => void
}

/**
 * The small HTTP layer: Better Auth under /api/auth, the onboarding routes, and a health check.
 * Game traffic goes through Colyseus rooms (M3), not through here.
 */
export function createHttpServer({ auth, accounts, onError }: HttpDeps): Server {
  const authHandler = toNodeHandler(auth)
  const routes = accountRoutes(accounts)

  return createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.code })
        return
      }
      onError(error)
      if (!res.headersSent) sendJson(res, HTTP_STATUS.internalError, { error: 'erro-interno' })
    })
  })

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname
    if (path === AUTH_BASE_PATH || path.startsWith(`${AUTH_BASE_PATH}/`)) return authHandler(req, res)
    if (path === HEALTH_PATH) return sendJson(res, HTTP_STATUS.ok, { ok: true })

    const route = routes.get(`${req.method ?? 'GET'} ${path}`)
    if (!route) return sendJson(res, HTTP_STATUS.notFound, { error: 'nao-encontrado' })

    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })
    if (!session) return sendJson(res, HTTP_STATUS.unauthorized, { error: 'nao-autenticado' })
    return route(req, res, session.user.id)
  }
}
