import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { Auth } from '../auth/createAuth'
import { AUTH_BASE_PATH } from '../config/constants'

const AUTH_METHODS = ['GET', 'POST']
const SET_COOKIE = 'set-cookie'

/**
 * Serves Better Auth under AUTH_BASE_PATH: the Fastify request is turned into a Fetch Request for auth.handler,
 * and its Response copied back (each Set-Cookie on its own line).
 */
export function registerAuthRoute(app: FastifyInstance, auth: Auth): void {
  app.route({
    method: AUTH_METHODS,
    url: `${AUTH_BASE_PATH}/*`,
    handler: async (request, reply) => sendResponse(reply, await auth.handler(toFetchRequest(request))),
  })
}

function toFetchRequest(request: FastifyRequest): Request {
  const url = new URL(request.url, `${request.protocol}://${request.host}`)
  const headers = new Headers()
  for (const [name, value] of Object.entries(request.headers)) {
    if (value === undefined) continue
    for (const one of Array.isArray(value) ? value : [value]) headers.append(name, one)
  }
  const hasBody = request.body !== undefined && request.body !== null
  return new Request(url, { method: request.method, headers, body: hasBody ? JSON.stringify(request.body) : undefined })
}

async function sendResponse(reply: FastifyReply, response: Response): Promise<FastifyReply> {
  reply.status(response.status)
  response.headers.forEach((value, name) => {
    if (name !== SET_COOKIE) reply.header(name, value)
  })
  const cookies = response.headers.getSetCookie()
  if (cookies.length > 0) reply.header(SET_COOKIE, cookies)
  return reply.send(response.body ? await response.text() : null)
}
