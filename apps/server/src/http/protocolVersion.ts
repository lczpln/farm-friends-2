import { PROTOCOL_HEADER, PROTOCOL_VERSION } from '@ff2/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { HTTP_ERROR_CODE, HTTP_STATUS } from './httpErrors'

/**
 * Answers 426 to a game client built for another protocol (it reloads itself). Requests that carry no version are not
 * game pages (tests, bots), so they pass. Returns true when it answered.
 */
export function refuseStaleClient(request: FastifyRequest, reply: FastifyReply): boolean {
  const sent = request.headers[PROTOCOL_HEADER]
  if (sent === undefined || sent === String(PROTOCOL_VERSION)) return false
  void reply.status(HTTP_STATUS.upgradeRequired).send({ error: HTTP_ERROR_CODE.protocolOutdated })
  return true
}
